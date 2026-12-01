/** A visible layer-tree row, measured in viewport coordinates. */
export interface InsertionRow {
  id: string;
  parentId: string | null;
  isGroup?: boolean;
  expanded?: boolean;
  empty?: boolean;
  top: number;
  bottom: number;
  left: number;
}

export interface LayerPlacement {
  parentId: string | null;
  /** The next sibling in the visible (front-to-back) list; null means last. */
  beforeId: string | null;
}

export interface InsertionProjection {
  placement: LayerPlacement | null;
  line: { rowId: string; edge: "top" | "bottom"; depth: number } | null;
  hoverGroupId: string | null;
}

export const noInsertion: InsertionProjection = { placement: null, line: null, hoverGroupId: null };
export const GROUP_EXPAND_DELAY = 500;
export const LAYER_INDENT = 20;

/** Resolve order and membership together so the drawn line is the actual drop. */
export function projectLayerInsertion(
  rows: InsertionRow[], active: { id: string; isGroup?: boolean }, point: { x: number; y: number }
): InsertionProjection {
  if (!rows.length) return noInsertion;
  const index = rows.findIndex(row => point.y < row.bottom);
  const row = rows[index < 0 ? rows.length - 1 : index];
  const before = point.y < (row.top + row.bottom) / 2;
  const byId=new Map(rows.map(r=>[r.id,r]));
  const depth=(r:InsertionRow):number=>r.parentId&&byId.has(r.parentId)?1+depth(byId.get(r.parentId)!):0;
  const descendant=(r:InsertionRow,id:string):boolean=>r.parentId===id||!!(r.parentId&&byId.has(r.parentId)&&descendant(byId.get(r.parentId)!,id));
  if(row.id===active.id||descendant(row,active.id))return noInsertion;
  const inside=point.x>=row.left+(depth(row)+1)*LAYER_INDENT+8;
  const insert=(parentId:string|null,beforeId:string|null,anchor:InsertionRow,edge:"top"|"bottom",level:number):InsertionProjection=>({placement:{parentId,beforeId},line:{rowId:anchor.id,edge,depth:level},hoverGroupId:null});
  if(row.isGroup&&inside){
    const fraction=(point.y-row.top)/(row.bottom-row.top);
    if(!row.expanded&&fraction>=0.25&&fraction<=0.75)return {placement:null,line:null,hoverGroupId:row.id};
    if(row.expanded&&fraction>=0.25)return insert(row.id,rows.find(r=>r.parentId===row.id&&!r.empty)?.id??null,row,"bottom",depth(row)+1);
  }
  let anchor=row;
  while(anchor.parentId&&byId.has(anchor.parentId)&&point.x<row.left+(depth(anchor))*LAYER_INDENT+8)anchor=byId.get(anchor.parentId)!;
  if(anchor.empty)return insert(anchor.parentId,null,anchor,"top",depth(anchor));
  const siblings=rows.filter(r=>r.parentId===anchor.parentId&&!r.empty),next=siblings[siblings.findIndex(r=>r.id===anchor.id)+1];
  const block=rows.filter(r=>r.id===anchor.id||descendant(r,anchor.id));
  return insert(anchor.parentId,before?anchor.id:next?.id??null,before?anchor:block[block.length-1],before?"top":"bottom",depth(anchor));
}
