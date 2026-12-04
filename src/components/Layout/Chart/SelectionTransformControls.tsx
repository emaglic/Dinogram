import { rotationCursor } from "@/utils/rotation";
import { useEffect, useRef } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { ViewportPortal, useReactFlow, useViewport } from "@xyflow/react";
import { beginNodeGesture, cancelSelectionTransform, commitNodeGesture, previewSelectionTransform, selectNodes, selectSelectedEdges } from "@/state/Chart/chartSlice";
import { selectActiveKeyboardScope, selectProportionalResize, selectToolMode, setActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import type { RootState } from "@/state/store";
import type { ChartNode } from "@/types/chart/nodes";
import { bounds, identity, inverse, multiply, point, rotate, selectionRoots, transformSelection, translate, worldMatrices, type Matrix } from "@/utils/affine";
import { flushPendingEdits } from "@/storage/pendingEdits";

export default function SelectionTransformControls(){
  const dispatch=useDispatch(),store=useStore<RootState>(),flow=useReactFlow(),{zoom}=useViewport();
  const nodes=useSelector(selectNodes),edges=useSelector(selectSelectedEdges),mode=useSelector(selectToolMode);
  const proportional=useSelector(selectProportionalResize),scope=useSelector(selectActiveKeyboardScope);
  const suppressClick=useRef(false);
  const gesture=useRef<{before:ChartNode[];frame:Matrix;w:number;h:number;corner:number;start:{x:number;y:number};shift:boolean;rotate:boolean;angle:number;center:{x:number;y:number}}|null>(null);
  const roots=selectionRoots(nodes),worlds=worldMatrices(nodes);
  let frame:Matrix=identity,w=0,h=0;
  if(roots.length===1){frame=worlds.get(roots[0].id)!;w=roots[0].width;h=roots[0].height;}
  else if(roots.length){
    const boxes=roots.map(n=>bounds(worlds.get(n.id)!,n.width,n.height));
    const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));
    frame=translate(x,y);w=Math.max(...boxes.map(b=>b.x+b.width))-x;h=Math.max(...boxes.map(b=>b.y+b.height))-y;
  }
  useEffect(()=>{
    const move=(e:globalThis.PointerEvent)=>{
          const g=gesture.current;if(!g)return;
          e.preventDefault();e.stopPropagation();
          const current=flow.screenToFlowPosition({x:e.clientX,y:e.clientY});let transform:Matrix;
          if(g.rotate){let angle=Math.atan2(current.y-g.center.y,current.x-g.center.x)-g.angle;if(e.shiftKey)angle=Math.round(angle/(Math.PI/12))*Math.PI/12;
            transform=multiply(translate(g.center.x,g.center.y),multiply(rotate(angle),translate(-g.center.x,-g.center.y)));
          }else{
            const inv=inverse(g.frame),a=point(inv,g.start.x,g.start.y),b=point(inv,current.x,current.y);
            const right=g.corner===1||g.corner===2,bottom=g.corner>=2;
            let sx=Math.max(0.02,1+(b.x-a.x)*(right?1:-1)/g.w),sy=Math.max(0.02,1+(b.y-a.y)*(bottom?1:-1)/g.h);
            if(mode === "scale" || proportional!==e.shiftKey){const scale=Math.abs(sx-1)>Math.abs(sy-1)?sx:sy;sx=sy=scale;}
            const ax=right?0:g.w,ay=bottom?0:g.h;
            transform=multiply(g.frame,multiply([sx,0,0,sy,ax*(1-sx),ay*(1-sy)],inv));
          }
          dispatch(previewSelectionTransform(transformSelection(g.before,transform,!g.rotate,mode === "scale")));
    };
    const finish=(e:globalThis.PointerEvent)=>{
      const g=gesture.current;if(!g)return;
      move(e);gesture.current=null;suppressClick.current=true;
      e.preventDefault();e.stopPropagation();
      dispatch(commitNodeGesture(g.before));dispatch(setActiveKeyboardScope(null));
    };
    const click=(e:globalThis.MouseEvent)=>{if(suppressClick.current){suppressClick.current=false;e.preventDefault();e.stopImmediatePropagation();}};
    const pointerCancel=()=>{if(gesture.current){dispatch(cancelSelectionTransform(gesture.current.before));gesture.current=null;dispatch(setActiveKeyboardScope(null));}};
    window.addEventListener("pointermove",move,true);window.addEventListener("pointerup",finish,true);window.addEventListener("pointercancel",pointerCancel,true);window.addEventListener("click",click,true);
    const cancel=(e:KeyboardEvent)=>{if(e.key==="Escape"&&gesture.current){e.preventDefault();e.stopImmediatePropagation();dispatch(cancelSelectionTransform(gesture.current.before));gesture.current=null;dispatch(setActiveKeyboardScope(null));}};
    const blur=()=>{if(gesture.current){dispatch(cancelSelectionTransform(gesture.current.before));gesture.current=null;dispatch(setActiveKeyboardScope(null));}};
    window.addEventListener("keydown",cancel,true);window.addEventListener("blur",blur);
    return()=>{window.removeEventListener("pointermove",move,true);window.removeEventListener("pointerup",finish,true);window.removeEventListener("pointercancel",pointerCancel,true);window.removeEventListener("click",click,true);window.removeEventListener("keydown",cancel,true);window.removeEventListener("blur",blur);blur();};
  },[dispatch,flow,proportional,mode]);
  if(!roots.length||edges.length||roots.some(n=>n.data.locked||!n.data.visible)||(scope&&scope!=="transform"))return null;
  const corners=[[0,0],[w,0],[w,h],[0,h]];
  const center=point(frame,w/2,h/2);
  return <ViewportPortal><div className="nodrag nopan" data-selection-transform
    onMouseDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}
    style={{position:"absolute",left:0,top:0,zIndex:10000,pointerEvents:"none"}}>
    <svg style={{position:"absolute",overflow:"visible",pointerEvents:"none"}}><polygon points={corners.map(([x,y])=>{const p=point(frame,x,y);return `${p.x},${p.y}`;}).join(" ")} fill="none" stroke="#7cb342" strokeWidth={1/zoom}/></svg>
    {corners.map(([x,y],corner)=>{
      const p=point(frame,x,y);
      return <button key={corner} type="button" aria-label={`${mode==="rotate"?"Rotate":"Resize"} selection ${["top left","top right","bottom right","bottom left"][corner]}`}
        title={mode==="rotate"?"Drag to rotate · Shift snaps to 15°":"Drag to resize · Shift switches proportions"}
        style={{position:"absolute",left:p.x,top:p.y,width:12/zoom,height:12/zoom,padding:0,border:`${1/zoom}px solid #7cb342`,background:"#fff",borderRadius:mode==="rotate"?"50%":0,transform:"translate(-50%,-50%)",cursor:mode==="rotate"?rotationCursor:corner%2?"nesw-resize":"nwse-resize",pointerEvents:"auto",touchAction:"none"}}
        onPointerDown={e=>{
          if(e.button!==0)return;e.preventDefault();e.stopPropagation();flushPendingEdits();
          if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
          const start=flow.screenToFlowPosition({x:e.clientX,y:e.clientY});
          gesture.current={before:selectNodes(store.getState()),frame,w,h,corner,start,shift:e.shiftKey,rotate:mode==="rotate",angle:Math.atan2(start.y-center.y,start.x-center.x),center};
          dispatch(setActiveKeyboardScope("transform"));dispatch(beginNodeGesture());
        }}
        onKeyDown={e=>{
          if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
          e.preventDefault();e.stopPropagation();flushPendingEdits();
          const before=selectNodes(store.getState());let transform:Matrix;
          if(mode==="rotate"){
            const angle=(e.key==="ArrowLeft"||e.key==="ArrowUp"?-1:1)*(e.shiftKey?15:1)*Math.PI/180;
            transform=multiply(translate(center.x,center.y),multiply(rotate(angle),translate(-center.x,-center.y)));
          }else{
            let sx=1+(e.key==="ArrowLeft"?-1:e.key==="ArrowRight"?1:0)/w,sy=1+(e.key==="ArrowUp"?-1:e.key==="ArrowDown"?1:0)/h;
            if(mode === "scale" || proportional!==e.shiftKey){const scale=sx!==1?sx:sy;sx=sy=scale;}
            transform=multiply(frame,multiply([Math.max(0.02,sx),0,0,Math.max(0.02,sy),0,0],inverse(frame)));
          }
          dispatch(beginNodeGesture());dispatch(previewSelectionTransform(transformSelection(before,transform,mode!=="rotate",mode === "scale")));dispatch(commitNodeGesture(before));
        }}
      />;
    })}
  </div></ViewportPortal>;
}
