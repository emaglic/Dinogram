import { useRef } from "react";
import { Button, Box, Tooltip } from "@mui/material";
import ImageIcon from "@mui/icons-material/Image";
import MovieIcon from "@mui/icons-material/Movie";
import useProjectFiles from "@/hooks/useProjectFiles";
import useAssetInsertion from "./useAssetInsertion";

export default function MediaButton({ kind, button = false, replace, label: customLabel, disabled = false }: { kind: "image" | "video"; button?: boolean; replace?: (file: File) => Promise<void>; label?: string; disabled?: boolean }) {
  const files = useProjectFiles();
  const { importAndPlace } = useAssetInsertion();
  const input = useRef<HTMLInputElement>(null);
  const Icon = kind === "image" ? ImageIcon : MovieIcon;
  const label = customLabel ?? `${replace ? "Replace" : "Import"} ${kind}`;
  return <>
    {button ? <Button className="nodrag nopan" variant="outlined" size="small" disabled={disabled || !files.active || !!files.busy}
      onKeyDown={event => { if (event.key === "Enter" || event.key === " ") event.stopPropagation(); }}
      onClick={event => { event.stopPropagation(); input.current?.click(); }}>{customLabel ?? `${label} file`}</Button>
      : <Tooltip title={label} placement="right"><span><Box component="button" aria-label={label} disabled={!files.active || !!files.busy}
          onClick={() => input.current?.click()} sx={{ border: 0, p: 0, bgcolor: "transparent", color: "inherit", display: "flex", cursor: "pointer", "&:disabled": { opacity: 0.4 } }}><Icon /></Box></span></Tooltip>}
    <input type="file" ref={input} accept={kind === "image" ? "image/*" : "video/mp4,video/webm,video/ogg"} multiple={!replace} hidden aria-label={`${label} files`}
      onChange={event => {
        const picked = Array.from(event.target.files ?? []); event.target.value = "";
        if (picked.length) void files.run(`Importing ${kind}…`, async () => { if (replace) await replace(picked[0]); else await importAndPlace(picked); });
      }} />
  </>;
}
