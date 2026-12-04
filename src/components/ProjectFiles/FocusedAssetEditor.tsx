import { useCallback, useId, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Alert, Box, Button, Dialog, IconButton, InputBase, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
import ArrowBack from "@mui/icons-material/ArrowBack";
import Undo from "@mui/icons-material/Undo";
import Redo from "@mui/icons-material/Redo";
import { selectContentAssets, selectContentHistory, renameContentAsset, updateContentAsset, undoContentAsset, redoContentAsset } from "@/state/Chart/chartSlice";
import { RichTextEditor } from "@/components/Nodes/RichText";
import { CodeEditor } from "@/components/Nodes/Code";
import richTextFactory from "@/base/nodes/richText";
import { DrawingEditor } from "@/components/Nodes/Drawing";
import codeFactory from "@/base/nodes/code";
import codeSchema from "@/form/schemas/code.schema";
import type { AssetEditorOrigin } from "@/storage/runtimeContext";
import useProjectFiles from "@/hooks/useProjectFiles";
import useAssetActions from './useAssetActions';
import { flushPendingEdits } from "@/storage/pendingEdits";
import { useMediaQuery } from '@mui/material';
import FolderOpen from '@mui/icons-material/FolderOpen';
import FocusedAssetsSidebar from './FocusedAssetsSidebar';
import type { FocusedEditorView, RichEditorView, CodeEditorView } from '@/types/focusedEditorView';
import {assetEntries,assetEntryKey,assetEntryType,canPlaceAsset} from '@/utils/assetBrowser';
import FocusedAssetPreview from './FocusedAssetPreview';

export default function FocusedAssetEditor({assetId, origin, onBack}: {
  assetId:string; origin:AssetEditorOrigin; onBack:(place?:boolean,activeAssetId?:string)=>void;
}) {
  const files = useProjectFiles(), dispatch = useDispatch(), actions = useAssetActions();
  const assets = useSelector(selectContentAssets);
  const entries=useMemo(()=>assetEntries(assets,files.assets),[assets,files.assets]);
  const [selection,setSelection] = useState<{key:string;view?:FocusedEditorView}>({key:`content:${assetId}`});
  const entry=entries.find(entry=>assetEntryKey(entry)===selection.key);
  const asset=entry?.asset;
  const documentAsset=entry?.source==='content'&&(entry.asset.kind==='richText'||entry.asset.kind==='code'||entry.asset.kind==='drawing')?entry.asset:undefined;
  const history = useSelector(selectContentHistory).find(history => entry?.source==='content'&&history.id===entry.asset.id);
  const views=useRef(new Map<string,FocusedEditorView>());
  const richCapture=useRef<(()=>RichEditorView)|null>(null),codeCapture=useRef<(()=>CodeEditorView|null)|null>(null);
  const onRichReady=useCallback((capture:(()=>RichEditorView)|null)=>{richCapture.current=capture;},[]);
  const onCodeReady=useCallback((capture:(()=>CodeEditorView|null)|null)=>{codeCapture.current=capture;},[]);
  const narrow=useMediaQuery('(max-width:767px)'),sidebarId=useId(),toggleRef=useRef<HTMLButtonElement>(null);
  const [desktopOpen,setDesktopOpen]=useState(()=>{try{return localStorage.getItem('dinogram-focused-assets-open')!=='false';}catch{return true;}});
  const [mobileOpen,setMobileOpen]=useState(false);
  const sidebarOpen=narrow?mobileOpen:desktopOpen;
  const setSidebarOpen=(open:boolean)=>{if(narrow)setMobileOpen(open);else{setDesktopOpen(open);try{localStorage.setItem('dinogram-focused-assets-open',String(open));}catch{/* Session preference still works. */}}};
  const closeSidebar=()=>{setSidebarOpen(false);requestAnimationFrame(()=>toggleRef.current?.focus());};
  const [defaults] = useState(() => ({rich:richTextFactory([]).data, code:codeFactory([]).data}));
  const [name, setName] = useState(asset?.name ?? "");
  if (!asset || !entry) return null;
  const commitName = () => {
    if(!documentAsset)return;
    const next = name.trim().slice(0,200) || asset.name;
    setName(next); dispatch(renameContentAsset({id:asset.id, name:next}));
  };
  const back = (placed = false) => { commitName(); flushPendingEdits(); onBack(placed,asset.id); };
  const chooseAsset=(key:string)=>{
    if(files.busy)return;
    const next=entries.find(entry=>assetEntryKey(entry)===key);if(!next)return;
    if(key!==selection.key){
      const previous=views.current.get(selection.key);
      views.current.set(selection.key,{rich:richCapture.current?.()??previous?.rich,code:codeCapture.current?.()??previous?.code});
      commitName();flushPendingEdits();
      setSelection({key,view:views.current.get(key)});setName(next.asset.name);
    }
    if(narrow)setMobileOpen(false);
  };
  const languages = codeSchema.properties.data.properties.code.properties.language.enum;
  const richData = {...defaults.rich, content:documentAsset?.content ?? '', contentAssetId:documentAsset?.id};
  const codeData = {...defaults.code, code:{value:documentAsset?.content ?? '', language:documentAsset?.language || "plaintext"}, contentAssetId:documentAsset?.id};
  return <Dialog open fullScreen data-focused-asset-editor={asset.id} data-focused-asset-key={selection.key} transitionDuration={0} disableRestoreFocus aria-labelledby="focused-editor-label"
    onClose={(_,reason) => { if (reason === "escapeKeyDown" && !files.busy) back(); }}
    slotProps={{paper:{sx:{backgroundColor:"background.default", overflow:"hidden"}}}}
    onKeyDown={event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault(); commitName(); flushPendingEdits(); files.retry();
      }
    }}>
    <Box component="header" sx={{borderBottom:1, borderColor:"divider", bgcolor:"background.paper", px:{xs:1.5,sm:3}, py:1.25, flexShrink:0}}>
      <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap sx={{flexWrap:"wrap"}}>
        <Tooltip title={sidebarOpen?'Hide Assets sidebar':'Show Assets sidebar'}><IconButton ref={toggleRef} aria-label={sidebarOpen?'Hide Assets sidebar':'Show Assets sidebar'} aria-expanded={sidebarOpen} aria-controls={sidebarId} onClick={()=>setSidebarOpen(!sidebarOpen)}><FolderOpen/></IconButton></Tooltip>
        <Tooltip title={origin !== "canvas" ? "Back to Assets" : "Back to canvas"}>
          <IconButton aria-label={origin !== "canvas" ? "Back to Assets" : "Back to canvas"} onClick={() => back()} disabled={!!files.busy}><ArrowBack /></IconButton>
        </Tooltip>
        <Box sx={{flex:"1 1 160px",minWidth:0}}>
          <Typography id="focused-editor-label" variant="overline" color="text.secondary" sx={{fontSize:10,lineHeight:1.4,letterSpacing:1.1}}>{assetEntryType(entry)}</Typography>
          {documentAsset?<InputBase value={name} onChange={event => { setName(event.target.value); dispatch(renameContentAsset({id:asset.id,name:event.target.value})); }} onBlur={commitName} fullWidth
            inputProps={{"aria-label":"Asset name",maxLength:200}} sx={{display:"block",fontSize:17,fontWeight:500}}
            onKeyDown={event => {
              if (event.key === "Enter") { event.preventDefault(); commitName(); event.currentTarget.querySelector("input")?.blur(); }
              if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setName(asset.name); event.currentTarget.querySelector("input")?.blur(); }
            }} />:<Typography noWrap title={asset.name} sx={{fontSize:17,fontWeight:500}}>{asset.name}</Typography>}
        </Box>
        <Typography variant="caption" role="status" aria-live="polite" sx={{color:files.saveStatus === "error" ? "error.main" : "text.secondary", minWidth:100}}>
          {({saved:"Saved in browser",saving:"Saving...",pending:"Unsaved changes",error:"Save failed"})[files.saveStatus]}
        </Typography>
        {canPlaceAsset(entry)?<Button size="small" variant="outlined" disabled={!!files.busy} onClick={() => {
          commitName();if(entry.source==='content')actions.placeContent(asset.id);else actions.placeFile(entry.asset);back(true);
        }}>Place on canvas</Button>:<Button size="small" variant="outlined" disabled={!!files.busy} onClick={()=>{if(entry.source==='file')actions.download(asset.id,asset.name);}}>Download file</Button>}
      </Stack>
    </Box>
    {!!files.error && <Alert severity="error" action={files.saveStatus === "error" ? <Button color="inherit" size="small" onClick={files.retry}>Retry save</Button> : undefined}>{files.error}</Alert>}
    <Box sx={{display:"flex",flex:"1 1 0",minHeight:0,minWidth:0}}>
      <FocusedAssetsSidebar id={sidebarId} open={sidebarOpen} narrow={narrow} activeKey={selection.key} busy={!!files.busy} onChoose={chooseAsset} onClose={closeSidebar}/>
      <Box sx={{display:"flex",flexDirection:"column",flex:1,minHeight:0,minWidth:0}}>
    {asset.kind === "code" && <Stack direction="row" alignItems="center" spacing={1} sx={{px:{xs:2,sm:3},py:1,bgcolor:"background.paper",borderBottom:1,borderColor:"divider",flexShrink:0}}>
      <Tooltip title="Undo code edit"><span><IconButton size="small" aria-label="Undo code edit" disabled={!history?.past.length} onMouseDown={event => event.preventDefault()} onClick={() => dispatch(undoContentAsset(asset.id))}><Undo fontSize="small" /></IconButton></span></Tooltip>
      <Tooltip title="Redo code edit"><span><IconButton size="small" aria-label="Redo code edit" disabled={!history?.future.length} onMouseDown={event => event.preventDefault()} onClick={() => dispatch(redoContentAsset(asset.id))}><Redo fontSize="small" /></IconButton></span></Tooltip>
      <TextField select size="small" label="Language" value={asset.language || "plaintext"} sx={{width:180}} onChange={event => {
        flushPendingEdits(); dispatch(updateContentAsset({id:asset.id,content:asset.content,language:event.target.value}));
      }}>
        {!languages.some(language => language.value === asset.language) && asset.language && <MenuItem value={asset.language}>{asset.language}</MenuItem>}
        {languages.map(language => <MenuItem key={language.value} value={language.value}>{language.label}</MenuItem>)}
      </TextField>
    </Stack>}
    <Box component="main" data-dinogram-keyboard-scope={asset.kind} sx={{flex:"1 1 0",minHeight:0,overflow:"hidden"}}>
      {asset.kind === "richText" ? <RichTextEditor key={selection.key} focused selected={false} id={`asset-${asset.id}`} data={richData} initialView={selection.view?.rich} onViewReady={onRichReady} /> : asset.kind==='code'?<CodeEditor key={selection.key} focused id={`asset-${asset.id}`} data={codeData} initialView={selection.view?.code} onViewReady={onCodeReady} />:asset.kind==='drawing'?<DrawingEditor key={selection.key} assetId={asset.id} image={documentAsset?.content||null} selected focused/>:<FocusedAssetPreview key={selection.key} entry={entry}/>}
    </Box>
      </Box>
    </Box>
  </Dialog>;
}
