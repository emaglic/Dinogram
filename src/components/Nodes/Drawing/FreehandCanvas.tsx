import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ClipboardEvent } from 'react';
import { Alert, Box, Button, Checkbox, Divider, FormControlLabel, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material';
import PanTool from '@mui/icons-material/PanTool';
import ZoomIn from '@mui/icons-material/ZoomIn';
import ZoomOut from '@mui/icons-material/ZoomOut';
import DrawingCanvasSizeDialog from './DrawingCanvasSizeDialog';
import Brush from '@mui/icons-material/Brush';
import Eraser from '@mui/icons-material/AutoFixNormal';
import Select from '@mui/icons-material/CropFree';
import Line from '@mui/icons-material/HorizontalRule';
import Rectangle from '@mui/icons-material/CropSquare';
import Ellipse from '@mui/icons-material/PanoramaFishEye';
import Undo from '@mui/icons-material/Undo';
import Redo from '@mui/icons-material/Redo';
import MoreHoriz from '@mui/icons-material/MoreHoriz';
import ImageIcon from '@mui/icons-material/AddPhotoAlternate';
import { registerEditorHistory } from '@/utils/editorHistory';
import { registerPendingEditor } from '@/storage/pendingEdits';
import { canvasBitmapPoint, DEFAULT_DRAWING_SIZE, drawingView, drawingDocumentPoint, fitImage, selectionRect, readPixelClipboard, writePixelClipboard, subscribePixelClipboard, type Point, type Rect } from '@/utils/drawingBitmap';
import useProjectFiles from '@/hooks/useProjectFiles';
import { getAsset } from '@/storage/repository';
import { useSelector } from 'react-redux';
import { selectProject } from '@/state/Project/projectSlice';
import { ASSET_DRAG_TYPE, readAssetDrag } from '@/utils/assetBrowser';

type Tool='hand'|'pen'|'erase'|'select'|'line'|'rectangle'|'ellipse';
interface Floating extends Rect {pixels:HTMLCanvasElement;base:HTMLCanvasElement;changed:boolean}
interface Gesture {id:number;kind:Tool|'pan'|'move'|'resize';start:Point;end:Point;origin?:Rect}
// Deliberately an application-local pixel clipboard; never persists in a project.
function ToolButton({label,icon,onClick,disabled=false,pressed}: {label:string;icon:React.ReactNode;onClick:()=>void;disabled?:boolean;pressed?:boolean}) {
  return <Tooltip title={label}><span><IconButton size="small" aria-label={label} aria-pressed={pressed} onClick={onClick} disabled={disabled} color={pressed?'primary':'default'}>{icon}</IconButton></span></Tooltip>;
}
const makeCanvas=(width:number,height:number)=>{const c=document.createElement('canvas');c.width=width;c.height=height;return c;};
const clone=(source:HTMLCanvasElement)=>{const c=makeCanvas(source.width,source.height);c.getContext('2d')!.drawImage(source,0,0);return c;};
const decode=(src:string)=>new Promise<HTMLImageElement>((resolve,reject)=>{const image=new window.Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('This image could not be opened. Try a PNG, JPEG or WebP file.'));image.src=src;});
const fileData=(file:Blob)=>new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('This image could not be read.'));reader.readAsDataURL(file);});

export default function FreehandCanvas({imageBase64,onChange,selected=false,onUndo,onRedo,canUndo=false,canRedo=false,focused=false,onExpand,backgroundColor='#fff'}: {
  imageBase64?:string|null;onChange:(image:string)=>void;selected?:boolean;onUndo?:()=>void;onRedo?:()=>void;canUndo?:boolean;canRedo?:boolean;focused?:boolean;onExpand?:()=>void;backgroundColor?:string;
}) {
  const files=useProjectFiles(),project=useSelector(selectProject);
  const surface=useRef<HTMLCanvasElement>(null),board=useRef<HTMLCanvasElement|null>(null),floating=useRef<Floating|null>(null),gesture=useRef<Gesture|null>(null);
  const workspace=useRef<HTMLDivElement>(null),paper=useRef<HTMLDivElement>(null);
  const view=useRef({scale:1,x:0,y:0,dpr:1,width:0,height:0,zoom:null as number|null,pan:{x:0,y:0}});
  const spacePan=useRef(false);
  const [zoomPercent,setZoomPercent]=useState(100),[dimensions,setDimensions]=useState(DEFAULT_DRAWING_SIZE),[expanding,setExpanding]=useState(false);
  const rendered=useRef<string|null|undefined>(undefined),ready=useRef(false),active=useRef(selected),load=useRef(0);
  const [tool,setTool]=useState<Tool>('pen'),[color,setColor]=useState('#000000'),[thickness,setThickness]=useState(4),[fill,setFill]=useState(false);
  const canPaste=!!useSyncExternalStore(subscribePixelClipboard,readPixelClipboard,()=>null);
  const [hasSelection,setHasSelection]=useState(false),[error,setError]=useState(''),[more,setMore]=useState(false);
  const input=useRef<HTMLInputElement>(null),root=useRef<HTMLDivElement>(null);
  const refresh=()=>{setHasSelection(!!floating.current);const base=board.current;if(base)setDimensions(previous=>previous.width===base.width&&previous.height===base.height?previous:{width:base.width,height:base.height});};
  useEffect(()=>{active.current=selected;return ()=>{active.current=false;};},[selected]);
  const paint=useCallback(()=>{
    const canvas=surface.current,base=board.current;if(!canvas||!base)return;
    const area=workspace.current;if(!area||!area.clientWidth||!area.clientHeight)return;
    const v=view.current,style=getComputedStyle(area);v.width=parseFloat(style.width);v.height=parseFloat(style.height);v.dpr=window.devicePixelRatio||1;
    Object.assign(v,drawingView(base,v,focused?v.zoom:null,v.pan,focused?24:3,!focused));
    const width=Math.round(v.width*v.dpr),height=Math.round(v.height*v.dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    if(paper.current)Object.assign(paper.current.style,{left:`${v.x}px`,top:`${v.y}px`,width:`${base.width*v.scale}px`,height:`${base.height*v.scale}px`});
    const ctx=canvas.getContext('2d')!;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(v.dpr*v.scale,0,0,v.dpr*v.scale,v.dpr*v.x,v.dpr*v.y);
    const f=floating.current;ctx.drawImage(f?.base??base,0,0);
    if(f){const unit=1/v.scale;ctx.drawImage(f.pixels,f.x,f.y,f.width,f.height);ctx.save();ctx.setLineDash([5*unit,4*unit]);ctx.strokeStyle='#1976d2';ctx.lineWidth=unit;ctx.strokeRect(f.x,f.y,f.width,f.height);ctx.setLineDash([]);ctx.fillStyle='#1976d2';ctx.fillRect(f.x+f.width-4*unit,f.y+f.height-4*unit,8*unit,8*unit);ctx.restore();}
    setZoomPercent(Math.round(v.scale*100));
  },[focused]);
  useEffect(()=>{const area=workspace.current;if(!area)return;const observer=new ResizeObserver(paint);observer.observe(area);window.addEventListener('resize',paint);return ()=>{observer.disconnect();window.removeEventListener('resize',paint);};},[paint]);
  const zoomTo=useCallback((zoom:number|null,anchor?:Point)=>{
    if(gesture.current)return;
    const v=view.current,base=board.current;if(!base)return;
    if(zoom===null){v.zoom=null;v.pan={x:0,y:0};}
    else {const next=Math.max(0.05,Math.min(8,zoom)),center=anchor??{x:v.width/2,y:v.height/2},at=drawingDocumentPoint(center,v);v.zoom=next;v.pan={x:center.x-at.x*next-(v.width-base.width*next)/2,y:center.y-at.y*next-(v.height-base.height*next)/2};}
    paint();
  },[paint]);
  useEffect(()=>{
    const element=workspace.current;if(!element||!focused)return;
    const wheel=(e:WheelEvent)=>{e.preventDefault();e.stopPropagation();if(gesture.current)return;const r=element.getBoundingClientRect();if(e.ctrlKey||e.metaKey)zoomTo(view.current.scale*Math.exp(-e.deltaY*0.002),{x:e.clientX-r.left,y:e.clientY-r.top});else{const v=view.current;v.zoom=v.scale;v.pan={x:v.pan.x-e.deltaX,y:v.pan.y-e.deltaY};paint();}};
    element.addEventListener('wheel',wheel,{passive:false});return ()=>element.removeEventListener('wheel',wheel);
  },[focused,paint,zoomTo]);

  const commit=useCallback(()=>{const base=board.current;if(!base)return;const value=base.toDataURL('image/png');if(value!==rendered.current){rendered.current=value;onChange(value);}paint();},[onChange,paint]);
  const apply=useCallback(()=>{const f=floating.current,base=board.current;if(!f||!base)return;floating.current=null;if(f.changed){const ctx=base.getContext('2d')!;ctx.clearRect(0,0,base.width,base.height);ctx.drawImage(f.base,0,0);ctx.drawImage(f.pixels,f.x,f.y,f.width,f.height);commit();}paint();refresh();},[commit,paint]);
  const cancel=useCallback(()=>{floating.current=null;paint();refresh();},[paint]);
  const shape=useCallback((ctx:CanvasRenderingContext2D,g:Gesture)=>{
    ctx.save();ctx.beginPath();ctx.rect(0,0,board.current!.width,board.current!.height);ctx.clip();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=thickness;ctx.lineCap='round';ctx.beginPath();
    const r=selectionRect(g.start,g.end,board.current!.width,board.current!.height);
    if(g.kind==='line'){ctx.moveTo(g.start.x,g.start.y);ctx.lineTo(g.end.x,g.end.y);}
    else if(g.kind==='rectangle')ctx.rect(r.x,r.y,r.width,r.height);
    else if(r.width&&r.height)ctx.ellipse(r.x+r.width/2,r.y+r.height/2,r.width/2,r.height/2,0,0,Math.PI*2);
    if(fill&&g.kind!=='line')ctx.fill();ctx.stroke();ctx.restore();
  },[color,thickness,fill]);
  const finish=useCallback(()=>{
    const g=gesture.current,base=board.current;if(!g||!base)return;gesture.current=null;
    if(g.kind==='select'){
      const r=selectionRect(g.start,g.end,base.width,base.height);
      if(r.width&&r.height){const pixels=makeCanvas(r.width,r.height);pixels.getContext('2d')!.drawImage(base,r.x,r.y,r.width,r.height,0,0,r.width,r.height);const cut=clone(base);cut.getContext('2d')!.clearRect(r.x,r.y,r.width,r.height);floating.current={...r,pixels,base:cut,changed:false};}
    }else if(g.kind==='line'||g.kind==='rectangle'||g.kind==='ellipse'){if(g.start.x!==g.end.x||g.start.y!==g.end.y){shape(base.getContext('2d')!,g);commit();}}
    else if(g.kind==='pen'||g.kind==='erase')commit();
    const canvas=surface.current;if(canvas?.hasPointerCapture(g.id))canvas.releasePointerCapture(g.id);paint();refresh();
  },[shape,commit,paint]);
  const flush=useCallback(()=>{finish();apply();},[finish,apply]);
  useEffect(()=>registerPendingEditor(flush),[flush]);
  useEffect(()=>{if(!selected){load.current++;flush();}},[selected,flush]);
  useEffect(()=>{
    if(board.current&&rendered.current===imageBase64)return;
    ++load.current;let disposed=false;ready.current=false;floating.current=null;gesture.current=null;rendered.current=imageBase64;
    const restore=(image?:HTMLImageElement)=>{if(disposed)return;board.current=makeCanvas(image?.naturalWidth||DEFAULT_DRAWING_SIZE.width,image?.naturalHeight||DEFAULT_DRAWING_SIZE.height);if(image)board.current.getContext('2d')!.drawImage(image,0,0,board.current.width,board.current.height);ready.current=true;paint();refresh();};
    if(imageBase64)void decode(imageBase64).then(restore,()=>{if(!disposed){setError('Saved drawing could not be loaded.');restore();}});else queueMicrotask(()=>restore());
    return ()=>{disposed=true;};
  },[imageBase64,paint]);
  const viewportPoint=(e:PointerEvent<HTMLCanvasElement>)=>{const p=canvasBitmapPoint(e.currentTarget,{x:e.clientX,y:e.clientY}),dpr=view.current.dpr;return {x:p.x/dpr,y:p.y/dpr};};
  const point=(e:PointerEvent<HTMLCanvasElement>)=>drawingDocumentPoint(viewportPoint(e),view.current);
  const start=(e:PointerEvent<HTMLCanvasElement>)=>{
    const base=board.current;if(!selected||!ready.current||!base||(e.button!==0&&!(focused&&e.button===1))||gesture.current)return;e.preventDefault();e.stopPropagation();e.currentTarget.focus({preventScroll:true});
    if(focused&&(tool==='hand'||spacePan.current||e.button===1)){const p=viewportPoint(e);gesture.current={id:e.pointerId,kind:'pan',start:p,end:p};view.current.zoom=view.current.scale;e.currentTarget.setPointerCapture(e.pointerId);return;}
    const p=point(e);if(p.x<0||p.y<0||p.x>base.width||p.y>base.height)return;
    const f=floating.current,margin=12/view.current.scale;let kind:Gesture['kind']=tool;
    if(f&&p.x>=f.x-margin&&p.y>=f.y-margin&&p.x<=f.x+f.width+margin&&p.y<=f.y+f.height+margin){kind=Math.abs(p.x-f.x-f.width)<12/view.current.scale&&Math.abs(p.y-f.y-f.height)<12/view.current.scale?'resize':'move';}
    else apply();
    gesture.current={id:e.pointerId,kind,start:p,end:p,origin:f?{x:f.x,y:f.y,width:f.width,height:f.height}:undefined};e.currentTarget.setPointerCapture(e.pointerId);
    if(kind==='pen'||kind==='erase'){const ctx=base.getContext('2d')!;ctx.save();ctx.globalCompositeOperation=kind==='erase'?'destination-out':'source-over';ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,thickness/2,0,Math.PI*2);ctx.fill();ctx.restore();paint();}
  };
  const move=(e:PointerEvent<HTMLCanvasElement>)=>{
    const g=gesture.current,base=board.current;if(!g||g.id!==e.pointerId||!base)return;e.preventDefault();e.stopPropagation();
    if(g.kind==='pan'){const p=viewportPoint(e),v=view.current;v.pan={x:v.pan.x+p.x-g.end.x,y:v.pan.y+p.y-g.end.y};g.end=p;paint();return;}
    const raw=point(e),p={x:Math.max(0,Math.min(base.width,raw.x)),y:Math.max(0,Math.min(base.height,raw.y))},ctx=base.getContext('2d')!;
    if(g.kind==='pen'||g.kind==='erase'){ctx.save();ctx.globalCompositeOperation=g.kind==='erase'?'destination-out':'source-over';ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(g.end.x,g.end.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.restore();}
    g.end=p;const f=floating.current;
    if(f&&g.origin){if(g.kind==='move'){f.x=Math.round(Math.max(0,Math.min(base.width-f.width,g.origin.x+p.x-g.start.x)));f.y=Math.round(Math.max(0,Math.min(base.height-f.height,g.origin.y+p.y-g.start.y)));f.changed=f.changed||f.x!==g.origin.x||f.y!==g.origin.y;}
      if(g.kind==='resize'){const ratio=g.origin.height/g.origin.width;f.width=Math.max(1,Math.min(base.width-f.x,(base.height-f.y)/ratio,g.origin.width+p.x-g.start.x));f.height=f.width*ratio;f.changed=true;}}
    paint();const preview=surface.current!.getContext('2d')!;
    if(g.kind==='select'){const viewScale=surface.current!.getContext('2d')!.getTransform().a/(window.devicePixelRatio||1);const r=selectionRect(g.start,p,base.width,base.height);preview.save();preview.strokeStyle='#1976d2';preview.lineWidth=1/viewScale;preview.setLineDash([5/viewScale,4/viewScale]);preview.strokeRect(r.x,r.y,r.width,r.height);preview.restore();}
    if(g.kind==='line'||g.kind==='rectangle'||g.kind==='ellipse')shape(preview,g);
  };
  const insert=async(blob:Blob|string)=>{
    if(!active.current||!ready.current)return;flush();const token=++load.current;setError('');
    try{const image=await decode(typeof blob==='string'?blob:await fileData(blob));if(token!==load.current||!active.current)return;const base=board.current!;const pixels=makeCanvas(image.naturalWidth,image.naturalHeight);pixels.getContext('2d')!.drawImage(image,0,0);floating.current={...fitImage(pixels.width,pixels.height,base.width,base.height),pixels,base:clone(base),changed:true};setTool('select');paint();refresh();surface.current?.focus({preventScroll:true});}catch(reason){if(token===load.current)setError(reason instanceof Error?reason.message:'Image could not be inserted.');}
  };
  const copy=(cut=false)=>{const f=floating.current;if(!f)return;const pixels=makeCanvas(Math.round(f.width),Math.round(f.height));pixels.getContext('2d')!.drawImage(f.pixels,0,0,pixels.width,pixels.height);writePixelClipboard(pixels.toDataURL('image/png'));if(cut){const base=board.current!;base.getContext('2d')!.clearRect(0,0,base.width,base.height);base.getContext('2d')!.drawImage(f.base,0,0);floating.current=null;commit();refresh();}};
  const remove=()=>{const f=floating.current;if(!f)return;const ctx=board.current!.getContext('2d')!;ctx.clearRect(0,0,board.current!.width,board.current!.height);ctx.drawImage(f.base,0,0);floating.current=null;commit();refresh();};
  const paste=(e:ClipboardEvent)=>{const image=Array.from(e.clipboardData.files).find(f=>f.type.startsWith('image/'));const data=e.clipboardData.getData('application/x-dinogram-drawing'),clipboard=readPixelClipboard();if(image||data||clipboard){e.preventDefault();e.stopPropagation();void insert(image||data||clipboard!);}};
  const history=useCallback((redo=false)=>{if(floating.current){cancel();return;}finish();(redo?onRedo:onUndo)?.();},[cancel,finish,onUndo,onRedo]);
  useEffect(()=>{
    const element=root.current;if(!element||!selected)return;
    return registerEditorHistory(element,{undo:()=>history(),redo:()=>history(true),focus:()=>surface.current?.focus({preventScroll:true}),release:flush,canUndo:()=>canUndo||!!floating.current,canRedo:()=>canRedo||!!floating.current});
  },[selected,history,flush,canUndo,canRedo]);

  const selection=hasSelection;
  return <Box ref={root} data-pixel-selection={hasSelection} data-drawing-editor data-dinogram-keyboard-scope="drawing" className="nodrag nopan nowheel" sx={{width:'100%',height:'100%',minHeight:0,display:'flex',flexDirection:'column'}}
    onPaste={selected?paste:undefined} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))spacePan.current=false;}}
    onKeyUp={e=>{if(e.code==='Space')spacePan.current=false;}}
    onKeyDown={e=>{if(!selected||e.target instanceof HTMLInputElement)return;if(focused&&e.code==='Space'&&e.target===surface.current){e.preventDefault();e.stopPropagation();spacePan.current=true;return;}const command=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();if(command&&key==='z'){e.preventDefault();e.stopPropagation();history(e.shiftKey);}else if(command&&key==='y'){e.preventDefault();e.stopPropagation();history(true);}else if(command&&(key==='c'||key==='x')){if(floating.current){e.preventDefault();e.stopPropagation();copy(key==='x');}}else if(e.key==='Delete'||e.key==='Backspace'){if(floating.current){e.preventDefault();e.stopPropagation();remove();}}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)&&floating.current){e.preventDefault();e.stopPropagation();const f=floating.current,base=board.current!,step=e.shiftKey?10:1;f.x=Math.max(0,Math.min(base.width-f.width,f.x+(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0)));f.y=Math.max(0,Math.min(base.height-f.height,f.y+(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0)));f.changed=true;paint();}else if(e.key==='Enter'&&floating.current){e.preventDefault();e.stopPropagation();apply();}else if(e.key==='Escape'&&floating.current){e.preventDefault();e.stopPropagation();cancel();}}}>
    {selected&&<Box role="toolbar" aria-label="Drawing tools" sx={{flexShrink:0,borderBottom:1,borderColor:'divider',bgcolor:'background.paper',px:1,py:0.5,pr:focused?1:5,maxHeight:focused?240:'45%',overflowY:'auto'}}>
      <Stack direction="row" alignItems="center" spacing={0.25} useFlexGap sx={{flexWrap:'wrap'}}>
        {([['select','Select pixels',<Select/>],['pen','Pen',<Brush/>],['erase','Eraser',<Eraser/>],['line','Line',<Line/>],['rectangle','Rectangle',<Rectangle/>],['ellipse','Ellipse',<Ellipse/>]] as const).map(([value,label,icon])=><Box key={value}><ToolButton label={label} icon={icon} onClick={()=>{flush();setTool(value);}} pressed={tool===value}/></Box>)}
        <Divider orientation="vertical" flexItem sx={{mx:0.5}}/>
        <ToolButton label="Undo drawing edit" icon={<Undo/>} onClick={()=>history()} disabled={!canUndo&&!selection}/><ToolButton label="Redo drawing edit" icon={<Redo/>} onClick={()=>history(true)} disabled={!canRedo&&!selection}/>
        <ToolButton label="Insert image" icon={<ImageIcon/>} onClick={()=>input.current?.click()}/>
        <ToolButton label="More drawing actions" icon={<MoreHoriz/>} onClick={()=>setMore(!more)} pressed={more}/>
        {focused&&<ToolButton label="Pan drawing" icon={<PanTool/>} onClick={()=>{flush();setTool('hand');}} pressed={tool==='hand'}/>}
        {onExpand&&<Button size="small" onClick={()=>{flush();onExpand();}}>Open in editor</Button>}
      </Stack>
      <Stack direction="row" alignItems="center" spacing={1} useFlexGap sx={{flexWrap:'wrap',py:0.5,minHeight:36}}>
        {tool!=='select'&&tool!=='hand'&&<>{tool!=='erase'&&<label style={{display:'flex',alignItems:'center',gap:6,fontSize:12}}>Color <input aria-label="Drawing color" type="color" value={color} onChange={e=>setColor(e.target.value)} style={{width:28,height:26,padding:0,border:0}}/></label>}<TextField label="Size" type="number" size="small" value={thickness} onChange={e=>setThickness(Math.max(1,Math.min(100,Number(e.target.value)||1)))} slotProps={{htmlInput:{min:1,max:100,'aria-label':'Brush size'}}} sx={{width:76}}/>{(tool==='rectangle'||tool==='ellipse')&&<FormControlLabel sx={{mr:0}} control={<Checkbox size="small" checked={fill} onChange={e=>setFill(e.target.checked)}/>} label="Fill"/>}</>}
        {tool==='select'&&<><Button size="small" disabled={!selection} title="Copy pixels within Dinogram" onClick={()=>copy()}>Copy</Button><Button size="small" disabled={!selection} title="Cut pixels within Dinogram" onClick={()=>copy(true)}>Cut</Button><Button size="small" disabled={!canPaste} title="Paste copied drawing pixels" onClick={()=>void insert(readPixelClipboard()!)}>Paste</Button><Button size="small" disabled={!selection} onClick={remove}>Delete pixels</Button></>}
        {selection&&<><Button size="small" variant="outlined" onClick={apply}>Apply</Button><Button size="small" onClick={cancel}>Cancel</Button><Typography variant="caption">Drag or use arrow keys to move; drag corner to resize.</Typography></>}
        {more&&<><TextField select size="small" label="Project image" slotProps={{select:{MenuProps:{className:"drawing-image-menu"}}}} value="" sx={{minWidth:150,maxWidth:220}} onChange={async e=>{try{await insert((await getAsset(project.id,e.target.value)).blob);}catch{setError('This project image is unavailable.');}}}><MenuItem value="" disabled>Choose image</MenuItem>{files.assets.filter(a=>a.kind==='image').map(a=><MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}</TextField><Button size="small" color="error" onClick={()=>{cancel();board.current?.getContext('2d')?.clearRect(0,0,board.current.width,board.current.height);commit();}}>Clear drawing</Button></>}
      </Stack>
    </Box>}
    {focused&&<Stack role="toolbar" aria-label="Drawing view" direction="row" alignItems="center" spacing={0.5} useFlexGap sx={{px:1,py:0.5,flexShrink:0,flexWrap:'wrap',borderBottom:1,borderColor:'divider',bgcolor:'background.paper'}}>
      <ToolButton label="Zoom out drawing" icon={<ZoomOut/>} onClick={()=>zoomTo(view.current.scale/1.25)}/>
      <Typography variant="body2" aria-label="Drawing zoom" sx={{minWidth:44,textAlign:'center'}}>{zoomPercent}%</Typography>
      <ToolButton label="Zoom in drawing" icon={<ZoomIn/>} onClick={()=>zoomTo(view.current.scale*1.25)}/>
      <Button size="small" onClick={()=>zoomTo(1)}>100%</Button><Button size="small" onClick={()=>zoomTo(null)}>Fit</Button>
      <Typography variant="caption" sx={{ml:1,color:'text.secondary'}} aria-label="Drawing pixel dimensions">{dimensions.width} &times; {dimensions.height} px</Typography>
      <Button size="small" sx={{ml:'auto'}} onClick={()=>{flush();setExpanding(true);}}>Expand canvas</Button>
    </Stack>}
    {error&&<Alert severity="error" onClose={()=>setError('')} sx={{flexShrink:0}}>{error}</Alert>}
    <Box ref={workspace} data-drawing-workspace sx={{flex:1,minHeight:0,minWidth:0,position:'relative',overflow:'hidden',bgcolor:focused?'#36393f':'transparent'}} onDragOver={e=>{if(selected){e.preventDefault();e.stopPropagation();}}} onDrop={async e=>{
      if(!selected)return;e.preventDefault();e.stopPropagation();const image=Array.from(e.dataTransfer.files).find(f=>f.type.startsWith('image/'));if(image){void insert(image);return;}const ref=readAssetDrag(e.dataTransfer.getData(ASSET_DRAG_TYPE),project.id);if(ref?.source==='file'){try{const asset=await getAsset(project.id,ref.id);if(asset.kind==='image')void insert(asset.blob);}catch{setError('This image is unavailable.');}}
    }}>
      <Box ref={paper} data-drawing-paper aria-hidden="true" sx={{position:'absolute',pointerEvents:'none',bgcolor:backgroundColor,
        backgroundImage:focused||selected?'conic-gradient(rgba(0,0,0,0.12) 25%, rgba(255,255,255,0.12) 0 50%, rgba(0,0,0,0.12) 0 75%, rgba(255,255,255,0.12) 0)':undefined,
        backgroundSize:'16px 16px',outline:focused?'1px solid #111':selected?'1px solid rgba(128,128,128,0.65)':undefined,boxShadow:focused?'0 0 0 2px #ddd, 0 3px 12px #0009':undefined}}/>
      <canvas ref={surface} aria-label="Drawing canvas" tabIndex={selected?0:-1} style={{position:'absolute',inset:0,display:'block',width:'100%',height:'100%',cursor:selected?(tool==='hand'?'grab':tool==='select'?'default':'crosshair'):'grab',touchAction:selected?'none':undefined}} onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}/>
    </Box>
    {expanding&&<DrawingCanvasSizeDialog width={dimensions.width} height={dimensions.height} onClose={()=>setExpanding(false)} onApply={bounds=>{
      const base=board.current;if(!base)return;const expanded=makeCanvas(bounds.width,bounds.height);expanded.getContext('2d')!.drawImage(base,bounds.x,bounds.y);board.current=expanded;view.current.zoom=null;view.current.pan={x:0,y:0};commit();refresh();
    }}/>}
    <input ref={input} hidden type="file" accept="image/*" aria-label="Insert drawing image file" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void insert(file);}}/>
  </Box>;
}
