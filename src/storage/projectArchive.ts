import { packContentChart, reconcileContent, type ContentAsset } from "./contentLibrary.ts";
import { validHierarchy } from "../utils/groupHierarchy.ts";
import type { ChartNode } from "../types/chart/nodes";
import { strFromU8, strToU8, unzip, zip, type Zippable } from "fflate";
import { FORMAT_VERSION, MAX_ASSETS, MAX_FILE_BYTES, MAX_JSON_BYTES, MAX_PROJECT_BYTES, assertSize, type AssetInfo, type ProjectDocument, type StoredAsset } from "./types.ts";
import { richTextAssetIds } from "./richTextAssets.ts";

const idPattern = /^[a-zA-Z0-9_-]{1,128}$/;
const nodeTypes = new Set(["shape", "text", "richText", "image", "video", "drawing", "code", "web", "group"]);
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === "string";
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
function requireValue(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
function parseJSON(bytes: Uint8Array | undefined): unknown {
  requireValue(bytes && bytes.length <= MAX_JSON_BYTES, "Missing or oversized project metadata.");
  return JSON.parse(strFromU8(bytes), (key, value: unknown) => {
    requireValue(!["__proto__", "prototype", "constructor"].includes(key), "Invalid metadata property.");
    return value;
  });
}
export function validateDocument(value: unknown): asserts value is ProjectDocument {
  requireValue(object(value) && object(value.project) && object(value.chart), "This file does not contain a Dinogram project.");
  const { project, chart } = value;
  requireValue(text(project.id) && idPattern.test(project.id) && text(project.name) && text(project.createdDate) && text(project.lastUpdated) && text(project.projectDescription) && ["light", "dark"].includes(String(project.mode)), "Invalid project details.");
  requireValue(Array.isArray(chart.nodes) && chart.nodes.length <= 20000 && Array.isArray(chart.edges) && chart.edges.length <= 50000 && finite(chart.timestamp), "Invalid diagram contents.");
  const contentIds=new Set<string>();
  if(chart.contentAssets!==undefined){
    requireValue(Array.isArray(chart.contentAssets)&&chart.contentAssets.length<=MAX_ASSETS,"Invalid content library.");
    for(const asset of chart.contentAssets){
      requireValue(object(asset)&&text(asset.id)&&idPattern.test(asset.id)&&!contentIds.has(asset.id)&&text(asset.name)&&["richText","code","drawing","image","video"].includes(String(asset.kind))&&text(asset.content),"Invalid content asset.");
      contentIds.add(asset.id);
      requireValue(object(asset.defaults)&&finite(asset.defaults.width)&&asset.defaults.width>0&&finite(asset.defaults.height)&&asset.defaults.height>0&&object(asset.defaults.data),"Invalid asset placement defaults.");
      if(asset.kind==="code")requireValue(text(asset.language),"Invalid code asset language.");
      if(asset.kind==="richText")richTextAssetIds(asset.content);
      if(asset.kind==="image"||asset.kind==="video")requireValue(!asset.content.startsWith("blob:"),"Temporary media links cannot be saved.");
      const appearance={stroke:{color:"#000",width:0,opacity:100},...asset.defaults.data,type:"node",label:asset.name,iconKey:asset.defaults.data.iconKey??asset.kind,zIndex:0,visible:true,locked:false,rotation:0,
        ...(asset.kind==="drawing"?{drawing:{...(asset.defaults.data.drawing as object),base64:asset.content||null}}:asset.kind==="richText"?{content:asset.content}:asset.kind==="code"?{code:{value:asset.content,language:asset.language}}:asset.kind==="image"?{image:{src:asset.content,size:"contain"}}:{video:{src:asset.content}})};
      validateDocument({project,chart:{nodes:[{id:asset.id,type:asset.kind,selected:false,position:{x:0,y:0},width:asset.defaults.width,height:asset.defaults.height,data:appearance}],edges:[],timestamp:0}});
    }
  }
  const library=new Map((chart.contentAssets as ContentAsset[]|undefined??[]).map(a=>[a.id,a]));
  const ids = new Set<string>();

  for (const node of chart.nodes) {
    requireValue(object(node) && text(node.id) && idPattern.test(node.id) && !ids.has(node.id) && text(node.type) && nodeTypes.has(node.type), "Invalid or duplicate element.");
    ids.add(node.id);
    requireValue(object(node.position) && finite(node.position.x) && finite(node.position.y) && finite(node.width) && node.width > 0 && finite(node.height) && node.height > 0, "Invalid element geometry.");
    const data = node.data;
    requireValue(object(data) && text(data.label) && text(data.iconKey) && data.type === "node" && finite(data.zIndex) && finite(data.rotation) && typeof data.visible === "boolean" && typeof data.locked === "boolean", "Invalid element properties.");
    if(data.affine!==undefined)requireValue(Array.isArray(data.affine)&&data.affine.length===4&&data.affine.every(finite)&&Math.abs(data.affine[0]*data.affine[3]-data.affine[1]*data.affine[2])>1e-12,"Invalid element transform.");
    if(data.contentScale!==undefined)requireValue(object(data.contentScale)&&finite(data.contentScale.x)&&data.contentScale.x>0&&finite(data.contentScale.y)&&data.contentScale.y>0,"Invalid content scale.");
    if(data.groupBackground!==undefined)requireValue(object(data.groupBackground)&&text(data.groupBackground.color)&&/^#[0-9a-f]{6}$/i.test(data.groupBackground.color)&&finite(data.groupBackground.opacity)&&data.groupBackground.opacity>=0&&data.groupBackground.opacity<=1,"Invalid group background.");
    if (node.parentId !== undefined) { requireValue(text(node.parentId) && node.parentId !== node.id, "Invalid group membership."); }
    if(data.contentAssetId!==undefined){const asset=library.get(String(data.contentAssetId));requireValue(text(data.contentAssetId)&&!!asset&&asset.kind===node.type,"Missing or mismatched content asset.");}
    if (["image", "video", "text", "code", "drawing"].includes(node.type)) requireValue(object(data[node.type]), "Missing element content.");
    if (["shape", "text", "image", "video", "code", "drawing"].includes(node.type)) {
      requireValue(object(data.stroke) && text(data.stroke.color) && finite(data.stroke.width) && finite(data.stroke.opacity), "Invalid element appearance.");
    }
    if (node.type === "image" || node.type === "video") {
      const media = data[node.type] as Record<string, unknown>;
      requireValue(text(media.src) && !media.src.startsWith("blob:"), "Temporary media links cannot be imported.");
      requireValue(media.assetId === undefined || text(media.assetId) && idPattern.test(media.assetId), "Invalid file reference.");
      if (node.type === "image") requireValue(text(media.size), "Invalid image sizing.");
    }
    if (node.type === "richText") {
      requireValue(text(data.content), "Invalid text content.");
      richTextAssetIds(data.content);
    }
    if (node.type === "web") requireValue(text(data.url) && (!data.url || /^https?:\/\//i.test(data.url)), "Web embeds require an HTTP or HTTPS link.");
    if (node.type === "text") requireValue(object(data.text) && text(data.text.value) && text(data.text.align) && text(data.text.size) && text(data.text.color) && finite(data.text.opacity) && object(data.fill), "Invalid text content.");
    if (node.type === "code") requireValue(object(data.code) && text(data.code.value) && text(data.code.language), "Invalid code content.");
    if (node.type === "drawing") requireValue(object(data.drawing) && (data.drawing.base64 === null || text(data.drawing.base64) && data.drawing.base64.startsWith("data:image/")), "Invalid drawing contents.");
    if (node.type === "shape") requireValue(object(data.fill) && text(data.fill.color) && finite(data.fill.opacity), "Invalid shape appearance.");
  }
  requireValue(validHierarchy(chart.nodes as ChartNode[]),"Groups must be acyclic and at most 10 levels deep.");
  const edgeIds = new Set<string>();
  for (const edge of chart.edges) {
    requireValue(object(edge) && text(edge.id) && idPattern.test(edge.id) && !edgeIds.has(edge.id) && text(edge.source) && ids.has(edge.source) && text(edge.target) && ids.has(edge.target), "Invalid line or endpoint.");
    edgeIds.add(edge.id);
    requireValue(object(edge.data) && edge.data.type === "edge" && text(edge.data.label) && text(edge.data.iconKey) && object(edge.data.stroke) && text(edge.data.stroke.color) && finite(edge.data.stroke.width) && finite(edge.data.stroke.opacity)
      && ["bezier", "simpleBezier", "smoothStep", "straight"].includes(String(edge.data.pathType)) && finite(edge.data.zIndex) && typeof edge.data.visible === "boolean" && typeof edge.data.locked === "boolean", "Invalid line properties.");
  }
}

export function referencedAssetIds(document: ProjectDocument) {
  return [...(document.chart.contentAssets??[]).flatMap(asset=>asset.kind==="richText"?richTextAssetIds(asset.content):[]),...document.chart.nodes.flatMap(node => {
    if (node.type === "richText") return richTextAssetIds(String(node.data.content ?? ""));
    if(node.data.contentAssetId&&document.chart.contentAssets?.some(asset=>asset.id===node.data.contentAssetId&&(asset.kind==="image"||asset.kind==="video")))return [];
    const data = node.type === "image" ? node.data.image : node.type === "video" ? node.data.video : undefined;
    return object(data) && text(data.assetId) && !data.src ? [data.assetId] : [];
  })];
}
const digest = async (bytes: Uint8Array<ArrayBuffer>) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), value => value.toString(16).padStart(2, "0")).join("");

export async function exportProjectFile(document: ProjectDocument, assets: StoredAsset[]): Promise<Blob> {
  validateDocument(document);
  requireValue(assets.length <= MAX_ASSETS, "Too many files in this project.");
  assertSize(assets.reduce((n, a) => n + a.size, 0), MAX_PROJECT_BYTES, "Project exceeds the 250 MB export limit.");
  const files: Zippable = {};
  const index: (AssetInfo & { path: string; sha256: string })[] = [];
  for (const { blob, ...asset } of assets) {
    requireValue(idPattern.test(asset.id) && asset.projectId === document.project.id && asset.size === blob.size, "Invalid project file metadata.");
    assertSize(blob.size, MAX_FILE_BYTES, "A file exceeds the 100 MB limit.");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const path = `assets/${asset.id}`;
    requireValue(!files[path], "Duplicate project file.");
    files[path] = bytes;
    index.push({ ...asset, path, sha256: await digest(bytes) });
  }
  const owned = new Set(index.map(a => a.id));
  requireValue(referencedAssetIds(document).every(id => owned.has(id)), "A referenced file is missing. Export could not be completed.");
  files["project.json"] = strToU8(JSON.stringify({...document,chart:packContentChart(document.chart)}));
  files["manifest.json"] = strToU8(JSON.stringify({ format: "dinogram", version: FORMAT_VERSION, assets: index }));
  assertSize((files["project.json"] as Uint8Array).length, MAX_JSON_BYTES, "Project text exceeds the 20 MB metadata limit.");
  const bytes = await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => zip(files, { level: 0 }, (error, data) => error ? reject(error) : resolve(new Uint8Array(data))));
  return new Blob([bytes], { type: "application/zip" });
}

export async function importProjectFile(file: Blob): Promise<{ document: ProjectDocument; assets: StoredAsset[] }> {
  assertSize(file.size, MAX_PROJECT_BYTES + 2 * MAX_JSON_BYTES, "This project file exceeds the import size limit.");
  let total = 0;
  const seen = new Set<string>();
  const entries = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
    void file.arrayBuffer().then(buffer => {
      try {
        unzip(new Uint8Array(buffer), { filter: entry => {
          try {
            requireValue(!seen.has(entry.name) && (entry.name === "manifest.json" || entry.name === "project.json" || /^assets\/[a-zA-Z0-9_-]{1,128}$/.test(entry.name)), "Unexpected or duplicate archive entry.");
            seen.add(entry.name);
            requireValue(seen.size <= MAX_ASSETS + 2, "Too many files in the archive.");
            assertSize(entry.originalSize, entry.name.endsWith(".json") ? MAX_JSON_BYTES : MAX_FILE_BYTES, "An archive entry exceeds the allowed size.");
            total += entry.originalSize;
            assertSize(total, MAX_PROJECT_BYTES + 2 * MAX_JSON_BYTES, "Archive contents exceed the allowed size.");
            return true;
          } catch (error) { reject(error); return false; }
        } }, (error, data) => error ? reject(new Error("This file is not a valid .dinogram archive.")) : resolve(data));
      } catch { reject(new Error("This file is not a valid .dinogram archive.")); }
    }, reject);
  });
  const manifest = parseJSON(entries["manifest.json"]);
  const document = parseJSON(entries["project.json"]);
  requireValue(object(manifest) && manifest.format === "dinogram" && (manifest.version === FORMAT_VERSION || manifest.version === 1), "This project format/version is not supported.");
  requireValue(Array.isArray(manifest.assets) && manifest.assets.length <= MAX_ASSETS, "Invalid file inventory.");
  validateDocument(document);
  const projectId = crypto.randomUUID();
  const assets: StoredAsset[] = [];
  const assetIds = new Set<string>();
  for (const item of manifest.assets) {
    requireValue(object(item) && text(item.id) && idPattern.test(item.id) && !assetIds.has(item.id) && item.path === `assets/${item.id}` && text(item.name) && text(item.mime) && ["image", "video", "attachment"].includes(String(item.kind)) && text(item.sha256), "Invalid file inventory entry.");
    assetIds.add(item.id);
    const content = entries[String(item.path)];
    requireValue(content && content.length === item.size && await digest(new Uint8Array(content)) === item.sha256, "A project file is missing or damaged.");
    assets.push({ id: item.id, projectId, name: item.name, mime: item.mime, kind: item.kind as AssetInfo["kind"], size: content.length,
      ...(finite(item.width) && finite(item.height) ? { width: item.width, height: item.height } : {}), blob: new Blob([new Uint8Array(content)], { type: item.mime }) });
  }
  requireValue(Object.keys(entries).length === assets.length + 2 && referencedAssetIds(document).every(id => assetIds.has(id)), "Project file references are incomplete.");
  assertSize(assets.reduce((n, a) => n + a.size, 0), MAX_PROJECT_BYTES, "Project files exceed the 250 MB limit.");
  if(document.chart.contentAssets)document.chart.nodes=reconcileContent(document.chart.nodes,document.chart.contentAssets).nodes;
  document.project = { ...document.project, id: projectId, name: `${document.project.name} (imported)`, createdDate: new Date().toISOString(), lastUpdated: new Date().toISOString() };
  document.chart.nodes = document.chart.nodes.map(node => ({ ...node, selected: false, dragging: false, resizing: false }));
  return { document, assets };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url; anchor.download = filename.replace(/[\\/:*?"<>|]/g, "_");
  window.document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
