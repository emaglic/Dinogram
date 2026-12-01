import { useState } from "react";
import { Box, Typography } from "@mui/material";
import ImageIcon from "@mui/icons-material/Image";
import MovieIcon from "@mui/icons-material/Movie";
import useProjectFiles from "@/hooks/useProjectFiles";
import type { MediaKind } from "@/utils/mediaTarget";
import useMediaFill from "./useMediaFill";
import MediaButton from "./MediaButton";

export default function MediaPlaceholder({ id, kind, locked }: { id: string; kind: MediaKind; locked: boolean }) {
  const files = useProjectFiles();
  const fill = useMediaFill();
  const [over, setOver] = useState<"valid" | "invalid" | null>(null);
  const Icon = kind === "image" ? ImageIcon : MovieIcon;
  const label = kind === "image" ? "Image" : "Video";
  return <Box data-media-placeholder={id} aria-label={`Empty ${kind} element`}
    onDragOver={event => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault(); event.stopPropagation();
      const items = Array.from(event.dataTransfer.items).filter(item => item.kind === "file");
      const valid = files.active && !files.busy && !locked && items.length === 1 && (!items[0].type || items[0].type.startsWith(`${kind}/`));
      event.dataTransfer.dropEffect = valid ? "copy" : "none";
      setOver(valid ? "valid" : "invalid");
    }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(null); }}
    onDrop={event => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault(); event.stopPropagation(); setOver(null);
      const picked = Array.from(event.dataTransfer.files);
      void files.run(`Adding ${kind}…`, () => fill(id, picked));
    }}
    sx={{ width: "100%", height: "100%", minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 1, p: 1,
      bgcolor: "background.paper", color: "text.primary", outline: over ? "3px solid" : "1px dashed", outlineOffset: "-3px", outlineColor: over === "invalid" ? "error.main" : over ? "primary.main" : "divider", overflow: "hidden" }}>
    <Icon sx={{ fontSize: 32, flexShrink: 1, minHeight: 0 }} />
    <MediaButton kind={kind} button replace={file => fill(id, [file])} label={`Add ${label}`} disabled={locked} />
    <Typography variant="caption" align="center">{over === "invalid" ? `Drop one matching ${kind} file` : `Drop ${kind} here`}</Typography>
  </Box>;
}
