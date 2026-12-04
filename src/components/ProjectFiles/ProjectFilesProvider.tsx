import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { Alert, Backdrop, Box, Button, CircularProgress, Snackbar, Typography } from "@mui/material";
import { selectProject, updateProject } from "@/state/Project/projectSlice";
import { loadChart, selectChart } from "@/state/Chart/chartSlice";
import { setActiveKeyboardScope, setEnteredGroup, setToolMode } from "@/state/Settings/settingsSlice";
import type { RootState } from "@/state/store";
import { createAsyncAutosaver, type SaveStatus } from "@/storage/asyncAutosave";
import { createProject, getProject, getAssets, addAssets, listAssets, saveProject } from "@/storage/repository";
import { downloadBlob, exportProjectFile, importProjectFile } from "@/storage/projectArchive";
import { prepareAsset } from "@/storage/media";
import { projectFilesContext, type AssetEditorOrigin } from "@/storage/runtimeContext";
import type { AssetInfo, ProjectDocument, ProjectSession, StoredAsset, StoredProject } from "@/storage/types";
import shapeMap from "@/map/shape-map";
import OpenProjectDialog from "@/components/Settings/OpenProjectDialog";
import AssetsDialog from "./AssetsDialog";
import { flushPendingEdits } from "@/storage/pendingEdits";
import FocusedAssetEditor from "./FocusedAssetEditor";
import getNewProject from "@/base/project";
import getNewChart from "@/base/chart";
import {mediaSource} from '@/utils/mediaTarget';

interface Snapshot extends ProjectDocument { session: ProjectSession }
const message = (error: unknown) => error instanceof Error ? error.message : "The operation could not be completed. Your open project has been kept.";

export default function ProjectFilesProvider({ children, initialPicker = false }: { children: ReactNode; initialPicker?: boolean }) {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const project = useSelector(selectProject);
  const chart = useSelector(selectChart);
  const [session, setSession] = useState<ProjectSession | null>(null);
  const [pickerOpen, setPickerOpen] = useState(initialPicker);
  const [assetsOpen, setAssetsOpen] = useState(false);
  const [focusedAsset, setFocusedAsset] = useState<{id:string;projectId:string;origin:AssetEditorOrigin;nodeId?:string} | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const openAssetEditor = (id:string, origin:AssetEditorOrigin = "canvas", nodeId?:string) => {
    flushPendingEdits();
    const asset = store.getState().chart.contentAssets.find(asset => asset.id === id);
    if (!asset || !["richText", "code", "drawing"].includes(asset.kind)) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    returnFocus.current?.blur();
    setAssetsOpen(false);
    setFocusedAsset({id, projectId:store.getState().project.id, origin, nodeId});
  };
  const closeAssetEditor = (place = false, activeAssetId?:string) => {
    flushPendingEdits();
    dispatch(setActiveKeyboardScope(null));
    setFocusedAsset(null);
    if (focusedAsset?.origin === "assets" && !place) setAssetsOpen(true);
    requestAnimationFrame(() => {
      if (focusedAsset?.origin === "assets" && !place) {
        document.querySelector<HTMLElement>(`[data-content-asset="${CSS.escape(focusedAsset.id)}"] button`)?.focus();
      } else if (focusedAsset?.origin.startsWith("sidebar") && !place) {
        const side = focusedAsset.origin === 'sidebar-right' ? 'right' : 'left';
        const sidebar = document.querySelector(`[data-sidebar="${side}"]`);
        const row=sidebar?.querySelector<HTMLElement>(`[data-sidebar-asset="content:${CSS.escape(focusedAsset.id)}"] button`);
        (row ?? sidebar?.querySelector<HTMLElement>('[data-assets-sidebar] input'))?.focus({preventScroll:true});
      } else if (place && activeAssetId) {
        const nodes=store.getState().chart.present.nodes;
        const matches=(n:typeof nodes[number])=>n.data.contentAssetId===activeAssetId||mediaSource(n)?.assetId===activeAssetId;
        const node=nodes.find(n=>n.selected&&matches(n)) ?? nodes.find(matches);
        if(node){const element=document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(node.id)}"]`);(element?.querySelector<HTMLElement>('.editor-drag-handle')??element)?.focus();}
      } else if (returnFocus.current?.isConnected && returnFocus.current.closest(".react-flow")) returnFocus.current.focus();
      else {
        const node = store.getState().chart.present.nodes.find(node => focusedAsset?.nodeId ? node.id === focusedAsset.nodeId : node.data.contentAssetId === focusedAsset?.id);
        if (node) document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(node.id)}"] .editor-drag-handle`)?.focus();
      }
    });
  };
  const [assets, setAssets] = useState<AssetInfo[]>([]);
  const [busy, setBusy] = useState("");
  const operation = useRef(false);
  const [error, setError] = useState("");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const reportError = useCallback((error: unknown) => setError(message(error)), []);
  const [autosaver] = useState(() => {
    let saveFailure = "";
    return createAsyncAutosaver<Snapshot>(async snapshot => {
      snapshot.session.revision = await saveProject(snapshot, snapshot.session.revision);
    }, (status, error) => {
      setSaveStatus(status);
      if (error) { saveFailure = message(error); reportError(error); }
      else if (status === "saved" && saveFailure) {
        const previous = saveFailure; saveFailure = "";
        setError(current => current === previous ? "" : current);
      }
    });
  });

  const latest = useCallback((): ProjectDocument => {
    flushPendingEdits();
    const state = store.getState();
    return { project: state.project, chart: selectChart(state) };
  }, [store]);
  const flush = useCallback(async () => {
    if (!session) return;
    autosaver.schedule({ ...latest(), session });
    await autosaver.flush();
  }, [session, autosaver, latest]);
  useLayoutEffect(() => {
    if (session && session.id === project.id) autosaver.schedule({ project, chart, session });
  }, [project, chart, session, autosaver]);
  useEffect(() => {
    const hidden = () => { if (document.visibilityState === "hidden") void flush().catch(reportError); };
    const unload = (event: BeforeUnloadEvent) => { if (autosaver.hasPending()) { event.preventDefault(); event.returnValue = ""; } };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("beforeunload", unload);
    return () => { document.removeEventListener("visibilitychange", hidden); window.removeEventListener("beforeunload", unload); void autosaver.flush().catch(reportError); };
  }, [flush, autosaver, reportError]);

  const run = useCallback(async (label: string, work: () => Promise<void>) => {
    if (operation.current) return;
    operation.current = true; setBusy(label); setError("");
    try { await work(); } catch (error) { reportError(error); }
    finally { operation.current = false; setBusy(""); }
  }, [reportError]);

  const openProject = async (record: StoredProject) => {
    await flush();
    if (session?.id === record.id) record = await getProject(record.id);
    const files = await listAssets(record.id);
    dispatch(updateProject(record.project));
    dispatch(loadChart(record.chart));
    dispatch(setActiveKeyboardScope(null));
    dispatch(setEnteredGroup(null));
    dispatch(setToolMode("select"));
    setFocusedAsset(null);
    setSession({ id: record.id, revision: record.revision });
    setAssets(files); setPickerOpen(false); setAssetsOpen(false); setError("");
    try { localStorage.setItem("dinogram.recentProject", record.id); } catch { /* Preferences are optional. */ }
  };
  const importProject = async (file: File) => {
    const imported = await importProjectFile(file);
    if (imported.document.chart.nodes.some(node => !Object.prototype.hasOwnProperty.call(shapeMap, node.data.iconKey)) || imported.document.chart.edges.some(edge => !Object.prototype.hasOwnProperty.call(shapeMap, edge.data.iconKey))) throw new Error("This project contains an unsupported element icon.");
    if(imported.document.chart.contentAssets?.some(asset=>asset.defaults.data.iconKey!==undefined&&!Object.prototype.hasOwnProperty.call(shapeMap,String(asset.defaults.data.iconKey))))throw new Error("This project contains an unsupported asset icon.");
    await flush();
    const record = await createProject(imported.document, imported.assets);
    await openProject(record);
  };
  const closeProject = async () => {
    await flush();
    setFocusedAsset(null);
    setSession(null);
    dispatch(updateProject(getNewProject("")));
    dispatch(loadChart(getNewChart()));
    dispatch(setActiveKeyboardScope(null));
    dispatch(setEnteredGroup(null));
    setAssets([]);
    setPickerOpen(true);
  };
  const importAssets = async (files: File[]): Promise<AssetInfo[]> => {
    if (!session) throw new Error("Open or create a local project before adding files.");
    if (files.length > 100) throw new Error("Choose up to 100 files at a time.");
    const added: StoredAsset[] = [];
    for (const file of files) added.push(await prepareAsset(file, session.id));
    await addAssets(session.id, added);
    const next = await listAssets(session.id);
    setAssets(next);
    return next.filter(asset => added.some(item => item.id === asset.id));
  };
  const exportProject = async () => {
    // Capture the current editor, even if a storage error prevents autosaving.
    const document = structuredClone(latest());
    if (!document.project.name) throw new Error("Open a project before exporting.");
    const files = session ? await getAssets(session.id) : [];
    const blob = await exportProjectFile(document, files);
    downloadBlob(blob, `${document.project.name}.dinogram`);
  };

  return <projectFilesContext.Provider value={{ active: !!session, busy, error, saveStatus, assets, pickerOpen, setPickerOpen,
    setAssetsOpen, openAssetEditor, clearError: () => setError(""), reportError, run, openProject, closeProject, exportProject, importProject, importAssets,
    retry: () => { setError(""); void flush().catch(reportError); } }}>
    <div inert={!!focusedAsset} style={{display:"contents"}}>{children}</div>
    <OpenProjectDialog open={pickerOpen} onClose={session ? () => setPickerOpen(false) : undefined} />
    {focusedAsset && focusedAsset.projectId === project.id && <FocusedAssetEditor key={`${project.id}:${focusedAsset.id}`} assetId={focusedAsset.id} origin={focusedAsset.origin} onBack={closeAssetEditor} />}
    <AssetsDialog open={assetsOpen} onClose={() => setAssetsOpen(false)} />
    <Snackbar open={!!error} onClose={() => setError("")}><Alert severity="error" onClose={() => setError("")}
      action={saveStatus === "error" ? <Button color="inherit" onClick={() => { void flush().catch(reportError); }}>Retry save</Button> : undefined}>{error}</Alert></Snackbar>
    <Backdrop open={!!busy} sx={{ zIndex: theme => theme.zIndex.modal + 10, color: "#fff" }}>
      <Box role="status" sx={{ display: "flex", alignItems: "center", gap: 2 }}><CircularProgress color="inherit" /><Typography>{busy}</Typography></Box>
    </Backdrop>
  </projectFilesContext.Provider>;
}
