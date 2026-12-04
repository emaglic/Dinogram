import { useCallback, useEffect, useRef, useState } from 'react';
import type { CanvasNodeProps } from '@/types/chart/nodes/props';
import type factory from '@/base/nodes/web';
import type { RootState } from '@/state/store';
import { Box, Typography } from '@mui/material';
import TouchApp from '@mui/icons-material/TouchApp';
import BaseNode from '../BaseNode';
import EmbeddedEditorFrame from '../EmbeddedEditorFrame';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { selectIsDragging, selectEnteredGroup, selectToolMode, setActiveKeyboardScope } from '@/state/Settings/settingsSlice';
import { selectNodes } from '@/state/Chart/chartSlice';
import { isNodeLocked } from '@/utils/groupScope';
import { useTheme } from '@mui/material/styles';
import Styles from './index.style';
import shapeMap from '@/map/shape-map';

const WebNode = ({ id, selected = false, type, data }: CanvasNodeProps<ReturnType<typeof factory>['data']>) => {
  const theme = useTheme(), styles = Styles();
  const dispatch = useDispatch(), store = useStore<RootState>();
  const isDragging = useSelector(selectIsDragging), enteredGroup = useSelector(selectEnteredGroup), mode = useSelector(selectToolMode);
  const nodes = useSelector(selectNodes), node = nodes.find(node => node.id === id);
  const iframe = useRef<HTMLIFrameElement>(null), container = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<{url:string;scope:string|null} | null>(null);
  const eligible = selected && data.visible && !!data.url && !isNodeLocked(nodes, id) && !!node && (node.parentId ?? null) === enteredGroup && mode === 'select' && !isDragging;
  const interactive = !!session && eligible && session.url === data.url && session.scope === enteredGroup;
  if (session && !interactive) setSession(null);
  const startInteraction = useCallback(() => {
    if (eligible) setSession({url:data.url,scope:enteredGroup});
  }, [eligible, data.url, enteredGroup]);
  const stopInteraction = useCallback((restoreFocus = false) => {
    if (document.activeElement === iframe.current) iframe.current?.blur();
    setSession(null);
    if (restoreFocus) requestAnimationFrame(() => document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(id)}"]`)?.focus({preventScroll:true}));
  }, [id]);

  useEffect(() => {
    if (!interactive) return;
    dispatch(setActiveKeyboardScope('web'));
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) stopInteraction();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopImmediatePropagation(); stopInteraction(true);
    };
    // Same-origin pages can forward Escape. External pages retain the visible exit button.
    let detach = () => {};
    const attach = () => {
      detach();
      try {
        const doc = iframe.current?.contentDocument;
        doc?.addEventListener('keydown', escape, true);
        detach = () => doc?.removeEventListener('keydown', escape, true);
      } catch { /* Cross-origin iframe access is intentionally restricted by the browser. */ }
    };
    const element = iframe.current;
    attach(); element?.addEventListener('load', attach);
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', escape, true);
    return () => {
      detach(); element?.removeEventListener('load', attach);
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', escape, true);
      if (document.activeElement === element) element?.blur();
      if (store.getState().settings.activeKeyboardScope === 'web') dispatch(setActiveKeyboardScope(null));
    };
  }, [interactive, stopInteraction, dispatch, store]);

  const Icon = shapeMap.web.icon;
  return <BaseNode id={id} data={data} type={type} label={data.label} selected={selected} minWidth={200} minHeight={200}>
    <Box ref={container} sx={{width:'100%',height:'100%',minHeight:0}}>
      <EmbeddedEditorFrame editorId={id} editTooltip="Interact with website" stopTooltip="Stop interacting with website"
        inactiveTooltip="Double-click to interact with website" startIcon={<TouchApp fontSize="small" />}
        isDragging={isDragging} isEditing={interactive} keyboardScope="web" selected={selected && eligible}
        onStartEditing={startInteraction} onStopEditing={() => stopInteraction(true)} sx={{cursor:interactive?'default':'grab'}}>
        <Box sx={{...styles.noSource,backgroundColor:!data.url ? theme.palette.getContrastText(theme.palette.background.default) : theme.palette.background.default,color:theme.palette.getContrastText(theme.palette.text.primary)}}>
          {data.url ? <iframe ref={iframe} title={data.label || 'Embedded website'} className="nodrag nopan nowheel"
            tabIndex={interactive ? 0 : -1} style={{width:'100%',height:'100%',border:'none',pointerEvents:interactive?'auto':'none'}} src={data.url} />
            : <Box sx={styles.noSourceInner}><Icon sx={{width:'35%',height:'35%'}} /><Typography variant="h6">Enter a URL</Typography></Box>}
        </Box>
      </EmbeddedEditorFrame>
    </Box>
  </BaseNode>;
};
export default WebNode;
