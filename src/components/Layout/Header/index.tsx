import { useRef, useState, type KeyboardEvent } from "react";
import { AppBar, Box, Menu, MenuItem, Divider, Typography, useMediaQuery, Dialog, DialogTitle, DialogContent, Button } from "@mui/material";
import { useDispatch, useSelector, useStore } from "react-redux";
import { useReactFlow } from "@xyflow/react";
import type { RootState } from "@/state/store";
import { selectProject } from "@/state/Project/projectSlice";
import { createNode, deleteNodes, deleteEdges, duplicateNodes, undo, redo, selectNodes, selectSelectedNodes, selectSelectedEdges, selectCanGroupSelectedNodes, selectCanUngroupSelectedNodes, groupSelectedNodes, ungroupSelectedNodes } from "@/state/Chart/chartSlice";
import { setActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import useProjectFiles from "@/hooks/useProjectFiles";
import useViewportCenteredNode from "@/hooks/useViewportCenteredNode";
import nodeTypes from "@/base/nodes";
import shapeFactory from "@/base/nodes/shape";
import shapeMap from "@/map/shape-map";
import ShapeSVG from "@/components/Nodes/Shape/ShapeSVG";
import logo from "@/assets/logo.svg?react";
import { useTheme } from "@mui/material/styles";
import { focusedEditorHistory, type EditorHistory } from "@/utils/editorHistory";
import "./menu.css";
import useSidebarWorkspace from "@/hooks/useSidebarWorkspace";
import SidebarTabsMenu from "@/components/Layout/Sidebar/SidebarTabsMenu";
import type { SidebarSide } from "@/utils/sidebarLayout";

type Category = "File" | "Edit" | "Insert" | "View";
const categories: Category[] = ["File", "Edit", "Insert", "View"];
export default function Header({ leftExpanded, rightExpanded, toggleLeft, toggleRight }: { leftExpanded: boolean; rightExpanded: boolean; toggleLeft: () => void; toggleRight: () => void }) {
  const theme = useTheme(), files = useProjectFiles(), project = useSelector(selectProject), dispatch = useDispatch(), store = useStore<RootState>();
  const workspace = useSidebarWorkspace();
  const [tabMenu, setTabMenu] = useState<{side: SidebarSide; anchor: HTMLElement} | null>(null);
  const flow = useReactFlow(), center = useViewportCenteredNode();
  const compact = useMediaQuery('(max-width: 520px)');
  const [active, setActive] = useState<Category | null>(null), [anchor, setAnchor] = useState<HTMLElement | null>(null), [roving, setRoving] = useState(0), [shapes, setShapes] = useState(false);
  const [origin, setOrigin] = useState<{ element: HTMLElement | null; history?: EditorHistory; owner?: string }>({ element: null });
  const input = useRef<HTMLInputElement>(null), bar = useRef<HTMLDivElement>(null);
  const capture = () => {
    if (active) return;
    const element = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (element && bar.current?.contains(element)) return;
    setOrigin({ element, history: focusedEditorHistory(element), owner: element?.closest('.react-flow__node')?.getAttribute('data-id') ?? undefined });
  };
  const open = (category: Category, element: HTMLElement) => { capture(); setTabMenu(null); setAnchor(element); setActive(category); setRoving(categories.indexOf(category)); };
  const restore = () => { if (origin.history) origin.history.focus(); else origin.element?.focus(); };
  const close = (restoreFocus = true) => { setTabMenu(null); setActive(null); if (restoreFocus) restore(); else origin.history?.release(); };
  const canvas = (action: () => void) => { close(false); origin.element?.blur(); dispatch(setActiveKeyboardScope(null)); action(); };
  const switchMenu = (delta: number) => {
    setTabMenu(null);
    const next = (categories.indexOf(active ?? categories[roving]) + delta + categories.length) % categories.length;
    setRoving(next); setActive(categories[next]);
    if (!compact) { const button = bar.current?.querySelectorAll<HTMLButtonElement>('[data-app-category]')[next]; if (button) setAnchor(button); }
  };
  const state = store.getState();
  const history = origin.history;
  const selection = selectSelectedNodes(state), edges = selectSelectedEdges(state);
  const hasSelection = selection.length + edges.length > 0;
  const inputOrigin = !!origin.element?.closest('input,textarea,select,[contenteditable="true"],[data-dinogram-keyboard-scope]');
  const canUndo = history ? history.canUndo() : !inputOrigin && state.chart.history.length > 0;
  const canRedo = history ? history.canRedo() : !inputOrigin && state.chart.future.length > 0;
  const busy = !!files.busy;
  const item = (label: string, action: () => void, disabled = false, shortcut?: string, checked?: boolean) => <MenuItem key={label} disabled={disabled} role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={checked} onClick={action} onMouseEnter={() => setTabMenu(null)}>
    <span className="app-menu-check">{checked ? '\u2713' : ''}</span><span>{label}</span>{shortcut && <span className="app-menu-shortcut">{shortcut}</span>}
  </MenuItem>;
  const tabSubmenu = (side: SidebarSide) => <MenuItem key={`${side}-tabs`} aria-haspopup="menu" aria-expanded={tabMenu?.side === side}
    onClick={event => setTabMenu({side, anchor: event.currentTarget})}
    onMouseEnter={event => setTabMenu({side, anchor: event.currentTarget})}
    onKeyDown={event => {if(event.key === 'ArrowRight'){event.preventDefault();event.stopPropagation();setTabMenu({side,anchor:event.currentTarget});}}}>
    <span className="app-menu-check"/><span>{side === 'left' ? 'Left' : 'Right'} sidebar tabs</span><span className="app-menu-shortcut" aria-hidden="true">▸</span>
  </MenuItem>;
  const insert = (kind: keyof typeof nodeTypes) => canvas(() => dispatch(createNode(center(nodeTypes[kind].defaultData(selectNodes(store.getState()))))));
  const onMenuKey = (event: KeyboardEvent) => {
    const key=event.key.toLowerCase();
    if ((event.ctrlKey||event.metaKey)&&!event.altKey&&(key==='z'||key==='y')) {
      event.preventDefault();event.stopPropagation();const isRedo=key==='y'||event.shiftKey;
      if(isRedo?canRedo:canUndo){setActive(null);if(history){if(isRedo)history.redo();else history.undo()}else canvas(()=>dispatch(isRedo?redo():undo()))}
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); event.stopPropagation(); switchMenu(event.key === 'ArrowRight' ? 1 : -1); }
  };
  const status = !files.active ? '' : ({ saved: 'Saved in browser', saving: 'Saving...', pending: 'Unsaved changes', error: 'Save failed' })[files.saveStatus];
  return <AppBar position="relative" className="application-header" elevation={0} sx={{ bgcolor: 'background.paper', color: 'text.primary', borderBottom: 1, borderColor: 'divider', height: 36, flexShrink: 0, zIndex:active?1400:1100 }}>
    <Box className="application-header-row">
      <Box className="application-logo" title="Dinogram"><ShapeSVG component={logo} fill={{ color: theme.palette.text.primary }} width="22px" height="22px" /></Box>
      <div ref={bar} role={compact ? undefined : 'menubar'} aria-label="Application menus" className="application-menubar" onPointerDownCapture={capture} onFocusCapture={event => { if (!active && event.relatedTarget instanceof HTMLElement && !event.currentTarget.contains(event.relatedTarget)) { const element=event.relatedTarget; setOrigin({element,history:focusedEditorHistory(element),owner:element.closest('.react-flow__node')?.getAttribute('data-id')??undefined}); } }}>
        {compact ? <button className="application-menu-button" aria-label="Application menu" aria-haspopup="menu" aria-expanded={!!active} onMouseDown={event => event.preventDefault()} onClick={event => open('File', event.currentTarget)}>Menu <span aria-hidden="true">&#9662;</span></button> : categories.map((category, index) => <button key={category} data-app-category={category} role="menuitem" tabIndex={roving === index ? 0 : -1} className="application-menu-button" aria-haspopup="menu" aria-expanded={active === category} aria-controls={active === category ? 'application-menu' : undefined}
          onMouseDown={event => event.preventDefault()} onClick={event => active === category ? close() : open(category, event.currentTarget)}
          onMouseEnter={event => { if(active && active!==category) open(category,event.currentTarget); }}
          onKeyDown={event => {
            if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) { event.preventDefault(); const next=event.key==='Home'?0:event.key==='End'?3:(index+(event.key==='ArrowRight'?1:3))%4;setRoving(next);bar.current?.querySelectorAll<HTMLButtonElement>('[data-app-category]')[next]?.focus(); }
            else if (event.key==='ArrowDown' || event.key==='ArrowUp') { event.preventDefault();open(category,event.currentTarget); }
          }}>{category}</button>)}
      </div>
      <Typography component="div" className="application-project-name" title={project.name}>{project.name}</Typography>
      {status && <span role="status" className={`application-save-status ${files.saveStatus==='error'?'has-error':''}`} title={status}>{status}</span>}
    </Box>
    <Menu open={!!active} anchorEl={anchor} onClose={(_event, reason) => { if(reason==='escapeKeyDown'){close(false);anchor?.focus()}else close(); }} disableEnforceFocus disableRestoreFocus marginThreshold={8} transitionDuration={100}
      slotProps={{ paper: { ...{ 'data-rich-text-owner': origin.owner, 'data-rich-text-modal': 'true' }, className: 'application-menu-paper', onKeyDown:onMenuKey }, transition:{onEntered:element=>{element.querySelector<HTMLElement>('[role="menuitem"],[role="menuitemcheckbox"]')?.focus()}}, list: { id:'application-menu', 'aria-label':active??'Application', disabledItemsFocusable:true } }}>
      {compact && <div className="application-menu-tabs" role="group" aria-label="Menu categories">{categories.map(category=><button key={category} aria-pressed={active===category} onClick={()=>setActive(category)}>{category}</button>)}</div>}
      {active==='File' && [
        item('New project...',()=>{close(false);files.setPickerOpen(true)},busy), item('Open project...',()=>{close(false);files.setPickerOpen(true)},busy),
        <Divider key="files"/>,
        <MenuItem key="import" disabled={busy} onClick={()=>{setActive(null);input.current?.click()}}><span className="app-menu-check"/>Import project...</MenuItem>,
        item('Export project...',()=>{close(false);void files.run('Exporting project...',files.exportProject)},busy||!files.active||files.pickerOpen),
      ]}
      {active==='Edit' && [item('Undo',()=>{setActive(null);if(history)history.undo();else canvas(()=>dispatch(undo()))},!canUndo, 'Ctrl/Cmd+Z'),item('Redo',()=>{setActive(null);if(history)history.redo();else canvas(()=>dispatch(redo()))},!canRedo,'Ctrl/Cmd+Shift+Z'),<Divider key="edit"/>,
        item('Duplicate elements',()=>canvas(()=>dispatch(duplicateNodes(selection))),!hasSelection||!!history||busy),
        item('Remove from canvas',()=>canvas(()=>{dispatch(deleteNodes());dispatch(deleteEdges())}),!hasSelection||!!history||busy),
        <Divider key="groups"/>,item('Group elements',()=>canvas(()=>dispatch(groupSelectedNodes())),!selectCanGroupSelectedNodes(state)||!!history||busy,/Mac|iPhone|iPad/.test(navigator.platform)?"⌘G":"Ctrl+G"),item('Ungroup elements',()=>canvas(()=>dispatch(ungroupSelectedNodes())),!selectCanUngroupSelectedNodes(state)||!!history||busy,/Mac|iPhone|iPad/.test(navigator.platform)?"⇧⌘G":"Ctrl+Shift+G"),
      ]}
      {active==='Insert' && [item('Shapes...',()=>{close(false);setShapes(true)},!files.active||busy),...Object.entries(nodeTypes).map(([key,value])=>item(value.label,()=>insert(key as keyof typeof nodeTypes),!files.active||busy)),<Divider key="assets"/>,item('Assets...',()=>{close(false);files.setAssetsOpen(true)},!files.active||busy)]}
      {active==='View' && [item('Zoom in',()=>canvas(()=>{void flow.zoomIn()}),!files.active),item('Zoom out',()=>canvas(()=>{void flow.zoomOut()}),!files.active),item('Actual size (100%)',()=>canvas(()=>{void flow.zoomTo(1)}),!files.active),item('Fit diagram',()=>canvas(()=>{void flow.fitView({padding:0.2})}),!files.active||!selectNodes(state).length),<Divider key="panels"/>,item('Show left sidebar',()=>{close(false);toggleLeft()},false,undefined,leftExpanded),item('Show right sidebar',()=>{close(false);toggleRight()},false,undefined,rightExpanded),<Divider key="tabs"/>,tabSubmenu('left'),tabSubmenu('right'),item('Reset sidebar layout',()=>{close(false);workspace.reset()})]}
    </Menu>
    <SidebarTabsMenu side={tabMenu?.side ?? 'left'} anchor={active === 'View' ? tabMenu?.anchor ?? null : null}
      onClose={() => {const trigger=tabMenu?.anchor;setTabMenu(null);requestAnimationFrame(()=>trigger?.focus());}} />
    <input ref={input} type="file" hidden accept=".dinogram" aria-label="Import Dinogram project" onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void files.run('Importing project...',()=>files.importProject(file))}}/>
    <Dialog open={shapes} onClose={()=>setShapes(false)} aria-labelledby="app-shape-title"><DialogTitle id="app-shape-title">Choose a shape</DialogTitle><DialogContent><Box sx={{display:'flex',flexWrap:'wrap',gap:1}}>{Object.values(shapeMap).map(shape=><Button key={shape.key} aria-label={`Insert ${shape.label}`} onClick={()=>{setShapes(false);canvas(()=>dispatch(createNode(center(shapeFactory(selectNodes(store.getState()),shape)))))}}>{shape.label}</Button>)}</Box></DialogContent></Dialog>
  </AppBar>;
}
