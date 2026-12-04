import { measureText } from "./textSizing.ts";
import type { ChartNode } from "@/types/chart/nodes";

export type Matrix = [number, number, number, number, number, number];
export const identity: Matrix = [1, 0, 0, 1, 0, 0];
export const multiply = (a: Matrix, b: Matrix): Matrix => [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3], a[1]*b[2]+a[3]*b[3], a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];
export const point = (m: Matrix, x: number, y: number) => ({x:m[0]*x+m[2]*y+m[4], y:m[1]*x+m[3]*y+m[5]});
export const inverse = (m: Matrix): Matrix => {
  const d=m[0]*m[3]-m[1]*m[2];
  if (Math.abs(d)<1e-12) throw new Error("Singular transform");
  return [m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d];
};
export const translate = (x:number,y:number): Matrix => [1,0,0,1,x,y];
export const rotate = (r:number): Matrix => [Math.cos(r),Math.sin(r),-Math.sin(r),Math.cos(r),0,0];
export function localMatrix(n: ChartNode): Matrix {
  const r=(n.data.rotation||0)*Math.PI/180, rotation=rotate(r);
  if(n.data.affine) return multiply(translate(n.position.x,n.position.y), multiply(rotation,[...n.data.affine,0,0]));
  const w=n.width/2,h=n.height/2;
  return multiply(translate(n.position.x+w,n.position.y+h),multiply(rotation,translate(-w,-h)));
}
export function worldMatrices(nodes: ChartNode[]) {
  const byId=new Map(nodes.map(n=>[n.id,n])), result=new Map<string,Matrix>(), visiting=new Set<string>();
  const get=(id:string):Matrix=>{
    if(result.has(id)) return result.get(id)!;
    const n=byId.get(id);
    if(!n || visiting.has(id)) return identity;
    visiting.add(id);
    const m=multiply(n.parentId?get(n.parentId):identity,localMatrix(n));
    visiting.delete(id);result.set(id,m);return m;
  };
  nodes.forEach(n=>get(n.id));return result;
}
export function bounds(m:Matrix,w:number,h:number) {
  const p=[point(m,0,0),point(m,w,0),point(m,w,h),point(m,0,h)];
  const x=Math.min(...p.map(p=>p.x)),y=Math.min(...p.map(p=>p.y));
  return {x,y,width:Math.max(...p.map(p=>p.x))-x,height:Math.max(...p.map(p=>p.y))-y};
}
/** Store an arbitrary linear transform, including shear, without losing rotation. */
export function withMatrix(n:ChartNode,m:Matrix,resize=false):ChartNode {
  const angle=Math.atan2(m[1],m[0]), residual=multiply(rotate(-angle),m);
  let width=n.width,height=n.height;
  const scale={...(n.data.contentScale??{x:1,y:1})};
  if(resize && n.type!=="group") {
    const sx=Math.hypot(m[0],m[1]),sy=Math.hypot(m[2],m[3]);
    width*=sx;height*=sy;scale.x*=sx;scale.y*=sy;
    residual[0]/=sx;residual[1]/=sx;residual[2]/=sy;residual[3]/=sy;
  }
  return {...n,position:{x:m[4],y:m[5]},width,height,measured:{width,height},data:{...n.data,rotation:angle*180/Math.PI,affine:residual.slice(0,4) as [number,number,number,number],contentScale:scale}};
}
export function selectionRoots(nodes:ChartNode[]) {
  const ids=new Set(nodes.filter(n=>n.selected).map(n=>n.id)),byId=new Map(nodes.map(n=>[n.id,n]));
  return nodes.filter(n=>{
    if(!ids.has(n.id))return false;
    let p=n.parentId;
    while(p){if(ids.has(p))return false;p=byId.get(p)?.parentId;}
    return true;
  });
}
export function transformSelection(nodes:ChartNode[],transform:Matrix,resize=false,scaleContents=false) {
  if (resize && !scaleContents) return resizeLayout(nodes, transform);
  const worlds=worldMatrices(nodes),ids=new Set(selectionRoots(nodes).map(n=>n.id));
  return nodes.map(n=>ids.has(n.id)?withMatrix(n,multiply(inverse(n.parentId?worlds.get(n.parentId)!:identity),multiply(transform,worlds.get(n.id)!)),resize):n);
}
const canvasCache=new WeakMap<ChartNode,{key:string;node:ChartNode}>();
export function projectCanvasNodes(nodes:ChartNode[]):ChartNode[] {
  const worlds=worldMatrices(nodes);
  return nodes.map((n,zIndex)=>{
    const m=worlds.get(n.id)!,b=bounds(m,n.width,n.height);
    const key=`${zIndex}:${m.join(",")}`,cached=canvasCache.get(n);
    if(cached?.key===key)return cached.node;
    const projected={...n,parentId:undefined,position:{x:b.x,y:b.y},width:b.width,height:b.height,measured:{width:b.width,height:b.height},zIndex,
      data:{...n.data,_render:{matrix:[m[0],m[1],m[2],m[3],m[4]-b.x,m[5]-b.y] as Matrix,width:n.width,height:n.height}},
      ...(n.type==="richText"||n.type==="code"||n.type==="web"||n.type==="video"||n.type==="drawing"?{dragHandle:".editor-drag-handle"}:{})};
    canvasCache.set(n,{key,node:projected});return projected;
  });
}


/** Resize bounds recursively; content is laid out by each node renderer. */
export function resizeLayout(nodes: ChartNode[], transform: Matrix) {
  const worlds = worldMatrices(nodes), roots = new Set(selectionRoots(nodes).map(n => n.id));
  const byId = new Map(nodes.map(n => [n.id, n]));
  const affected = (n: ChartNode): boolean => roots.has(n.id) || !!(n.parentId && byId.has(n.parentId) && affected(byId.get(n.parentId)!));
  const nextWorlds = new Map<string, Matrix>();
  const result = new Map<string, ChartNode>();
  const visit = (n: ChartNode): ChartNode => {
    if (result.has(n.id)) return result.get(n.id)!;
    if (n.parentId && byId.has(n.parentId)) visit(byId.get(n.parentId)!);
    const old = worlds.get(n.id)!;
    if (!affected(n)) { nextWorlds.set(n.id, old); result.set(n.id, n); return n; }
    const target = multiply(transform, old);
    const oldX = Math.hypot(old[0], old[1]), oldY = Math.hypot(old[2], old[3]);
    const sx = Math.hypot(target[0], target[1]) / oldX;
    const sy = Math.hypot(target[2], target[3]) / oldY;
    // Keep the element's orientation; nonuniform group resizing must not shear text.
    const world: Matrix = [old[0], old[1], old[2], old[3], target[4], target[5]];
    const parent = n.parentId ? nextWorlds.get(n.parentId)! : identity;
    const updated = withMatrix({...n, width:n.width*sx, height:n.height*sy}, multiply(inverse(parent), world));
    if (n.type === "text") {
      const text = n.data.text as {size:string; fontSize?:number; preset?:string};
      const stroke = n.data.stroke as {width?:number} | undefined;
      const border = 2*(stroke?.width ?? 0), scale = n.data.contentScale ?? {x:1,y:1};
      const fitted = measureText(n.id, updated.width/scale.x-border, updated.height/scale.y-border, text.fontSize);
      if (fitted && Math.abs(fitted.fontSize-(text.fontSize ?? fitted.preferredFontSize)) > 0.05) {
        updated.data = {...updated.data, text:{...text, size:"custom", preset:text.size === "custom" ? text.preset : text.size, fontSize:fitted.fontSize}};
      }
    }
    nextWorlds.set(n.id, world); result.set(n.id, updated); return updated;
  };
  nodes.forEach(visit);
  return nodes.map(n => result.get(n.id)!);
}
