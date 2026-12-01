import { useRef } from "react";
import { useSelector } from "react-redux";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListItemText, Stack, Typography } from "@mui/material";
import useProjectFiles from "@/hooks/useProjectFiles";
import { selectProject } from "@/state/Project/projectSlice";
import { getAsset } from "@/storage/repository";
import { downloadBlob } from "@/storage/projectArchive";
import useAssetInsertion from "./useAssetInsertion";

export default function AssetsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const files = useProjectFiles();
  const project = useSelector(selectProject);
  const input = useRef<HTMLInputElement>(null);
  const { place, placeLink } = useAssetInsertion();
  return <Dialog open={open} onClose={files.busy ? undefined : onClose} fullWidth maxWidth="md">
    <DialogTitle>Project assets</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary">Images and supported videos can be placed on the canvas. Other files are kept as downloadable attachments. Every file is included when you export this project.</Typography>
      <Typography variant="body2" sx={{ my: 1 }}>Up to 100 MB per file and 250 MB per project. Files stay available for undo after removing a canvas element.</Typography>
      <Button variant="outlined" disabled={!files.active || !!files.busy} onClick={() => input.current?.click()}>Import files</Button>
      <Button disabled={!files.active || !!files.busy} onClick={() => { placeLink("image"); onClose(); }}>Add image link</Button>
      <Button disabled={!files.active || !!files.busy} onClick={() => { placeLink("video"); onClose(); }}>Add video link</Button>
      <input ref={input} type="file" multiple hidden aria-label="Import asset files" onChange={event => {
        const picked = Array.from(event.target.files ?? []); event.target.value = "";
        if (picked.length) void files.run("Importing files…", async () => { await files.importAssets(picked); });
      }} />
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
