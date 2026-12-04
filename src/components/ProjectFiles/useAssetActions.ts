import { useDispatch, useStore } from "react-redux";
import { addContentAsset, selectContentAssets, selectNodes } from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";
import type { ChartNode } from "@/types/chart/nodes";
import type { AssetEditorOrigin } from "@/storage/runtimeContext";
import { reconcileContent } from "@/storage/contentLibrary";
import { flushPendingEdits } from "@/storage/pendingEdits";
import { getAsset } from "@/storage/repository";
import { downloadBlob } from "@/storage/projectArchive";
import richTextFactory from "@/base/nodes/richText";
import drawingFactory from "@/base/nodes/drawing";
import codeFactory from "@/base/nodes/code";
import useProjectFiles from "@/hooks/useProjectFiles";
import useContentPlacement from "./useContentPlacement";
import useAssetInsertion from "./useAssetInsertion";

export default function useAssetActions() {
  const files=useProjectFiles(), dispatch=useDispatch(), store=useStore<RootState>();
  const placeContent=useContentPlacement(), {place:placeFile,placeLink,importAndPlace}=useAssetInsertion();
  const newDocument=(kind:"richText"|"code"|"drawing", origin:AssetEditorOrigin="assets") => {
    if (!files.active || files.busy) return;
    flushPendingEdits();
    const node=({richText:richTextFactory,code:codeFactory,drawing:drawingFactory}[kind])(selectNodes(store.getState()));
    const assets=selectContentAssets(store.getState());
    const label=kind === "richText" ? "Untitled document" : kind === "code" ? "Untitled code" : "Untitled drawing";
    let name=label,suffix=2;
    while (assets.some(asset => asset.name === name)) name=`${label} ${suffix++}`;
    const asset=reconcileContent([{...node,data:{...node.data,label:name}} as ChartNode],[]).assets[0];
    dispatch(addContentAsset(asset));
    files.openAssetEditor(asset.id,origin);
    return asset.id;
  };
  const download=(id:string,name:string) => {
    const projectId=store.getState().project.id;
    void files.run("Preparing file...",async () => { const file=await getAsset(projectId,id); downloadBlob(file.blob,name); });
  };
  return {newDocument,placeContent,placeFile,placeLink,importAndPlace,download};
}
