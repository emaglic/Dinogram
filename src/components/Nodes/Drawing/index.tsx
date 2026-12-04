import { useCallback } from "react";
import type { CanvasNodeProps } from '@/types/chart/nodes/props';
import type factory from '@/base/nodes/drawing';
import { useDispatch, useSelector } from "react-redux";
import { Box, Checkbox, FormControlLabel, Stack, Typography } from "@mui/material";
import BaseNode from "../BaseNode";
import useNodeInteraction from "@/hooks/useNodeInteraction";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";
import Brush from "@mui/icons-material/Brush";
import { selectContentAssets, selectContentHistory, updateDrawingAssetBackground, updateContentAsset, undoContentAsset, redoContentAsset, updateNodeData } from "@/state/Chart/chartSlice";
import FreehandCanvas from "./FreehandCanvas";
import useProjectFiles from "@/hooks/useProjectFiles";
import hexToRgba from "@/utils/hexToRgba";

export function DrawingEditor({assetId,nodeId,image,selected,focused=false,background}: {assetId?:string;nodeId?:string;image?:string|null;selected:boolean;focused?:boolean;background?:string}) {
  const dispatch=useDispatch(),files=useProjectFiles();
  const asset=useSelector(selectContentAssets).find(a=>a.id===assetId);
  const appearance=asset?.defaults.data.drawing as {displayBackgroundColor?:boolean;backgroundColor?:string}|undefined;
  const history=useSelector(selectContentHistory).find(h=>h.id===assetId);
  const change=useCallback((content:string)=>{if(assetId)dispatch(updateContentAsset({id:assetId,content}));else if(nodeId)dispatch(updateNodeData({id:nodeId,data:{drawing:{base64:content}}}));},[assetId,nodeId,dispatch]);
  const editor=<FreehandCanvas backgroundColor={background??(appearance?.displayBackgroundColor===false?'transparent':appearance?.backgroundColor)} selected={selected} focused={focused} imageBase64={image}
    onChange={change}
    canUndo={!!history?.past.length} canRedo={!!history?.future.length}
    onUndo={()=>{if(assetId)dispatch(undoContentAsset(assetId));}} onRedo={()=>{if(assetId)dispatch(redoContentAsset(assetId));}}
    onExpand={!focused&&assetId?()=>files.openAssetEditor(assetId,'canvas',nodeId):undefined}/>;
  if(!focused||!asset)return editor;
  return <Box sx={{height:'100%',width:'100%',minHeight:0,display:'flex',flexDirection:'column'}}>
    <Stack role="group" aria-label="Drawing background" direction="row" spacing={1.5} alignItems="center" useFlexGap
      sx={{px:1.5,py:0.5,flexWrap:'wrap',flexShrink:0,bgcolor:'background.paper',borderBottom:1,borderColor:'divider'}}>
      <Typography variant="body2">Background</Typography>
      <input type="color" aria-label="Drawing background color" value={appearance?.backgroundColor??'#ffffff'}
        onChange={event=>dispatch(updateDrawingAssetBackground({id:asset.id,backgroundColor:event.target.value}))}
        style={{width:32,height:28,padding:0,border:0,cursor:'pointer'}}/>
      <FormControlLabel sx={{mr:0}} label="Visible" control={<Checkbox size="small" checked={appearance?.displayBackgroundColor!==false}
        inputProps={{'aria-label':'Drawing background visible'}} onChange={event=>dispatch(updateDrawingAssetBackground({id:asset.id,displayBackgroundColor:event.target.checked}))}/>}/>
      <Typography variant="caption" color="text.secondary">Shared by all placements</Typography>
    </Stack>
    <Box sx={{flex:1,minHeight:0}}>{editor}</Box>
  </Box>;
}

const DrawingNode = ({ selected = false, type, data, id }: CanvasNodeProps<ReturnType<typeof factory>["data"] & {contentAssetId?:string}>) => {
  const {container,eligible,interactive,dragging,start,stop} = useNodeInteraction(id,selected,'drawing');


  return (
    <BaseNode
      id={id}
      type={type}
      data={data}
      label={data.label}
      selected={selected}
      minWidth={200}
      minHeight={200}
    >
      <Box ref={container}
        sx={{
          backgroundColor: data.drawing.displayBackgroundColor
            ? data.drawing.backgroundColor
            : "transparent",
          boxSizing: "border-box",
          width: "100%",
          height: "100%",
          overflowY: "hidden",
          display: "flex",
          position: "relative",
          border: `${data.stroke.width}px solid ${hexToRgba(
            data.stroke.color,
            data.stroke.opacity / 100
          )}`,
        }}
      >
        <EmbeddedEditorFrame editorId={id} selected={eligible} isEditing={interactive}
          isDragging={dragging} keyboardScope="drawing" editTooltip="Edit drawing" stopTooltip="Stop editing drawing"
          inactiveTooltip="Double-click to edit drawing" startIcon={<Brush fontSize="small" />}
          onStartEditing={start} onStopEditing={() => stop(true)} sx={{cursor:interactive?'default':'grab'}}>
        <DrawingEditor background={data.drawing.displayBackgroundColor?data.drawing.backgroundColor:'transparent'} selected={interactive} assetId={data.contentAssetId} nodeId={id} image={data.drawing.base64}/>
        </EmbeddedEditorFrame>
      </Box>
    </BaseNode>
  );
};

export default DrawingNode;
