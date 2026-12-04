import ArrowBack from "@mui/icons-material/ArrowBack";
import { scopeIds, scopePath, interactiveIds, isNodeLocked, doubleTap, type Tap } from "@/utils/groupScope";
import SelectionTransformControls from "./SelectionTransformControls";
import { projectCanvasNodes, worldMatrices, inverse } from "@/utils/affine";
import { selectionTarget } from "@/utils/groupHierarchy";
import type { ChartNode } from "@/types/chart/nodes";
import { MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import type { RootState } from "@/state/store";
import { flushPendingEdits } from "@/storage/pendingEdits";
import { ReactFlow, Controls, Background, SelectionMode, type NodeChange } from "@xyflow/react";
import {
  onNodesChange,
  onEdgesChange,
  onConnect,
  selectNodes,
  selectNodeIds,
  selectEdges,
  beginNodeGesture,
  commitNodeGesture,
} from "@/state/Chart/chartSlice";

import "@xyflow/react/dist/style.css";
import { nodeTypes } from "@/components/Nodes/nodeTypes";
import { edgeTypes } from "@/components/Edges";
import {
  selectActiveKeyboardScope,
  selectToolMode,
  selectEnteredGroup,
  setEnteredGroup,
  selectDragLockAxis,
  setActiveKeyboardScope,
  setDragging,
  setDragLockAxis,
} from "@/state/Settings/settingsSlice";
import { selectProject } from "@/state/Project/projectSlice";
import { Box, Breadcrumbs, Button, IconButton, Tooltip, Typography, useMediaQuery } from "@mui/material";
import useContextMenu from "@/hooks/useContextMenu";
import ContextMenu from "@/components/Controls/ContextMenu";

import CanvasFileInput from "@/components/ProjectFiles/CanvasFileInput";
import "./selection.css";

function Chart() {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const nodes = useSelector(selectNodes);
  const projectedNodes = useMemo(() => projectCanvasNodes(nodes), [nodes]);
  const enteredGroup=useSelector(selectEnteredGroup);
  const inside=useMemo(()=>scopeIds(nodes,enteredGroup),[nodes,enteredGroup]);
  const interactive=useMemo(()=>interactiveIds(nodes,enteredGroup),[nodes,enteredGroup]);
  const path=useMemo(()=>scopePath(nodes,enteredGroup),[nodes,enteredGroup]);
  const canvasNodes=useMemo(()=>projectedNodes.map(node=>{
    const outside=!!enteredGroup&&!inside.has(node.id),frame=node.id===enteredGroup&&!isNodeLocked(nodes,node.id),active=interactive.has(node.id);
    return {...node,selectable:active,draggable:active,connectable:active,focusable:active,selected:active&&node.selected,domAttributes:{...node.domAttributes,inert:!active&&!frame},
      style:{...node.style,opacity:outside?0.3:1,...(!active&&!frame?{pointerEvents:"none" as const}:{})}};
  }),[projectedNodes,enteredGroup,inside,interactive,nodes]);
  useEffect(()=>{
    const selected=nodes.filter(n=>n.selected),allowed=selected.filter(n=>interactive.has(n.id));
    if(allowed.length!==selected.length)dispatch(selectNodeIds(allowed.map(n=>n.id)));
  },[nodes,interactive,dispatch]);
  const lastTap=useRef<Tap|null>(null),touchStart=useRef<{x:number;y:number}|null>(null),ignoreDoubleUntil=useRef(0);
  const navigateScope=(id:string|null)=>{flushPendingEdits();if(document.activeElement instanceof HTMLElement)document.activeElement.blur();dispatch(setActiveKeyboardScope(null));dispatch(setEnteredGroup(id));dispatch(selectNodeIds([]));};
  const enterGroup=(id:string,raw:string)=>{
    navigateScope(id);
    const child=raw!==id?selectionTarget(nodes,raw,id):nodes.find(n=>n.parentId===id)?.id;
    dispatch(selectNodeIds(child?[child]:[]));
  };
  useEffect(()=>{if(enteredGroup&&(!nodes.some(n=>n.id===enteredGroup&&n.type==="group")||isNodeLocked(nodes,enteredGroup)))dispatch(setEnteredGroup(null));},[enteredGroup,nodes,dispatch]);
  // Fit existing diagrams on open, without queuing a zoom jump for an empty
  // diagram's first insertion after the user has already panned or zoomed.
  const [fitInitialView] = useState(() => nodes.length > 0);
  const edges = useSelector(selectEdges);
  const nodeGestureStartNodesRef = useRef<typeof nodes | null>(null);
  const selectionGuard = useRef(false);
  const beginCanvasGesture = useCallback(() => {
    selectionGuard.current = true;
    document.body.classList.add("dinogram-canvas-gesture");
    window.getSelection()?.removeAllRanges();
  }, []);
  const endCanvasGesture = useCallback(() => {
    if (!selectionGuard.current) return;
    window.getSelection()?.removeAllRanges();
    selectionGuard.current = false;
    document.body.classList.remove("dinogram-canvas-gesture");
  }, []);
  useEffect(() => {
    const preventSelection = (event: Event) => { if (selectionGuard.current && event.cancelable) event.preventDefault(); };
    const finish = (event: Event) => { preventSelection(event); endCanvasGesture(); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") endCanvasGesture(); };
    window.addEventListener("selectstart", preventSelection, true);
    window.addEventListener("pointerup", finish, true);
    window.addEventListener("pointercancel", finish, true);
    window.addEventListener("mouseup", finish, true);
    window.addEventListener("blur", endCanvasGesture);
    window.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("selectstart", preventSelection, true);
      window.removeEventListener("pointerup", finish, true);
      window.removeEventListener("pointercancel", finish, true);
      window.removeEventListener("mouseup", finish, true);
      window.removeEventListener("blur", endCanvasGesture);
      window.removeEventListener("keydown", escape, true);
      endCanvasGesture();
    };
  }, [endCanvasGesture]);

  // For light / dark mode
  const mode = useSelector(selectProject).mode;
  const compactScope = useMediaQuery("(max-width:600px)");
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)");
  const colorMode = mode ? mode : prefersDarkMode.toString() ? "dark" : "light";
  const dragLockAxis = useSelector(selectDragLockAxis);
  const activeKeyboardScope = useSelector(selectActiveKeyboardScope);
  const toolMode = useSelector(selectToolMode);

  const [
    handleContextMenuOpen,
    handleContextMenuClose,
    contextMenuPosition,
    contextMenuPayload,
  ] = useContextMenu();

  const clearActiveEditorScope = () => {
    dispatch(setActiveKeyboardScope(null));

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const onNodeDragStart = (event: globalThis.MouseEvent | TouchEvent) => {
    beginCanvasGesture();
    clearActiveEditorScope();
    flushPendingEdits();
    nodeGestureStartNodesRef.current = selectNodes(store.getState()).map((node) => ({
      ...node,
      position: { ...node.position },
    }));
    dispatch(beginNodeGesture());

    if (event.shiftKey) {
      // Lock axis based on initial drag movement
      dispatch(setDragLockAxis(null)); // Reset previous lock
    }
  };

  const onNodeDrag = (evt: globalThis.MouseEvent | TouchEvent, node: ChartNode) => {
    if (!evt.shiftKey) {
      dispatch(setDragLockAxis(null));
      return;
    }

    const originalNode = nodes.find((n) => n.id === node.id);
    if (!originalNode) return;

    // Determine initial drag direction
    if (dragLockAxis === null) {
      if (
        Math.abs(node.position.x - originalNode.position.x) >
        Math.abs(node.position.y - originalNode.position.y)
      ) {
        dispatch(setDragLockAxis("x"));
      } else {
        dispatch(setDragLockAxis("y"));
      }
    }
  };

  const onNodeDragStop = () => {
    endCanvasGesture();
    dispatch(setDragLockAxis(null));

    if (nodeGestureStartNodesRef.current) {
      dispatch(commitNodeGesture(nodeGestureStartNodesRef.current));
      nodeGestureStartNodesRef.current = null;
    }
  };

  return (
    <>
      <CanvasFileInput><Box sx={{ height: "100%", position:"relative" }}
        onMouseDownCapture={event=>{
          if(event.button!==0||!(event.target instanceof Element))return;
          const raw=event.target.closest(".react-flow__node")?.getAttribute("data-id");
          if(!raw)return;
          if(raw===enteredGroup){event.preventDefault();event.stopPropagation();dispatch(selectNodeIds([]));return;}

        }}
        onDoubleClickCapture={event=>{
          if(Date.now()<ignoreDoubleUntil.current){event.preventDefault();event.stopPropagation();return;}
          if(!(event.target instanceof Element))return;
          const raw=event.target.closest(".react-flow__node")?.getAttribute("data-id");if(!raw||raw===enteredGroup)return;
          const target=selectionTarget(nodes,raw,enteredGroup),group=nodes.find(n=>n.id===target&&n.type==="group");
          if(!group||isNodeLocked(nodes,group.id))return;
          event.preventDefault();event.stopPropagation();enterGroup(group.id,raw);
        }}
        onPointerCancelCapture={()=>{touchStart.current=null;lastTap.current=null;}}
        onPointerUpCapture={event=>{
          if(event.pointerType!=="touch"||!(event.target instanceof Element)||event.target.closest('[data-editing="true"]'))return;
          const start=touchStart.current;touchStart.current=null;
          if(!start||Math.hypot(event.clientX-start.x,event.clientY-start.y)>8){lastTap.current=null;return;}
          const raw=event.target.closest(".react-flow__node")?.getAttribute("data-id");if(!raw||raw===enteredGroup||!inside.has(raw))return;
          const target=selectionTarget(nodes,raw,enteredGroup),tap={id:target,scope:enteredGroup,time:Date.now(),x:event.clientX,y:event.clientY};
          if(isNodeLocked(nodes,target))return; if(!doubleTap(lastTap.current,tap)){lastTap.current=tap;dispatch(selectNodeIds([target]));return;}
          lastTap.current=null;ignoreDoubleUntil.current=Date.now()+500;
          const node=nodes.find(n=>n.id===target);
          if(node?.type==="group"){event.preventDefault();event.stopPropagation();enterGroup(target,raw);}
          else if(node && ["richText","code","web","video","drawing"].includes(node.type)&&!node.data.locked){event.preventDefault();event.stopPropagation();document.querySelector(`[data-editor-node="${CSS.escape(target)}"]`)?.dispatchEvent(new CustomEvent("dinogram-edit"));}
        }}
        onPointerDownCapture={event => {
          if(event.pointerType==="touch")touchStart.current={x:event.clientX,y:event.clientY};
          if(event.button===0&&event.target instanceof Element){
            const raw=event.target.closest(".react-flow__node")?.getAttribute("data-id");
            if(raw&&selectionTarget(nodes,raw,enteredGroup)!==raw)event.preventDefault();
          }
          if (event.button !== 0 || !event.shiftKey || !(event.target instanceof Element)) return;
          if (event.target.closest('input,textarea,select,[contenteditable="true"],.monaco-editor,.editor-drag-handle')) return;
          beginCanvasGesture();
        }}
        onContextMenu={(evt: MouseEvent<HTMLElement>): void => {
          evt.preventDefault();
          const id = evt.target instanceof Element ? evt.target.closest(".react-flow__node")?.getAttribute("data-id") : null;
          const candidate=id?selectionTarget(nodes,id,enteredGroup):null; const target=candidate&&!isNodeLocked(nodes,candidate)?candidate:null;
          if(target&&!nodes.find(n=>n.id===target)?.selected)dispatch(selectNodeIds([target]));
          handleContextMenuOpen(evt, nodes.find(node => node.id === target));
        }}
      >
        {enteredGroup && <Box component="nav" aria-label="Group location" sx={{position:"absolute",top:8,left:48,maxWidth:"calc(100% - 96px)",zIndex:11000,display:"flex",alignItems:"center",gap:0.5,px:0.5,bgcolor:"background.paper",border:"1px solid",borderColor:"divider",borderRadius:1,boxShadow:1}}
          onPointerDown={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();navigateScope(path[path.length-1]?.parentId??null);}}}>
          <Tooltip title="Leave one group level"><IconButton size="small" aria-label="Exit group" onClick={()=>navigateScope(path[path.length-1]?.parentId??null)}><ArrowBack fontSize="small" /></IconButton></Tooltip>
          <Breadcrumbs maxItems={compactScope?2:4} itemsBeforeCollapse={1} itemsAfterCollapse={compactScope?1:2} aria-label="Group path" sx={{minWidth:0,overflowX:"auto",scrollbarWidth:"thin","& ol":{flexWrap:"nowrap",width:"max-content"},"& .MuiBreadcrumbs-li":{minWidth:0}}}>
            <Button size="small" onClick={()=>navigateScope(null)}>Canvas</Button>
            {path.map((group,index)=>index===path.length-1?<Typography key={group.id} aria-current="location" title={group.data.label} sx={{fontSize:13,maxWidth:compactScope?90:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",px:0.5}}>{group.data.label}</Typography>:<Button key={group.id} size="small" title={group.data.label} onClick={()=>navigateScope(group.id)} sx={{maxWidth:compactScope?90:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",display:"block"}}>{group.data.label}</Button>)}
          </Breadcrumbs>
        </Box>}
        <ReactFlow
          nodes={canvasNodes}
          edges={enteredGroup?edges.map(edge=>({...edge,selectable:inside.has(edge.source)&&inside.has(edge.target),style:{opacity:inside.has(edge.source)&&inside.has(edge.target)?1:0.25,pointerEvents:inside.has(edge.source)&&inside.has(edge.target)?"auto":"none"}})):edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          colorMode={colorMode}
          deleteKeyCode={null}
          selectionOnDrag={true}
          onSelectionStart={() => { clearActiveEditorScope(); beginCanvasGesture(); }}
          onSelectionEnd={endCanvasGesture}
          nodesDraggable={toolMode === "select"}
          selectionMode={SelectionMode.Partial}
          // Monaco's native edit context is a div, which canvas input detection misses.
          panActivationKeyCode={activeKeyboardScope ? null : "Space"}
          onPaneClick={() => {clearActiveEditorScope();if(enteredGroup)navigateScope(nodes.find(n=>n.id===enteredGroup)?.parentId??null);}}
          onNodesChange={(changes) => {
            const worlds=worldMatrices(nodes);
            const mapped=changes.flatMap<NodeChange<ChartNode>>(change=>{
              if(change.type==="dimensions")return [];
              if(change.type==="select")return [{...change,id:selectionTarget(nodes,change.id,enteredGroup)}];
              if(change.type==="position"&&change.position){
                const n=nodes.find(n=>n.id===change.id),projected=canvasNodes.find(n=>n.id===change.id);
                if(!n||!projected)return [];
                // A selected ancestor already moves its subtree.
                let parent=n.parentId;while(parent){const p=nodes.find(n=>n.id===parent);if(p?.selected)return [];parent=p?.parentId;}
                const dx=change.position.x-projected.position.x,dy=change.position.y-projected.position.y;
                const m=n.parentId?inverse(worlds.get(n.parentId)!):[1,0,0,1,0,0];
                return [{...change,position:{x:n.position.x+m[0]*dx+m[2]*dy,y:n.position.y+m[1]*dx+m[3]*dy}}];
              }
              return [change];
            });
            const selection=new Map<string,boolean>();
            for(const change of mapped)if(change.type==="select")selection.set(change.id,(selection.get(change.id)??false)||change.selected);
            if(mapped.length)dispatch(onNodesChange([[...mapped.filter(c=>c.type!=="select"),...Array.from(selection,([id,selected])=>({type:"select" as const,id,selected}))],dragLockAxis]));
          }}
          onEdgesChange={(evt) => dispatch(onEdgesChange(evt))}
          onNodeDragStart={(evt) => {
            onNodeDragStart(evt);
            dispatch(setDragging(true));
          }}
          onNodeDrag={(evt, node) => {
            onNodeDrag(evt, node);
          }}
          onNodeDragStop={() => {
            onNodeDragStop();
            dispatch(setDragging(false));
          }}
          onConnect={(evt) => dispatch(onConnect(evt))}
          fitView={fitInitialView}
        >
          <SelectionTransformControls />
          <Controls />
          <Background />
        </ReactFlow>
      </Box></CanvasFileInput>
      <ContextMenu
        position={contextMenuPosition}
        handleClose={handleContextMenuClose}
        payload={contextMenuPayload}
      />
    </>
  );
}

export default Chart;
