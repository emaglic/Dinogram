import { useId, useState } from "react";
import { Box, InputLabel, MenuItem, Select, OutlinedInput, InputAdornment, FormHelperText, useTheme } from "@mui/material";
import { withJsonFormsControlProps } from "@jsonforms/react";
import type { ControlProps } from "@jsonforms/core";
import { useSelector } from "react-redux";
import { selectSelectedNodes } from "@/state/Chart/chartSlice";
import { measureText, parseFontSize, textElement } from "@/utils/textSizing";
import type factory from "@/base/nodes/text";

type TextData = ReturnType<typeof factory>["data"]["text"];
function TextSizeControl({visible, enabled, handleChange}: ControlProps) {
  const node=useSelector(selectSelectedNodes)[0], theme=useTheme(), id=useId();
  const [draft,setDraft]=useState<string|null>(null), [error,setError]=useState(false);
  if (!visible || node?.type !== "text") return null;
  const text=node.data.text as TextData;
  const rootPx=parseFloat(getComputedStyle(document.documentElement).fontSize);
  const preset=text.size === "custom" ? text.preset || "body1" : text.size;
  const presetPx=parseFontSize(String(theme.typography[preset].fontSize),rootPx,rootPx) ?? 16;
  const actual=text.fontSize ?? (textElement(node.id) ? parseFloat(getComputedStyle(textElement(node.id)!).fontSize) : presetPx);
  const selectedPreset = text.size;
  const save=(size:TextData["size"], px:number) => {
    const border=2*((node.data.stroke as {width?:number})?.width ?? 0);
    const scale=node.data.contentScale ?? {x:1,y:1};
    const measured=measureText(node.id,Math.max(1,node.width/scale.x-border-2),Infinity,px,theme.typography[size === "custom" ? preset : size]);
    const width = measured ? Math.max(10,(Math.ceil(measured.naturalWidth)+border+2)*scale.x) : node.width;
    const height = measured ? Math.max(10,(Math.ceil(measured.naturalHeight)+border+2)*scale.y) : node.height;
    // Fit both axes, including shrinking excess space, in the typography history entry.
    handleChange("", {...node, width, height, measured:{width,height}, data:{...node.data,text:{...text,size,preset:size === "custom" ? preset : size,fontSize:px}}});
    setDraft(null); setError(false);
  };
  const commit=()=>{
    if(draft === null) return;
    const px=parseFontSize(draft,rootPx,rootPx);
    if(px === null){setError(true);return;}
    save("custom",px);
  };
  return <Box sx={{mb:1,minWidth:0}}>
    <Box sx={{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:1,alignItems:"start"}}>
      <Box sx={{minWidth:0}}><InputLabel id={`${id}-style-label`} htmlFor={`${id}-style`} sx={{fontSize:"0.875rem"}}>Preset</InputLabel>
        <Select id={`${id}-style`} labelId={`${id}-style-label`} fullWidth size="small" disabled={!enabled} value={selectedPreset}
          onChange={e=>{const size=e.target.value as TextData["size"];save(size,size === "custom" ? actual : parseFontSize(String(theme.typography[size].fontSize),rootPx,rootPx) ?? 16);}}>
          {Object.keys(theme.typography).filter(key=>["h1","h2","h3","h4","h5","h6","subtitle1","subtitle2","body1","body2","button","caption","overline"].includes(key)).map(key=><MenuItem key={key} value={key}>{key}</MenuItem>)}
          <MenuItem value="custom">Custom</MenuItem>
        </Select>
      </Box>
      {<Box sx={{minWidth:0}}><InputLabel htmlFor={`${id}-px`} sx={{fontSize:"0.875rem"}}>Font Size</InputLabel>
        <OutlinedInput id={`${id}-px`} fullWidth size="small" disabled={!enabled} value={draft ?? String(Math.round(actual*100)/100)} error={error}
          endAdornment={<InputAdornment position="end">px</InputAdornment>}
          inputProps={{"aria-describedby":`${id}-help`}}
          onChange={e=>{setDraft(e.target.value);setError(false);}} onBlur={commit}
          onKeyDown={e=>{if(e.key === "Enter"){e.preventDefault();commit();}if(e.key === "Escape"){setDraft(null);setError(false);}}} />
      </Box>}
    </Box>
    {<FormHelperText id={`${id}-help`} error={error} sx={{mx:0}}>{error ? "Enter 0.1-4096 px, or an equivalent pt, rem or em value." : `Accepts pt, rem and em. 1rem / 1em = ${rootPx}px.`}</FormHelperText>}
  </Box>;
}
const ConnectedTextSizeControl = withJsonFormsControlProps(TextSizeControl);
export default ConnectedTextSizeControl;
