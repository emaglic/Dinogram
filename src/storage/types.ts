import type { ProjectState } from "@/state/Project/projectSlice";
import type { ChartState } from "@/state/Chart/chartSlice";

export const FORMAT_VERSION = 1;
export const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_PROJECT_BYTES = 250 * 1024 * 1024;
export const MAX_JSON_BYTES = 20 * 1024 * 1024;
export const MAX_ASSETS = 1000;
export interface ProjectDocument { project: ProjectState; chart: ChartState }
export interface StoredProject extends ProjectDocument { id: string; version: number; revision: number }
export type AssetKind = "image" | "video" | "attachment";
export interface AssetInfo {
  id: string; projectId: string; name: string; mime: string; size: number;
  kind: AssetKind; width?: number; height?: number;
}
export interface StoredAsset extends AssetInfo { blob: Blob }
export interface ProjectSession { id: string; revision: number }
export const assetKey = (projectId: string, id: string) => [projectId, id];

export function assertSize(size: number, limit: number, message: string) {
  if (!Number.isSafeInteger(size) || size < 0 || size > limit) throw new Error(message);
}
