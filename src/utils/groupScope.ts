import type { ChartNode } from "@/types/chart/nodes";
export function scopePath(nodes: ChartNode[], scope: string | null): ChartNode[] {
  const byId=new Map(nodes.map(n=>[n.id,n])), path:ChartNode[]=[],seen=new Set<string>();
  let current=scope ? byId.get(scope) : undefined;
  while(current && !seen.has(current.id)){seen.add(current.id);path.unshift(current);current=current.parentId?byId.get(current.parentId):undefined;}
  return path;
}
export function scopeIds(nodes:ChartNode[],scope:string|null):Set<string>{
  const ids=new Set<string>();if(!scope){nodes.forEach(n=>ids.add(n.id));return ids;}
  ids.add(scope);let changed=true;while(changed){changed=false;for(const n of nodes)if(n.parentId&&ids.has(n.parentId)&&!ids.has(n.id)){ids.add(n.id);changed=true;}}
  return ids;
}
export interface Tap {id:string;scope:string|null;time:number;x:number;y:number}
export function doubleTap(previous:Tap|null,current:Tap){return !!previous&&previous.id===current.id&&previous.scope===current.scope&&current.time-previous.time<350&&Math.hypot(previous.x-current.x,previous.y-current.y)<20;}

/** Only immediate children of the entered scope are interactive as objects. */
export function interactiveIds(nodes:ChartNode[],scope:string|null){
  return new Set(nodes.filter(n=>n.id!==scope&&(n.parentId??null)===scope&&!isNodeLocked(nodes,n.id)).map(n=>n.id));
}

/** A group's lock also makes every descendant inert, including imported trees. */
export function isNodeLocked(nodes: ChartNode[], id: string): boolean {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const seen = new Set<string>();
  let node = byId.get(id);
  while (node && !seen.has(node.id)) {
    if (node.data?.locked) return true;
    seen.add(node.id);
    node = node.parentId ? byId.get(node.parentId) : undefined;
  }
  return false;
}
