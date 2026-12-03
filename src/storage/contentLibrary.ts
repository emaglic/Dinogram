import type { ChartNode } from "../types/chart/nodes";
export type ContentKind = "richText" | "code" | "image" | "video";
export interface ContentBody {content:string; language?:string}
export interface ContentAsset extends ContentBody {
  id:string; name:string; kind:ContentKind;
  defaults:{width:number;height:number;data:Record<string,unknown>};
}
export interface ContentHistory {id:string;past:ContentBody[];future:ContentBody[];lastEdit:number}
const kinds=new Set(["richText","code","image","video"]);
export function bodyOf(node:ChartNode):ContentBody|null {
  if(node.type==="richText")return {content:String(node.data.content??"")};
  if(node.type==="code"){const code=node.data.code as {value?:string;language?:string}|undefined;return {content:code?.value??"",language:code?.language||"plaintext"};}
  if(node.type==="image"||node.type==="video"){
    const media=node.data[node.type] as {src?:string};
    if(media?.src)return {content:media.src};
  }
  return null;
}
export function equalBody(a:ContentBody,b:ContentBody){return a.content===b.content&&a.language===b.language;}
export function assetBody(asset:ContentBody):ContentBody{return {content:asset.content,...(asset.language!==undefined?{language:asset.language}:{})};}
export function hydrateContent(node:ChartNode,asset:ContentAsset):ChartNode {
  const ref=node.data.contentAssetId;
  const code=node.data.code as {value?:string;language?:string}|undefined;
  const media=node.data[node.type] as {src?:string}|undefined;
  const matches=node.type==="richText"?node.data.content===asset.content:node.type==="code"?code?.value===asset.content&&code?.language===asset.language:media?.src===asset.content;
  if(ref===asset.id&&matches)return node;
  const patch=node.type==="richText"?{content:asset.content}:node.type==="code"?{code:{...(node.data.code as object),value:asset.content,language:asset.language||"plaintext"}}:{[node.type]:{...(node.data[node.type] as object),src:asset.content}};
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
      asset={id,name:node.data.label,kind:node.type as ContentKind,...body,defaults:{width:node.width,height:node.height,data}};
      library=[...library,asset];byId.set(id,asset);
    }else if(acceptEdits){
      const prior=old.get(node.id),priorBody=prior?bodyOf(prior):null;
      if(priorBody&&prior?.data.contentAssetId===id&&!equalBody(priorBody,body)&&!equalBody(asset,body)){
        const after={...asset,...body};edits.push({before:asset,after});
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
    const patch=node.type==="richText"?{content:""}:node.type==="code"?{code:{...(node.data.code as object),value:""}}:{[node.type]:{...(node.data[node.type] as object),src:""}};
    return {...node,data:{...node.data,...patch}};
  })};
}
