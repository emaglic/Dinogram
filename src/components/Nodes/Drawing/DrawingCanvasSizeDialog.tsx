import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { canvasExpansion, type Rect } from '@/utils/drawingBitmap';

export default function DrawingCanvasSizeDialog({width,height,onClose,onApply}: {width:number;height:number;onClose:()=>void;onApply:(bounds:Rect)=>void}) {
  const [nextWidth,setWidth]=useState(String(Math.min(4096,width+512))),[nextHeight,setHeight]=useState(String(Math.min(4096,height+512)));
  const [anchor,setAnchor]=useState<'top-left'|'center'|'bottom-right'>('top-left'),[error,setError]=useState('');
  const apply=()=>{try{onApply(canvasExpansion(width,height,Number(nextWidth),Number(nextHeight),anchor));onClose();}catch(reason){setError(reason instanceof Error?reason.message:'Canvas could not be expanded.');}};
  return <Dialog open onClose={onClose} aria-labelledby="drawing-expand-title" maxWidth="xs" fullWidth>
    <DialogTitle id="drawing-expand-title">Expand canvas</DialogTitle>
    <DialogContent><Stack spacing={2} sx={{pt:1}}>
      <Typography variant="body2">Add space without resizing existing artwork. Current size: {width} &times; {height} px.</Typography>
      <TextField autoFocus label="Width (px)" type="number" value={nextWidth} onChange={e=>setWidth(e.target.value)} slotProps={{htmlInput:{min:width,max:4096,step:1}}}/>
      <TextField label="Height (px)" type="number" value={nextHeight} onChange={e=>setHeight(e.target.value)} slotProps={{htmlInput:{min:height,max:4096,step:1}}}/>
      <TextField select label="Keep artwork at" value={anchor} onChange={e=>setAnchor(e.target.value as typeof anchor)}>
        <MenuItem value="top-left">Top left</MenuItem><MenuItem value="center">Center</MenuItem><MenuItem value="bottom-right">Bottom right</MenuItem>
      </TextField>
      {error&&<Alert severity="error">{error}</Alert>}
    </Stack></DialogContent>
    <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" onClick={apply}>Expand</Button></DialogActions>
  </Dialog>;
}
