import { useEffect, useRef } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import InsertDriveFile from '@mui/icons-material/InsertDriveFile';
import ReactPlayer from 'react-player';
import useAssetSource from '@/hooks/useAssetSource';
import useMediaStatus from '@/hooks/useMediaStatus';
import { assetEntryKey, type AssetEntry } from '@/utils/assetBrowser';

const Player: typeof ReactPlayer = typeof ReactPlayer === 'function' ? ReactPlayer : Reflect.get(ReactPlayer,'default');

function MediaPreview({entry}: {entry:AssetEntry}) {
  const src=entry.source==='content'?entry.asset.content:'';
  const fileId=entry.source==='file'?entry.asset.id:undefined;
  const status=useMediaStatus(`focused:${assetEntryKey(entry)}`,src,fileId);
  const {fail:reportError}=status;
  const source=useAssetSource(src,fileId,status.attempt);
  const video=useRef<HTMLVideoElement>(null);
  useEffect(()=>{if(source.error)reportError(source.error);},[source.error,reportError]);
  useEffect(()=>{
    const element=video.current;
    return ()=>{if(element){element.pause();element.removeAttribute('src');element.load();}};
  },[source.url,status.attempt]);
  const fail=()=>status.fail(`Could not load this ${entry.asset.kind}. Check the source or retry.`);
  return <Box sx={{height:'100%',display:'flex',flexDirection:'column',minHeight:0,p:{xs:1.5,sm:3},gap:1.5}}>
    <Box data-focused-media-preview sx={{flex:1,minHeight:0,position:'relative',display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden',borderRadius:1,bgcolor:'background.paper'}}>
      {source.url&&(entry.asset.kind==='image'
        ? <img key={`${source.url}:${status.attempt}`} src={source.url} alt={entry.asset.name} onLoad={status.ready} onError={fail} style={{width:'100%',height:'100%',objectFit:'contain'}}/>
        : entry.source==='file'
          ? <video key={`${source.url}:${status.attempt}`} ref={video} src={source.url} controls playsInline preload="metadata" onLoadedData={status.ready} onError={fail} style={{width:'100%',height:'100%',objectFit:'contain'}}/>
          : <Player key={`${source.url}:${status.attempt}`} url={source.url} controls playing={false} width="100%" height="100%" onReady={status.ready} onError={fail}/>)}
      {status.state==='loading'&&<Typography role="status" sx={{position:'absolute',top:12,left:12,p:1,bgcolor:'background.paper',borderRadius:1}}>Loading preview…</Typography>}
      {status.state==='empty'&&<Typography color="text.secondary">This asset has no source.</Typography>}
    </Box>
    {status.state==='error'&&<Alert severity="error" action={<Button color="inherit" onClick={status.retry}>Retry</Button>}>{status.error}</Alert>}
    {entry.source==='file'?<Typography variant="caption" color="text.secondary">{entry.asset.mime} · {new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(entry.asset.size/1024)} KB{entry.asset.width&&entry.asset.height?` · ${entry.asset.width} × ${entry.asset.height}`:''}</Typography>
      :<Typography variant="caption" color="text.secondary" sx={{overflowWrap:'anywhere',maxHeight:64,overflowY:'auto'}}>{src}</Typography>}
  </Box>;
}

export default function FocusedAssetPreview({entry}: {entry:AssetEntry}) {
  if(entry.source==='file'&&entry.asset.kind==='attachment')return <Stack spacing={2} alignItems="center" justifyContent="center" sx={{height:'100%',overflowY:'auto',p:3,textAlign:'center'}}>
    <InsertDriveFile sx={{fontSize:64,color:'text.secondary'}}/>
    <Typography variant="h6" sx={{overflowWrap:'anywhere',maxWidth:'100%'}}>{entry.asset.name}</Typography>
    <Typography color="text.secondary">{entry.asset.mime||'Unknown file type'} · {new Intl.NumberFormat().format(entry.asset.size)} bytes</Typography>
    <Typography color="text.secondary">Download this file to open it.</Typography>
  </Stack>;
  return <MediaPreview entry={entry}/>;
}
