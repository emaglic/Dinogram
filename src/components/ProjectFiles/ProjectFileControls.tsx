import { useRef } from "react";
import { Button, Stack, Typography } from "@mui/material";
import useProjectFiles from "@/hooks/useProjectFiles";

export default function ProjectFileControls() {
  const files = useProjectFiles();
  const input = useRef<HTMLInputElement>(null);
  return <Stack direction="row" alignItems="center" spacing={1} useFlexGap sx={{ flexWrap: "wrap", justifyContent: "flex-end", py: 0.5, minWidth: 0, maxWidth: "100%" }}>
    {files.active && <Typography variant="caption" role="status" sx={{ minWidth: 76 }}>{({ saved: "Saved in browser", saving: "Saving…", pending: "Unsaved changes", error: "Save failed" })[files.saveStatus]}</Typography>}
    <Button color="inherit" size="small" disabled={!!files.busy} onClick={() => files.setPickerOpen(true)}>Projects</Button>
    <Button color="inherit" size="small" disabled={!files.active || !!files.busy} onClick={() => files.setAssetsOpen(true)}>Assets</Button>
    <Button color="inherit" size="small" disabled={!!files.busy} onClick={() => input.current?.click()}>Import project</Button>
    <Button color="inherit" size="small" disabled={!!files.busy || files.pickerOpen} onClick={() => { void files.run("Exporting project…", files.exportProject); }}>Export project</Button>
    <input ref={input} type="file" accept=".dinogram" hidden aria-label="Import Dinogram project" onChange={event => {
      const file = event.target.files?.[0]; event.target.value = "";
      if (file) void files.run("Importing project…", () => files.importProject(file));
    }} />
  </Stack>;
}
