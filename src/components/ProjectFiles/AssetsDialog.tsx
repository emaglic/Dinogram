import { createNode, selectNodes, selectContentAssets } from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";
import type { ChartNode } from "@/types/chart/nodes";
import { setEnteredGroup } from "@/state/Settings/settingsSlice";
import { flushPendingEdits } from "@/storage/pendingEdits";
import { hydrateContent } from "@/storage/contentLibrary";
import richTextFactory from "@/base/nodes/richText";
import codeFactory from "@/base/nodes/code";
import imageFactory from "@/base/nodes/image";
import videoFactory from "@/base/nodes/video";
import useViewportCenteredNode from "@/hooks/useViewportCenteredNode";
import { useMemo, useRef } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListItemText, Stack, Typography } from "@mui/material";
import useProjectFiles from "@/hooks/useProjectFiles";
import { selectProject } from "@/state/Project/projectSlice";
import { getAsset } from "@/storage/repository";
import { downloadBlob } from "@/storage/projectArchive";
import useAssetInsertion from "./useAssetInsertion";

export default function AssetsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const files = useProjectFiles();
  const dispatch=useDispatch(),store=useStore<RootState>(),center=useViewportCenteredNode();
  const contentAssets=useSelector(selectContentAssets),nodes=useSelector(selectNodes);
  const placeContent=(id:string)=>{
    flushPendingEdits();
    const asset=selectContentAssets(store.getState()).find(a=>a.id===id);if(!asset)return;
    const factories={richText:richTextFactory,code:codeFactory,image:imageFactory,video:videoFactory};
    const base=factories[asset.kind](selectNodes(store.getState()));
    const node=hydrateContent({...base,type:asset.kind,width:asset.defaults.width,height:asset.defaults.height,
      data:{...base.data,...asset.defaults.data,type:"node",label:asset.name,locked:false,visible:true,rotation:0}} as ChartNode,asset);
    dispatch(setEnteredGroup(null));dispatch(createNode(center(node)));onClose();
  };
  const project = useSelector(selectProject);
  const input = useRef<HTMLInputElement>(null);
  const usage=useMemo(()=>{
    const counts=new Map<string,number>();
    if(open)for(const node of nodes)if(node.data.contentAssetId)counts.set(node.data.contentAssetId,(counts.get(node.data.contentAssetId)??0)+1);
    return counts;
  },[nodes,open]);
  const { place, placeLink } = useAssetInsertion();
  if(!open)return null;
  return <Dialog open={open} onClose={files.busy ? undefined : onClose} fullWidth maxWidth="md">
    <DialogTitle>Project assets</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary">Documents, code, images and videos stay in this project when removed from the canvas. Place them again whenever you need them. Unplaced content is included in project exports.</Typography>
      <Typography variant="body2" sx={{ my: 1 }}>Up to 100 MB per file and 250 MB per project. Imported files remain available after removing a canvas element.</Typography>
      <Button variant="outlined" disabled={!files.active || !!files.busy} onClick={() => input.current?.click()}>Import files</Button>
      <Button disabled={!files.active || !!files.busy} onClick={() => { placeLink("image"); onClose(); }}>Add image link</Button>
      <Button disabled={!files.active || !!files.busy} onClick={() => { placeLink("video"); onClose(); }}>Add video link</Button>
      <input ref={input} type="file" multiple hidden aria-label="Import asset files" onChange={event => {
        const picked = Array.from(event.target.files ?? []); event.target.value = "";
        if (picked.length) void files.run("Importing files…", async () => { await files.importAssets(picked); });
      }} />
      {!!contentAssets.length && <>
        <Typography variant="subtitle2" sx={{mt:2}}>Documents and links</Typography>
        <Typography variant="caption" color="text.secondary">Document and code edits update every placement. Each placement keeps its own layout.</Typography>
        <List>{contentAssets.map(asset=>{const count=usage.get(asset.id)??0;return <ListItem key={asset.id} data-content-asset={asset.id} divider sx={{gap:1,flexWrap:"wrap"}}>
          <ListItemText primary={asset.name} secondary={`${asset.kind==="richText"?"Rich text":asset.kind==="code"?"Code":asset.kind==="image"?"Image link":"Video link"} - ${count} ${count===1?"placement":"placements"}`} sx={{minWidth:120,overflowWrap:"anywhere"}} />
          <Button size="small" disabled={!files.active||!!files.busy} onClick={()=>placeContent(asset.id)}>Place on canvas</Button>
        </ListItem>})}</List>
      </>}
      <Typography variant="subtitle2" sx={{mt:2}}>Imported files</Typography>
      {!files.assets.length && <Typography sx={{ my: 3 }}>No files imported yet.</Typography>}
      <List>{files.assets.map(asset => <ListItem key={asset.id} divider sx={{ gap: 1, flexWrap: "wrap" }}>
        <ListItemText primary={asset.name} secondary={`${asset.kind} · ${(asset.size / 1024 / 1024).toFixed(2)} MB`} sx={{ minWidth: 120, overflowWrap: "anywhere" }} />
        <Stack direction="row" spacing={1}>
          {asset.kind !== "attachment" && <Button size="small" onClick={() => { place(asset); onClose(); }}>Place on canvas</Button>}
          <Button size="small" onClick={() => { void files.run("Preparing file…", async () => { const file = await getAsset(project.id, asset.id); downloadBlob(file.blob, asset.name); }); }}>Download</Button>
        </Stack>
      </ListItem>)}</List>
      <Box><Typography variant="caption" color="text.secondary">Linked images, hosted videos, and embedded websites still depend on their original internet sources.</Typography></Box>
    </DialogContent>
    <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
  </Dialog>;
}
