import { useReactFlow } from "@xyflow/react";
import { useDispatch, useStore } from "react-redux";
import { createNode, selectContentAssets, selectNodes } from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";
import type { ChartNode } from "@/types/chart/nodes";
import { setEnteredGroup } from "@/state/Settings/settingsSlice";
import { flushPendingEdits } from "@/storage/pendingEdits";
import { hydrateContent } from "@/storage/contentLibrary";
import richTextFactory from "@/base/nodes/richText";
import drawingFactory from "@/base/nodes/drawing";
import codeFactory from "@/base/nodes/code";
import imageFactory from "@/base/nodes/image";
import videoFactory from "@/base/nodes/video";
import useViewportCenteredNode from "@/hooks/useViewportCenteredNode";

export default function useContentPlacement() {
  const dispatch = useDispatch(), store = useStore<RootState>(), center = useViewportCenteredNode();
  const {screenToFlowPosition}=useReactFlow();
  return (id: string, point?:{x:number;y:number}) => {
    flushPendingEdits();
    const asset = selectContentAssets(store.getState()).find(asset => asset.id === id);
    if (!asset) return;
    const factories = {richText:richTextFactory, code:codeFactory, drawing:drawingFactory, image:imageFactory, video:videoFactory};
    const base = factories[asset.kind](selectNodes(store.getState()));
    const node = hydrateContent({...base, type:asset.kind, width:asset.defaults.width, height:asset.defaults.height,
      data:{...base.data, ...asset.defaults.data, type:"node", label:asset.name, locked:false, visible:true, rotation:0}} as ChartNode, asset);
    const placed=center(node);
    if (point) {
      const position=screenToFlowPosition(point,{snapToGrid:false});
      placed.position={x:position.x-node.width/2,y:position.y-node.height/2};
    }
    dispatch(setEnteredGroup(null));
    dispatch(createNode(placed));
  };
}
