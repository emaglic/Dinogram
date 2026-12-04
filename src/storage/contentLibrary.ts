import type { ChartNode } from "../types/chart/nodes";
export type ContentKind = "richText" | "code" | "drawing" | "image" | "video";
export interface DrawingBackground {backgroundColor?:string;displayBackgroundColor?:boolean}
export interface ContentBody {content:string; language?:string;drawingBackground?:DrawingBackground}
export interface ContentAsset extends Omit<ContentBody,"drawingBackground"> {
  id:string; name:string; kind:ContentKind;
  defaults:{width:number;height:number;data:Record<string,unknown>};
}
export interface ContentHistory {id:string;past:ContentBody[];future:ContentBody[];lastEdit:number}
const kinds=new Set(["richText","code","drawing","image","video"]);
export function bodyOf(node:ChartNode):ContentBody|null {
  if(node.type==="drawing")return {content:String((node.data.drawing as {base64?:string|null})?.base64??""),drawingBackground:drawingBackground(node.data.drawing)};
  if(node.type==="richText")return {content:String(node.data.content??"")};
  if(node.type==="code"){const code=node.data.code as {value?:string;language?:string}|undefined;return {content:code?.value??"",language:code?.language||"plaintext"};}
  if(node.type==="image"||node.type==="video"){
    const media=node.data[node.type] as {src?:string};
    if(media?.src)return {content:media.src};
  }
  return null;
}
function drawingBackground(value:unknown):DrawingBackground|undefined {
  const data=value as DrawingBackground|undefined;
  if(data?.backgroundColor===undefined&&data?.displayBackgroundColor===undefined)return undefined;
  return {backgroundColor:data?.backgroundColor,displayBackgroundColor:data?.displayBackgroundColor};
}
export function equalBody(a:ContentBody,b:ContentBody){return a.content===b.content&&a.language===b.language&&a.drawingBackground?.backgroundColor===b.drawingBackground?.backgroundColor&&a.drawingBackground?.displayBackgroundColor===b.drawingBackground?.displayBackgroundColor;}
export function assetBody(asset:ContentBody & Partial<Pick<ContentAsset,'kind'|'defaults'>>):ContentBody {
  return {content:asset.content,...(asset.language!==undefined?{language:asset.language}:{}),...(asset.kind==='drawing'?{drawingBackground:drawingBackground(asset.defaults?.data.drawing)}:{})};
}
/** Background remains in stored drawing defaults; snapshots carry it only for shared undo. */
export function withContentBody(asset:ContentAsset,body:ContentBody):ContentAsset {
  const next={...asset,content:body.content,...(body.language!==undefined?{language:body.language}:{})};
  if(asset.kind==='drawing'&&body.drawingBackground){
    next.defaults={...asset.defaults,data:{...asset.defaults.data,drawing:{...(asset.defaults.data.drawing as object),...body.drawingBackground,base64:null}}};
  }
  return next;
}
export function hydrateContent(node:ChartNode,asset:ContentAsset):ChartNode {
  const ref=node.data.contentAssetId;
  const code=node.data.code as {value?:string;language?:string}|undefined;
  const media=node.data[node.type] as {src?:string}|undefined;
  const background=asset.kind==='drawing'?drawingBackground(asset.defaults.data.drawing):undefined;
  const sameBackground=!background||equalBody({content:'',drawingBackground:background},{content:'',drawingBackground:drawingBackground(node.data.drawing)});
  const matches=node.type==="drawing"?(node.data.drawing as {base64?:string|null})?.base64===(asset.content||null)&&sameBackground:node.type==="richText"?node.data.content===asset.content:node.type==="code"?code?.value===asset.content&&code?.language===asset.language:media?.src===asset.content;
  if(ref===asset.id&&matches)return node;
  const patch=node.type==="drawing"?{drawing:{...(node.data.drawing as object),...background,base64:asset.content||null}}:node.type==="richText"?{content:asset.content}:node.type==="code"?{code:{...(node.data.code as object),value:asset.content,language:asset.language||"plaintext"}}:{[node.type]:{...(node.data[node.type] as object),src:asset.content}};
  return {...node,data:{...node.data,...patch,contentAssetId:asset.id}};
}
export function reconcileContent(nodes:ChartNode[],assets:ContentAsset[],previous:ChartNode[]=[],acceptEdits=false){
  let cleaned=nodes;
  nodes.forEach((node,index)=>{if(acceptEdits&&(node.type==="image"||node.type==="video")&&node.data.contentAssetId&&!bodyOf(node)){
    if(cleaned===nodes)cleaned=nodes.slice();const data={...node.data};delete data.contentAssetId;cleaned[index]={...node,data};
  }});
  nodes=cleaned;
  let library=assets;const byId=new Map(assets.map(a=>[a.id,a])),old=acceptEdits?new Map(previous.map(n=>[n.id,n])):new Map<string,ChartNode>();
  const resolvedIds=new Map<string,string>();
  const edits:{before:ContentAsset;after:ContentAsset}[]=[];
  for(const node of nodes){
    if(!kinds.has(node.type))continue;
    const body=bodyOf(node);if(!body)continue;
    let id=node.data.contentAssetId||node.id;
    if(acceptEdits&&!node.data.contentAssetId&&(node.type==="image"||node.type==="video")&&old.has(node.id)&&!bodyOf(old.get(node.id)!)&&byId.has(id)){
      const stem=node.id.slice(0,110);let suffix=1;while(byId.has(`${stem}-link-${suffix}`))suffix++;id=`${stem}-link-${suffix}`;
    }
    resolvedIds.set(node.id,id);
    let asset=byId.get(id);
    if(!asset){
      const data={...node.data};for(const key of ["contentAssetId","content","code","image","video","affine","contentScale","rotation","_render"])delete data[key];
      if(node.type==="drawing")data.drawing={...(data.drawing as object),base64:null};
      asset={id,name:node.data.label,kind:node.type as ContentKind,content:body.content,...(body.language!==undefined?{language:body.language}:{}),defaults:{width:node.width,height:node.height,data}};
      library=[...library,asset];byId.set(id,asset);
    }else if(acceptEdits){
      const prior=old.get(node.id),priorBody=prior?bodyOf(prior):null;
      if(priorBody&&prior?.data.contentAssetId===id&&!equalBody(priorBody,body)&&!equalBody(assetBody(asset),body)){
        const after=withContentBody(asset,body);edits.push({before:asset,after});
        library=library.map(a=>a.id===id?after:a);byId.set(id,after);
      }
    }
  }
  let hydrated=nodes;
  nodes.forEach((node,index)=>{if(!node.data.contentAssetId&&!bodyOf(node))return;const asset=byId.get(resolvedIds.get(node.id)||node.data.contentAssetId||node.id);if(!asset||asset.kind!==node.type||!kinds.has(node.type))return;const next=hydrateContent(node,asset);if(next!==node){if(hydrated===nodes)hydrated=nodes.slice();hydrated[index]=next;}});
  return {nodes:hydrated,assets:library,edits};
}

/** Stored placements reference canonical content; bodies are materialized only at runtime. */
export function packContentChart<T extends {nodes:ChartNode[];contentAssets?:ContentAsset[]}>(chart:T):T {
  if(!chart.contentAssets?.length)return chart;
  const owned=new Set(chart.contentAssets.map(a=>a.id));
  return {...chart,nodes:chart.nodes.map(node=>{
    if(!node.data.contentAssetId||!owned.has(node.data.contentAssetId))return node;
    const patch=node.type==="drawing"?{drawing:{...(node.data.drawing as object),base64:null}}:node.type==="richText"?{content:""}:node.type==="code"?{code:{...(node.data.code as object),value:""}}:{[node.type]:{...(node.data[node.type] as object),src:""}};
    return {...node,data:{...node.data,...patch}};
  })};
}
