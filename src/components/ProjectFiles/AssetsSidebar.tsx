import { useMemo, useRef, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { Box, Button, IconButton, InputAdornment, Menu, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
import Add from "@mui/icons-material/Add";
import ArrowDropDown from "@mui/icons-material/ArrowDropDown";
import FileUploadOutlined from "@mui/icons-material/FileUploadOutlined";
import OpenInFull from "@mui/icons-material/OpenInFull";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import Search from "@mui/icons-material/Search";
import { selectContentAssets, selectNodes } from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";
import { setActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import { selectProject } from "@/state/Project/projectSlice";
import useProjectFiles from "@/hooks/useProjectFiles";
import { ASSET_DRAG_TYPE, assetEntries, assetEntryKey, assetEntryType, canPlaceAsset, filterAssets, type AssetEntry, type AssetFilter } from "@/utils/assetBrowser";
import AssetThumbnail, { AssetTypeIcon } from "./AssetThumbnail";
import useAssetActions from "./useAssetActions";

export default function AssetsSidebar({side = "left"}: {side?: "left" | "right"}) {
  const files=useProjectFiles(), actions=useAssetActions(), dispatch=useDispatch(), store=useStore<RootState>();
  const project=useSelector(selectProject), content=useSelector(selectContentAssets), nodes=useSelector(selectNodes);
  const [query,setQuery]=useState(""), [filter,setFilter]=useState<AssetFilter>("all");
  const [newAnchor,setNewAnchor]=useState<HTMLElement|null>(null);
  const [menu,setMenu]=useState<{anchor:HTMLElement;entry:AssetEntry}|null>(null);
  const input=useRef<HTMLInputElement>(null), list=useRef<HTMLUListElement>(null);
  const entries=useMemo(() => assetEntries(content,files.assets),[content,files.assets]);
  const results=useMemo(() => filterAssets(entries,query,filter),[entries,query,filter]);
  const usage=useMemo(() => { const counts=new Map<string,number>(); for(const node of nodes)if(node.data.contentAssetId)counts.set(node.data.contentAssetId,(counts.get(node.data.contentAssetId)??0)+1);return counts; },[nodes]);
  const disabled=!files.active || !!files.busy;
  const resetScroll=() => { if(list.current)list.current.scrollTop=0; };
  const reveal=(key:string) => requestAnimationFrame(() => {
    list.current?.querySelector<HTMLElement>(`[data-sidebar-asset="${CSS.escape(key)}"]`)?.scrollIntoView({block:"nearest",inline:"nearest"});
  });
  const edit=(entry:AssetEntry) => { if(entry.source === "content")files.openAssetEditor(entry.asset.id,`sidebar-${side}`); };
  const place=(entry:AssetEntry) => { if(entry.source === "content")actions.placeContent(entry.asset.id);else actions.placeFile(entry.asset); };
  const canEdit=(entry:AssetEntry) => entry.source === "content" && (entry.asset.kind === "richText" || entry.asset.kind === "code" || entry.asset.kind === "drawing");
  const create=(kind:"richText"|"code"|"drawing") => { setNewAnchor(null);setQuery("");setFilter("all");resetScroll();const id=actions.newDocument(kind,`sidebar-${side}`);if(id)reveal(`content:${id}`); };
  return <Box data-assets-sidebar data-dinogram-keyboard-scope="assets"
    onFocusCapture={() => dispatch(setActiveKeyboardScope("form"))}
    onBlurCapture={event => {
      if(event.currentTarget.contains(event.relatedTarget as Node | null))return;
      if(store.getState().settings.activeKeyboardScope === "form")dispatch(setActiveKeyboardScope(null));
    }}
    sx={{height:"100%",minHeight:0,display:"flex",flexDirection:"column",overflow:"hidden"}}>
    <Box sx={{p:1.5,borderBottom:1,borderColor:"divider",flexShrink:0}}>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <Typography variant="subtitle1" sx={{fontWeight:600,flex:1}}>Assets</Typography>
        <Button size="small" variant="contained" disabled={disabled} endIcon={<ArrowDropDown />} aria-haspopup="menu" aria-expanded={!!newAnchor} onClick={event => setNewAnchor(event.currentTarget)}>New</Button>
        <Tooltip title="Import files"><IconButton size="small" aria-label="Import asset files into sidebar" disabled={disabled} onClick={() => input.current?.click()}><FileUploadOutlined fontSize="small" /></IconButton></Tooltip>
        <Tooltip title="Open full Assets"><IconButton size="small" aria-label="Open full Assets" disabled={disabled} onClick={() => files.setAssetsOpen(true)}><OpenInFull fontSize="small" /></IconButton></Tooltip>
      </Stack>
      <Stack direction="row" spacing={1} sx={{mt:1.5}}>
        <TextField size="small" label="Search assets" value={query} onChange={event => {setQuery(event.target.value);resetScroll();}} sx={{flex:1,minWidth:0}}
          slotProps={{input:{startAdornment:<InputAdornment position="start"><Search sx={{fontSize:18}} /></InputAdornment>},htmlInput:{"aria-label":"Search assets"}}} />
        <TextField select size="small" label="Type" value={filter} sx={{width:136,flexShrink:0}} onChange={event => {setFilter(event.target.value as AssetFilter);resetScroll();}}>
          <MenuItem value="all">All types</MenuItem><MenuItem value="documents">Documents</MenuItem><MenuItem value="media">Media</MenuItem><MenuItem value="files">Files</MenuItem>
        </TextField>
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{display:"block",mt:1}}>{results.length} {results.length===1?"asset":"assets"}{query || filter!=="all" ? ` of ${entries.length}` : ""}</Typography>
      <input ref={input} type="file" multiple hidden aria-label="Import sidebar asset files" onChange={event => {
        const picked=Array.from(event.target.files??[]);event.target.value="";
        if(picked.length)void files.run("Importing files...",async () => {
          const added=await files.importAssets(picked);
          if(store.getState().project.id !== project.id)return;
          setQuery("");setFilter("all");
          if(added[0])reveal(`file:${added[0].id}`);
        });
      }} />
    </Box>
    <Box component="ul" ref={list} data-asset-scroll aria-label="Project assets" sx={{m:0,p:0.75,flex:"1 1 0",minHeight:0,overflowY:"auto",overflowX:"hidden",listStyle:"none"}}>
      {!results.length && <Box component="li" sx={{px:1.5,py:3}}><Typography variant="body2" color="text.secondary">{!files.active ? "Open a project to browse assets." : entries.length ? "No matching assets." : "Create a document or import files to get started."}</Typography></Box>}
      {results.map(entry => <Box component="li" key={assetEntryKey(entry)} data-sidebar-asset={assetEntryKey(entry)} draggable={!disabled && canPlaceAsset(entry)}
        title={canPlaceAsset(entry) ? "Drag to place on canvas" : undefined}
        onDragStart={event => {
          if(disabled || !canPlaceAsset(entry)){event.preventDefault();return;}
          event.dataTransfer.effectAllowed="copy";
          event.dataTransfer.setData(ASSET_DRAG_TYPE,JSON.stringify({projectId:project.id,source:entry.source,id:entry.asset.id}));
        }}
        onDoubleClick={event => {if(!disabled && canEdit(entry) && !(event.target instanceof Element && event.target.closest("button")))edit(entry);}}
        sx={{display:"flex",alignItems:"center",gap:1,p:1,borderRadius:1,cursor:canPlaceAsset(entry)?"grab":"default","&:hover":{bgcolor:"action.hover"},"&:focus-within":{bgcolor:"action.hover"}}}>
        {entry.source === "content" ? <AssetTypeIcon kind={entry.asset.kind} size={32} /> : <AssetThumbnail asset={entry.asset} size={32} />}
        <Box sx={{flex:1,minWidth:0}}>
          <Typography variant="body2" noWrap title={entry.asset.name}>{entry.asset.name}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">{assetEntryType(entry)}{entry.source === "content" ? ` - ${usage.get(entry.asset.id)??0} on canvas` : ""}</Typography>
        </Box>
        {canPlaceAsset(entry) && <Tooltip title="Place on canvas"><IconButton size="small" disabled={disabled} aria-label={`Place on canvas: ${entry.asset.name}`} onClick={() => place(entry)}><Add fontSize="small" /></IconButton></Tooltip>}
        <Tooltip title="Asset actions"><IconButton size="small" disabled={disabled} aria-label={`Actions for ${entry.asset.name}`} aria-haspopup="menu" onClick={event => setMenu({anchor:event.currentTarget,entry})}><MoreHoriz fontSize="small" /></IconButton></Tooltip>
      </Box>)}
    </Box>
    <Menu slotProps={{list:{"aria-label":"New asset"}}} open={!!newAnchor} anchorEl={newAnchor} onClose={() => setNewAnchor(null)}>
      <MenuItem onClick={() => create("richText")}>Rich text document</MenuItem><MenuItem onClick={() => create("code")}>Code</MenuItem><MenuItem onClick={() => create("drawing")}>Drawing</MenuItem>
    </Menu>
    <Menu slotProps={{list:{"aria-label":"Asset actions"}}} open={!!menu} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
      {menu && canEdit(menu.entry) && <MenuItem onClick={() => {const entry=menu.entry;setMenu(null);edit(entry);}}>Edit</MenuItem>}
      {menu && canPlaceAsset(menu.entry) && <MenuItem onClick={() => {const entry=menu.entry;setMenu(null);place(entry);}}>Place on canvas</MenuItem>}
      {menu?.entry.source === "file" && <MenuItem onClick={() => {const entry=menu.entry;setMenu(null);actions.download(entry.asset.id,entry.asset.name);}}>Download</MenuItem>}
    </Menu>
  </Box>;
}
