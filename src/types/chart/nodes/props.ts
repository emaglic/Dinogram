import type { NodeProps } from "@xyflow/react";

/** Renderer data follows the existing node factories; no saved-data conversion. */
export type CanvasNodeProps<TData> = Pick<NodeProps, "id" | "selected" | "type"> & {
  data: TData;
};
