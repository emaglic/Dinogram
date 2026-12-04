import { useMemo, useState } from 'react';
import { Box, Drawer, List, ListItemButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useSelector } from 'react-redux';
import { selectContentAssets } from '@/state/Chart/chartSlice';
import AssetThumbnail, { AssetTypeIcon } from './AssetThumbnail';
import useProjectFiles from '@/hooks/useProjectFiles';
import {assetEntries,assetEntryKey,assetEntryType,filterAssets} from '@/utils/assetBrowser';

export default function FocusedAssetsSidebar({id,open,narrow,activeKey,busy,onChoose,onClose}: {
  id:string;open:boolean;narrow:boolean;activeKey:string;busy:boolean;onChoose:(key:string)=>void;onClose:()=>void;
}) {
  const assets=useSelector(selectContentAssets);
  const files=useProjectFiles();
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('all');
  const entries=useMemo(()=>assetEntries(assets,files.assets),[assets,files.assets]);
  const results=useMemo(()=>filterAssets(entries,query,'all').filter(entry=>filter==='all'||entry.asset.kind===filter),[entries,filter,query]);
  return <Drawer variant={narrow?'temporary':'permanent'} open={open} onClose={onClose}
    ModalProps={{keepMounted:true,disableRestoreFocus:true}} sx={{width:!narrow&&open?260:0,flexShrink:0,zIndex:narrow?1400:undefined,
      '& .MuiDrawer-paper':{width:260,maxWidth:'85vw',height:'100%',position:narrow?'fixed':'relative',boxSizing:'border-box',display:!narrow&&!open?'none':undefined}}}>
    <Box id={id} component="aside" aria-label="Editor assets" inert={!open} data-focused-assets
      onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();}}}
      sx={{height:'100%',minHeight:0,display:'flex',flexDirection:'column'}}>
      <Stack spacing={1.5} sx={{p:1.5,borderBottom:1,borderColor:'divider'}}>
        <Typography variant="subtitle1" fontWeight={600}>Assets</Typography>
        <TextField size="small" label="Search assets" value={query} onChange={e=>setQuery(e.target.value)} />
        <TextField select size="small" label="Type" value={filter} onChange={e=>setFilter(e.target.value)}>
          <MenuItem value="all">All assets</MenuItem><MenuItem value="richText">Rich text</MenuItem><MenuItem value="code">Code</MenuItem><MenuItem value="drawing">Drawings</MenuItem>
          <MenuItem value="image">Images</MenuItem><MenuItem value="video">Videos</MenuItem><MenuItem value="attachment">Other files</MenuItem>
        </TextField>
        <Typography variant="caption" color="text.secondary">{results.length} {results.length===1?'asset':'assets'}</Typography>
      </Stack>
      <List aria-label="Project assets" sx={{flex:1,minHeight:0,overflowY:'auto',p:0.75}}>
        {!results.length&&<Typography variant="body2" color="text.secondary" sx={{p:1.5}}>No matching assets.</Typography>}
        {results.map(entry=><ListItemButton key={assetEntryKey(entry)} component="button" type="button" selected={assetEntryKey(entry)===activeKey}
          data-focused-asset={assetEntryKey(entry)} aria-current={assetEntryKey(entry)===activeKey?'true':undefined}
          aria-label={`Open ${entry.asset.name} (${assetEntryType(entry)})`} disabled={busy} onClick={()=>onChoose(assetEntryKey(entry))}
          sx={{width:'100%',borderRadius:1,gap:1,textAlign:'left',minWidth:0}}>
          {entry.source==='file'?<AssetThumbnail asset={entry.asset} size={32}/>:<AssetTypeIcon kind={entry.asset.kind} size={32}/>}<Box sx={{minWidth:0,flex:1}}>
            <Typography variant="body2" noWrap title={entry.asset.name}>{entry.asset.name}</Typography>
            <Typography variant="caption" color="text.secondary">{assetEntryType(entry)}</Typography>
          </Box>
        </ListItemButton>)}
      </List>
    </Box>
  </Drawer>;
}
