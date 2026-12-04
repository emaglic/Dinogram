import { useId, useState } from 'react';
import { Box, Button, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material';
import { useDispatch, useSelector, useStore } from 'react-redux';
import type { ChartNode } from '@/types/chart/nodes';
import type { RootState } from '@/state/store';
import { selectNodes, updateNodeData } from '@/state/Chart/chartSlice';
import { getAsset } from '@/storage/repository';
import useProjectFiles from '@/hooks/useProjectFiles';
import useMediaStatus from '@/hooks/useMediaStatus';
import { mediaSource } from '@/utils/mediaTarget';
import { validateMediaLink } from '@/utils/mediaSource';
import MediaButton from './MediaButton';
import useMediaFill from './useMediaFill';

export default function MediaProperties({ node, enabled = true }: { node: ChartNode; enabled?: boolean }) {
  const files = useProjectFiles(), fill = useMediaFill(), dispatch = useDispatch(), store = useStore<RootState>();
  const nodes = useSelector(selectNodes);
  const kind = node.type === 'video' ? 'video' : 'image', label = kind === 'image' ? 'Image' : 'Video';
  const media = mediaSource(node), src = media?.src ?? '', assetId = media?.assetId;
  const status = useMediaStatus(node.id,src,assetId);
  const asset = files.assets.find(asset => asset.id === assetId);
  const active = src ? 'link' : assetId ? 'file' : null;
  const signature = JSON.stringify([src,assetId]);
  const [seen, setSeen] = useState(signature), [mode,setMode] = useState(active ?? 'file');
  const [draft,setDraft] = useState(src), [validation,setValidation] = useState<string | null>(null);
  if (seen !== signature) { setSeen(signature);setMode(active ?? 'file');setDraft(src);setValidation(null); }
  const sourceLabelId = useId(), urlId = useId(), statusId = useId();
  const disabled = !enabled || !files.active || !!files.busy || node.data.locked || !node.data.visible;
  const sharedCount = node.data.contentAssetId ? nodes.filter(n => n.data.contentAssetId === node.data.contentAssetId).length : 0;
  const patchSource = (value: string) => {
    const latest = selectNodes(store.getState()).find(current => current.id === node.id);
    if (!latest || latest.data.locked || !latest.data.visible || latest.type !== kind) return;
    dispatch(updateNodeData({id:node.id,data:{[kind]:{...mediaSource(latest),src:value}}}));
  };
  const useFile = () => {
    if (disabled || !assetId) return;
    const projectId=store.getState().project.id;
    void files.run('Using file...',async () => {
      await getAsset(projectId,assetId);
      const current=selectNodes(store.getState()).find(n=>n.id===node.id);
      if (store.getState().project.id!==projectId || JSON.stringify([mediaSource(current)?.src ?? '',mediaSource(current)?.assetId])!==signature) throw new Error('The selected media changed. Choose the file again.');
      patchSource('');
    });
  };
  const useLink = (event:React.FormEvent) => {
    event.preventDefault();if(disabled)return;
    const error=validateMediaLink(draft);setValidation(error);
    if(!error)patchSource(draft.trim());
  };
  const statusText = status.state === 'empty' ? 'No source selected.' : status.state === 'loading' ? `Loading ${kind}...` : status.state === 'ready' ? `${label} ready.` : status.error || `${label} unavailable. Choose another file or edit the link.`;
  return <Box sx={{mb:1.5,minWidth:0}} data-media-source={kind}>
    <FormControl disabled={disabled} component="fieldset" sx={{width:'100%',minWidth:0}}>
      <FormLabel id={sourceLabelId} component="legend" sx={{fontSize:'0.875rem'}}>Source</FormLabel>
      <RadioGroup row aria-labelledby={sourceLabelId} value={mode} onChange={event=>setMode(event.target.value)}>
        <FormControlLabel value="file" control={<Radio size="small" />} label="File" />
        <FormControlLabel value="link" control={<Radio size="small" />} label="Link" />
      </RadioGroup>
    </FormControl>
    {mode === 'file' ? <Stack spacing={1}>
      <Typography variant="body2" sx={{overflowWrap:'anywhere'}}>{asset?.name ?? (assetId ? 'Uploaded file' : kind === 'image' ? 'Choose an image file.' : 'Choose a video file.')}</Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap:'wrap'}}>
        <MediaButton kind={kind} button label={assetId ? 'Replace file' : 'Choose file'} disabled={disabled} replace={file=>fill(node.id,[file],{replace:true})} />
        {assetId && active === 'link' && <Button size="small" variant="contained" disabled={disabled || !asset} onClick={useFile}>Use file</Button>}
      </Stack>
      {active === 'link' && <Typography variant="caption" color="text.secondary">The current link stays in use until you choose or use a file.{sharedCount > 1 ? ' Only this element will change.' : ''}</Typography>}
    </Stack> : <Box component="form" onSubmit={useLink}>
      <TextField id={urlId} label={`${label} URL`} value={draft} disabled={disabled} fullWidth size="small"
        error={!!validation || (active === 'link' && status.state === 'error' && draft.trim() === src)}
        helperText={validation || (sharedCount > 1 && active === 'link' ? `Updating this link changes all ${sharedCount} elements using it.` : ' ')}
        slotProps={{htmlInput:{'aria-describedby':`${urlId}-helper-text ${statusId}`}}}
        onChange={event=>{setDraft(event.target.value);setValidation(null);}} />
      <Stack direction="row" spacing={1} sx={{mt:0.5}}>
        <Button type="submit" size="small" variant="contained" disabled={disabled || !draft.trim() || draft.trim() === src}>Use link</Button>
        {draft !== src && <Button size="small" disabled={disabled} onClick={()=>{setDraft(src);setValidation(null);}}>Cancel</Button>}
      </Stack>
      {active === 'file' && <Typography variant="caption" color="text.secondary" sx={{display:'block',mt:1}}>The uploaded file stays in use until you apply a link.</Typography>}
    </Box>}
    <Typography id={statusId} role="status" aria-live="polite" variant="caption" color={status.state === 'error' ? 'error' : 'text.secondary'} sx={{display:'block',mt:1,overflowWrap:'anywhere'}}>{statusText}</Typography>
    {status.state === 'error' && <Button size="small" disabled={disabled} onClick={status.retry}>Retry loading</Button>}
  </Box>;
}
