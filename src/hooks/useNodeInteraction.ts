import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { selectNodes, undo, redo } from '@/state/Chart/chartSlice';
import { selectEnteredGroup, selectIsDragging, selectToolMode, setActiveKeyboardScope } from '@/state/Settings/settingsSlice';
import type { RootState } from '@/state/store';
import { isNodeLocked } from '@/utils/groupScope';
import { focusedEditorHistory } from '@/utils/editorHistory';
import { flushPendingEdits } from '@/storage/pendingEdits';

/** Canvas selection and inner-content interaction have separate lifetimes. */
export default function useNodeInteraction(id: string, selected: boolean, scope: 'drawing' | 'video', source = '') {
  const dispatch = useDispatch(), store = useStore<RootState>();
  const nodes = useSelector(selectNodes), enteredGroup = useSelector(selectEnteredGroup);
  const dragging = useSelector(selectIsDragging), mode = useSelector(selectToolMode);
  const node = nodes.find(node => node.id === id);
  const container = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<{source:string;group:string|null} | null>(null);
  const eligible = selected && !!node?.data.visible && !isNodeLocked(nodes, id) && (node?.parentId ?? null) === enteredGroup && mode === 'select' && !dragging;
  const interactive = !!session && eligible && session.source === source && session.group === enteredGroup;
  if (session && !interactive) setSession(null);
  const start = useCallback(() => { if (eligible) setSession({source, group:enteredGroup}); }, [eligible,source,enteredGroup]);
  const stop = useCallback((restoreFocus = false) => {
    flushPendingEdits();
    setSession(null);
    if (restoreFocus) requestAnimationFrame(() => document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(id)}"]`)?.focus({preventScroll:true}));
  }, [id]);
  useEffect(() => {
    if (!interactive) return;
    dispatch(setActiveKeyboardScope(scope));
    const outside = (event:PointerEvent) => { if(scope==='drawing'&&event.target instanceof Element&&event.target.closest('.drawing-image-menu'))return; if (event.target instanceof Node && !container.current?.contains(event.target)) stop(); };
    const escape = (event:KeyboardEvent) => {
      if(document.querySelector("[data-focused-asset-editor]"))return;
      if(scope==='drawing'&&event.target instanceof Element&&event.target.closest('.drawing-image-menu'))return;
      if(scope==='drawing'&&event.key==='Escape'&&event.target instanceof Element&&event.target.closest('[data-pixel-selection=true]'))return;
      if (scope === 'drawing' && (event.ctrlKey || event.metaKey) && !event.altKey && ['z','y'].includes(event.key.toLowerCase()) &&
        !(event.target instanceof Element && event.target.closest('input,textarea,select'))) {
        event.preventDefault(); event.stopImmediatePropagation();
        const history=focusedEditorHistory(event.target instanceof Element?event.target:null),redoKey=event.key.toLowerCase()==='y'||event.shiftKey;
        if(history){if(redoKey)history.redo();else history.undo();}
        else {flushPendingEdits();dispatch(redoKey?redo():undo());}return;
      }
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopImmediatePropagation(); stop(true);
    };
    document.addEventListener('pointerdown',outside,true);
    window.addEventListener('keydown',escape,true);
    return () => {
      flushPendingEdits();
      document.removeEventListener('pointerdown',outside,true);
      window.removeEventListener('keydown',escape,true);
      if (store.getState().settings.activeKeyboardScope === scope) dispatch(setActiveKeyboardScope(null));
    };
  }, [interactive,dispatch,scope,stop,store]);
  return {container,eligible,interactive,dragging,start,stop};
}
