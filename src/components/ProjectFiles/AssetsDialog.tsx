import { selectContentAssets, selectNodes } from "@/state/Chart/chartSlice";
import AssetThumbnail, { AssetTypeIcon } from "./AssetThumbnail";
import useAssetActions from "./useAssetActions";
import { useMemo, useRef } from "react";
import { useSelector } from "react-redux";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListItemText, Stack, Typography } from "@mui/material";
import useProjectFiles from "@/hooks/useProjectFiles";

export default function AssetsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const files = useProjectFiles();
  const contentAssets=useSelector(selectContentAssets),nodes=useSelector(selectNodes);
  const {newDocument,placeContent,placeFile:place,placeLink,download}=useAssetActions();
  const input = useRef<HTMLInputElement>(null);
  const usage=useMemo(()=>{
    const counts=new Map<string,number>();
    if(open)for(const node of nodes)if(node.data.contentAssetId)counts.set(node.data.contentAssetId,(counts.get(node.data.contentAssetId)??0)+1);
    return counts;
  },[nodes,open]);
  if(!open)return null;
  return <Dialog open={open} onClose={files.busy ? undefined : onClose} fullWidth maxWidth="md">
    <DialogTitle>Project assets</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary">Documents, code, drawings, images and videos stay in this project when removed from the canvas. Place them again whenever you need them. Unplaced content is included in project exports.</Typography>
      <Typography variant="body2" sx={{ my: 1 }}>Up to 100 MB per file and 250 MB per project. Imported files remain available after removing a canvas element.</Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap:"wrap", my:2}}>
        <Button variant="contained" data-new-document="richText" disabled={!files.active || !!files.busy} onClick={() => newDocument("richText")}>New document</Button>
        <Button variant="outlined" data-new-document="code" disabled={!files.active || !!files.busy} onClick={() => newDocument("code")}>New code</Button>
        <Button variant="outlined" data-new-document="drawing" disabled={!files.active || !!files.busy} onClick={() => newDocument("drawing")}>New drawing</Button>
      </Stack>
      <Button variant="outlined" disabled={!files.active || !!files.busy} onClick={() => input.current?.click()}>Import files</Button>
      <Button disabled={!files.active || !!files.busy} onClick={() => { placeLink("image"); onClose(); }}>Add image link</Button>
      <Button disabled={!files.active || !!files.busy} onClick={() => { placeLink("video"); onClose(); }}>Add video link</Button>
      <input ref={input} type="file" multiple hidden aria-label="Import asset files" onChange={event => {
        const picked = Array.from(event.target.files ?? []); event.target.value = "";
        if (picked.length) void files.run("Importing filesâ€¦", async () => { await files.importAssets(picked); });
      }} />
      {!!contentAssets.length && <>
        <Typography variant="subtitle2" sx={{mt:2}}>Documents, drawings and links</Typography>
        <Typography variant="caption" color="text.secondary">Document, code and drawing edits update every placement. Each placement keeps its own layout.</Typography>
        <List>{contentAssets.map(asset=>{const count=usage.get(asset.id)??0;return <ListItem key={asset.id} data-content-asset={asset.id} divider sx={{gap:1.5,flexWrap:"wrap",py:1.5}}>
          <Stack direction="row" alignItems="center" spacing={1.5} sx={{flex:"1 1 200px",minWidth:0}}>
          <AssetTypeIcon kind={asset.kind} />
          <ListItemText primary={asset.name} secondary={`${asset.kind==="richText"?"Rich text":asset.kind==="code"?"Code":asset.kind==="drawing"?"Drawing":asset.kind==="image"?"Image link":"Video link"} - ${count} ${count===1?"placement":"placements"}`} sx={{minWidth:0,my:0,overflowWrap:"anywhere"}} />
          </Stack>
          <Stack direction="row" spacing={0.5} useFlexGap sx={{flexWrap:"wrap"}}>
          {(asset.kind === "richText" || asset.kind === "code" || asset.kind === "drawing") && <Button size="small" aria-label={`Edit ${asset.name}`} disabled={!files.active||!!files.busy} onClick={() => files.openAssetEditor(asset.id, "assets")}>Edit</Button>}
          <Button size="small" aria-label={`Place on canvas: ${asset.name}`} disabled={!files.active||!!files.busy} onClick={()=>{placeContent(asset.id);onClose();}}>Place on canvas</Button>
          </Stack>
        </ListItem>})}</List>
      </>}
      <Typography variant="subtitle2" sx={{mt:2}}>Imported files</Typography>
      {!files.assets.length && <Typography sx={{ my: 3 }}>No files imported yet.</Typography>}
      <List>{files.assets.map(asset => <ListItem key={asset.id} data-file-asset={asset.id} divider sx={{ gap: 1.5, flexWrap: "wrap", py:1.5 }}>
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{flex:"1 1 200px",minWidth:0}}>
          <AssetThumbnail asset={asset} />
        <ListItemText primary={asset.name} secondary={`${asset.kind} Â· ${(asset.size / 1024 / 1024).toFixed(2)} MB`} sx={{ minWidth:0, my:0, overflowWrap:"anywhere" }} />
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap:"wrap"}}>
          {asset.kind !== "attachment" && <Button size="small" aria-label={`Place on canvas: ${asset.name}`} onClick={() => { place(asset); onClose(); }}>Place on canvas</Button>}
          <Button size="small" aria-label={`Download ${asset.name}`} onClick={() => download(asset.id,asset.name)}>Download</Button>
        </Stack>
      </ListItem>)}</List>
      <Box><Typography variant="caption" color="text.secondary">Linked images, hosted videos, and embedded websites still depend on their original internet sources.</Typography></Box>
    </DialogContent>
    <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
  </Dialog>;
}
