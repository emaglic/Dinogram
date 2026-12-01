import { useEffect, useState, type DragEvent, type ReactNode } from "react";
import { useSelector, useStore } from "react-redux";
import { Box, Typography } from "@mui/material";
import { selectActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import useProjectFiles from "@/hooks/useProjectFiles";
import useAssetInsertion from "./useAssetInsertion";
import useMediaFill from "./useMediaFill";
import { fileMediaKind, selectedEmptyMedia } from "@/utils/mediaTarget";
import { selectNodes, selectSelectedEdges } from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";

const editable = (target: EventTarget | null) => target instanceof Element && !!target.closest('input,textarea,select,[contenteditable="true"],.monaco-editor,[role="dialog"]');
export default function CanvasFileInput({ children }: { children: ReactNode }) {
  const files = useProjectFiles();
  const { importAndPlace } = useAssetInsertion();
  const fill = useMediaFill();
  const store = useStore<RootState>();
  const scope = useSelector(selectActiveKeyboardScope);
  const [over, setOver] = useState(false);
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (!files.active || files.pickerOpen || files.busy || scope || editable(event.target)) return;
      const media = Array.from(event.clipboardData?.files ?? []).filter(file => fileMediaKind(file));
      if (!media.length) return;
      event.preventDefault();
      const state = store.getState();
      const target = selectedEmptyMedia(selectNodes(state), selectSelectedEdges(state).length);
      void files.run("Pasting media…", () => target ? fill(target.id, media) : importAndPlace(media));
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [files, scope, importAndPlace, fill, store]);
  const dragOver = (event: DragEvent) => {
    if (!event.dataTransfer.types.includes("Files") || editable(event.target)) return;
    event.preventDefault(); event.dataTransfer.dropEffect = files.active ? "copy" : "none";
    setOver(files.active);
  };
  return <Box onDragOverCapture={event => { if (event.target instanceof Element && event.target.closest("[data-media-placeholder]")) setOver(false); }}
    onDragOver={dragOver} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false); }}
    onDrop={event => {
      if (!event.dataTransfer.types.includes("Files") || editable(event.target)) return;
      event.preventDefault(); setOver(false);
      const picked = Array.from(event.dataTransfer.files);
      if (!picked.length) return;
      const point = { x: event.clientX, y: event.clientY };
      void files.run("Importing files…", async () => {
        if (picked.length === 1 && picked[0].name.toLowerCase().endsWith(".dinogram")) await files.importProject(picked[0]);
        else await importAndPlace(picked, point);
      });
    }} sx={{ position: "relative", minWidth: 0, minHeight: 0, height: "100%" }}>
    {children}
    {over && <Box sx={{ position: "absolute", inset: 4, border: "2px dashed", borderColor: "primary.main", bgcolor: "background.paper", opacity: 0.9, pointerEvents: "none", zIndex: 10, display: "grid", placeItems: "center" }}><Typography>Drop files to add them to this project</Typography></Box>}
  </Box>;
}
