import type { ChartNode } from "@/types/chart/nodes";
import type { AssetInfo } from "@/storage/types";

export type MediaKind = "image" | "video";
export function mediaKind(node: ChartNode | undefined): MediaKind | undefined {
  return node?.type === "image" || node?.type === "video" ? node.type : undefined;
}
export function mediaSource(node: ChartNode | undefined): { src?: string; assetId?: string } | undefined {
  const kind = mediaKind(node);
  const media = kind && node?.data[kind];
  return media && typeof media === "object" ? media : undefined;
}
export function emptyMediaKind(node: ChartNode | undefined) {
  const media = mediaSource(node);
  return media && !media.src && !media.assetId ? mediaKind(node) : undefined;
}
export function fileMediaKind(file: Pick<File, "type" | "name">): MediaKind | undefined {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type) return undefined;
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (["png", "jpg", "jpeg", "gif", "webp", "avif", "bmp", "svg"].includes(extension ?? "")) return "image";
  if (["mp4", "webm", "ogv"].includes(extension ?? "")) return "video";
  return undefined;
}
export function selectedEmptyMedia(nodes: ChartNode[], selectedEdgeCount: number) {
  const selected = nodes.filter(node => node.selected);
  return selected.length === 1 && selectedEdgeCount === 0 && emptyMediaKind(selected[0]) ? selected[0] : undefined;
}
export function mediaFillPatch(node: ChartNode | undefined, asset: AssetInfo, replace = false) {
  const kind = mediaKind(node);
  if (!node || !kind) throw new Error("This media element is no longer available.");
  if (node.data.locked || !node.data.visible) throw new Error("Unlock and show this element before adding media.");
  if (!replace && !emptyMediaKind(node)) throw new Error("This element already contains media. Use Replace file to change it.");
  if (asset.kind !== kind) throw new Error(`Choose a supported ${kind} file for this element.`);
  return { [kind]: { ...mediaSource(node), src: "", assetId: asset.id } };
}
