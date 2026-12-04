import type { ContentAsset } from "../storage/contentLibrary";
import type { AssetInfo } from "../storage/types";

export type AssetEntry = {source:"content";asset:ContentAsset} | {source:"file";asset:AssetInfo};
export type AssetFilter = "all" | "documents" | "media" | "files";
export const ASSET_DRAG_TYPE = "application/x-dinogram-asset";
export const assetEntryKey = (entry:AssetEntry) => `${entry.source}:${entry.asset.id}`;
export const canPlaceAsset = (entry:AssetEntry) => entry.source === "content" || entry.asset.kind !== "attachment";
export const assetEntryType = (entry:AssetEntry) => entry.source === "content"
  ? ({richText:"Rich text",code:"Code",drawing:"Drawing",image:"Image link",video:"Video link"})[entry.asset.kind]
  : ({image:"Image",video:"Video",attachment:"File"})[entry.asset.kind];

export function assetEntries(content:ContentAsset[], files:AssetInfo[]):AssetEntry[] {
  return [...content.map(asset => ({source:"content" as const,asset})), ...files.map(asset => ({source:"file" as const,asset}))]
    .sort((a,b) => a.asset.name.localeCompare(b.asset.name) || assetEntryKey(a).localeCompare(assetEntryKey(b)));
}
export function filterAssets(entries:AssetEntry[], query:string, filter:AssetFilter) {
  const search=query.trim().toLowerCase();
  return entries.filter(entry => {
    const kind=entry.asset.kind;
    const matches=filter === "all" || (filter === "documents" ? kind === "richText" || kind === "code" || kind === "drawing" : filter === "media" ? kind === "image" || kind === "video" : kind === "attachment");
    return matches && (!search || `${entry.asset.name} ${assetEntryType(entry)}`.toLowerCase().includes(search));
  });
}
export function readAssetDrag(raw:string, projectId:string):{source:"content"|"file";id:string}|null {
  try {
    const payload=JSON.parse(raw);
    if (!projectId || payload?.projectId !== projectId || !["content","file"].includes(payload.source) || typeof payload.id !== "string" || !payload.id || payload.id.length > 256) return null;
    return {source:payload.source,id:payload.id};
  } catch { return null; }
}
