import { useMemo, useState } from 'react';
import { Box, Drawer, List, ListItemButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useSelector } from 'react-redux';
import { selectContentAssets } from '@/state/Chart/chartSlice';
import { AssetTypeIcon } from './AssetThumbnail';

/** Batch1 intentionally browses editable documents; media previews are a separate batch. */
export default function FocusedAssetsSidebar({id,open,narrow,activeId,busy,onChoose,onClose}: {
  id:string;open:boolean;narrow:boolean;activeId:string;busy:boolean;onChoose:(id:string)=>void;onClose:()=>void;
}) {
  const assets=useSelector(selectContentAssets);
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('all');
  const documents=useMemo(()=>assets.filter(a=>a.kind==='richText'||a.kind==='code'),[assets]);
  const results=useMemo(()=>documents.filter(a=>(filter==='all'||a.kind===filter)&&a.name.toLowerCase().includes(query.trim().toLowerCase())),[documents,filter,query]);
  return <Drawer variant={narrow?'temporary':'permanent'} open={open} onClose={onClose}
    ModalProps={{keepMounted:true,disableRestoreFocus:true}} sx={{width:!narrow&&open?260:0,flexShrink:0,zIndex:narrow?1400:undefined,
      '& .MuiDrawer-paper':{width:260,maxWidth:'85vw',height:'100%',position:narrow?'fixed':'relative',boxSizing:'border-box',display:!narrow&&!open?'none':undefined}}}>
    <Box id={id} component="aside" aria-label="Editor assets" inert={!open} data-focused-assets
      onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();}}}
      sx={{height:'100%',minHeight:0,display:'flex',flexDirection:'column'}}>
      <Stack spacing={1.5} sx={{p:1.5,borderBottom:1,borderColor:'divider'}}>
        <Typography variant="subtitle1" fontWeight={600}>Assets</Typography>
        <TextField size="small" label="Search documents" value={query} onChange={e=>setQuery(e.target.value)} />
        <TextField select size="small" label="Type" value={filter} onChange={e=>setFilter(e.target.value)}>
          <MenuItem value="all">All documents</MenuItem><MenuItem value="richText">Rich text</MenuItem><MenuItem value="code">Code</MenuItem>
        </TextField>
        <Typography variant="caption" color="text.secondary">{results.length} {results.length===1?'document':'documents'}</Typography>
      </Stack>
      <List aria-label="Project documents" sx={{flex:1,minHeight:0,overflowY:'auto',p:0.75}}>
        {!results.length&&<Typography variant="body2" color="text.secondary" sx={{p:1.5}}>No matching documents.</Typography>}
        {results.map(asset=><ListItemButton key={asset.id} component="button" type="button" selected={asset.id===activeId}
          aria-current={asset.id===activeId?'true':undefined} aria-label={`Open ${asset.name}`} disabled={busy} onClick={()=>onChoose(asset.id)}
          sx={{width:'100%',borderRadius:1,gap:1,textAlign:'left',minWidth:0}}>
          <AssetTypeIcon kind={asset.kind} size={32}/><Box sx={{minWidth:0,flex:1}}>
            <Typography variant="body2" noWrap title={asset.name}>{asset.name}</Typography>
            <Typography variant="caption" color="text.secondary">{asset.kind==='richText'?'Rich text':'Code'}</Typography>
          </Box>
        </ListItemButton>)}
      </List>
    </Box>
  </Drawer>;
}
