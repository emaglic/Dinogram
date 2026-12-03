import type { Node as FlowNode } from "@xyflow/react";

export type NodeTypes = "web" | "richText" | "shape" | "text" | "image" | "video" | "code" | "drawing" | "group";

export interface Node<TData extends BaseNodeData> extends FlowNode<TData, NodeTypes> {
  id: string;
  position: { x: number; y: number };
  width: number;
  height: number;
  data: TData;
  type: NodeTypes;
  selected: boolean;
}

export interface BaseNodeData {
  [key: string]: unknown;
  label: string;
  zIndex: number;
  type: "node";
  visible: boolean;
  locked: boolean;
  iconKey: string;
  rotation: number;
  contentAssetId?: string;
  affine?: [number, number, number, number];
  contentScale?: { x: number; y: number };
  groupBackground?: { color: string; opacity: number };
  _render?: { matrix: [number, number, number, number, number, number]; width: number; height: number };
  baseNodeComponent?: { showHeader?: boolean; autoSize?: boolean };
}
