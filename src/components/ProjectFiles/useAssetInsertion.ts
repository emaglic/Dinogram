import { setEnteredGroup } from "@/state/Settings/settingsSlice";
import { useCallback } from "react";
import { useDispatch, useStore } from "react-redux";
import { useReactFlow } from "@xyflow/react";
import { createNode, selectNodes } from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";
import useViewportCenteredNode from "@/hooks/useViewportCenteredNode";
import useProjectFiles from "@/hooks/useProjectFiles";
import imageFactory from "@/base/nodes/image";
import videoFactory from "@/base/nodes/video";
import type { AssetInfo } from "@/storage/types";

export default function useAssetInsertion() {
  const projectFiles = useProjectFiles();
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const center = useViewportCenteredNode();
  const { screenToFlowPosition } = useReactFlow();
  const place = useCallback((asset: AssetInfo, point?: { x: number; y: number }) => {
    if (asset.kind === "attachment") { projectFiles.setAssetsOpen(true); return; }
    const nodes = selectNodes(store.getState());
    const base = asset.kind === "image" ? imageFactory(nodes) : videoFactory(nodes);
    const width = asset.width || 640, height = asset.height || 360;
    const scale = Math.min(1, 480 / width, 320 / height);
    const node = center({ ...base, width: Math.max(10, width * scale), height: Math.max(10, height * scale), data: { ...base.data,
      label: asset.name, ...(asset.kind === "image" ? { image: { src: "", assetId: asset.id, size: "contain" } } : { video: { src: "", assetId: asset.id } }) } });
    if (point) { const position = screenToFlowPosition(point, { snapToGrid: false }); node.position = { x: position.x - node.width / 2, y: position.y - node.height / 2 }; }
    dispatch(setEnteredGroup(null));dispatch(createNode(node));
  }, [projectFiles, store, center, screenToFlowPosition, dispatch]);
  const importAndPlace = async (files: File[], point?: { x: number; y: number }) => {
    const assets = await projectFiles.importAssets(files);
    assets.forEach((asset, index) => place(asset, point ? { x: point.x + index * 24, y: point.y + index * 24 } : undefined));
  };
  const placeLink = (kind: "image" | "video") => {
    const nodes = selectNodes(store.getState());
    dispatch(setEnteredGroup(null));dispatch(createNode(center(kind === "image" ? imageFactory(nodes) : videoFactory(nodes))));
  };
  return { place, importAndPlace, placeLink };
}
