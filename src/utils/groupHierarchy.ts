import type { ChartNode } from "@/types/chart/nodes";
import { identity, inverse, multiply, selectionRoots, withMatrix, worldMatrices } from "./affine.ts";

export const MAX_GROUP_DEPTH=10;
export function validHierarchy(nodes:ChartNode[]) {
  const byId=new Map(nodes.map(n=>[n.id,n]));
  if(byId.size!==nodes.length)return false;
  return nodes.every(n=>{
    const seen=new Set([n.id]);let p=n.parentId,depth=n.type==="group"?1:0;
    while(p){const parent=byId.get(p);if(!parent||parent.type!=="group"||seen.has(p))return false;seen.add(p);depth++;p=parent.parentId;}
    return depth<=MAX_GROUP_DEPTH;
  });
}
export function reparentNode(nodes:ChartNode[],id:string,parentId:string|null) {
  const worlds=worldMatrices(nodes);
  const result=nodes.map(n=>{
    if(n.id!==id)return n;
    const updated=withMatrix(n,multiply(inverse(parentId?worlds.get(parentId)??identity:identity),worlds.get(id)!));
    delete updated.parentId;delete updated.extent;delete updated.expandParent;
    if(parentId)updated.parentId=parentId;
    return updated;
  });
  return validHierarchy(result)?result:nodes;
}
export function canGroup(nodes:ChartNode[]) {
  const roots=selectionRoots(nodes);
  if(roots.length<2||roots.some(n=>!n.data.visible||n.data.locked))return false;
  const parent=roots[0].parentId;
  if(!roots.every(n=>n.parentId===parent))return false;
  const id="__prospective_group__";
  return validHierarchy([...nodes.map(n=>roots.some(r=>r.id===n.id)?{...n,parentId:id}:n),{...roots[0],id,type:"group",parentId:parent}]);
}
export function selectionTarget(nodes:ChartNode[],id:string,scope:string|null) {
  const byId=new Map(nodes.map(n=>[n.id,n]));let n=byId.get(id);
  while(n?.parentId&&n.parentId!==scope)n=byId.get(n.parentId);
  return n?.id??id;
}
export function treeOrder(nodes:ChartNode[]):ChartNode[] {
  const result:ChartNode[]=[];
  const visit=(parentId:string|undefined)=>nodes.filter(n=>n.parentId===parentId).forEach(n=>{result.push(n);visit(n.id);});
  visit(undefined);return result;
}
