import { Box, Typography } from "@mui/material";
import type { ChartNode } from "@/types/chart/nodes";
import useProjectFiles from "@/hooks/useProjectFiles";
import MediaButton from "./MediaButton";
import useMediaFill from "./useMediaFill";
import { emptyMediaKind } from "@/utils/mediaTarget";

export default function MediaProperties({ node }: { node: ChartNode }) {
  const files = useProjectFiles();
  const fill = useMediaFill();
  if (node.type !== "image" && node.type !== "video") return null;
  const kind = node.type;
  const data = node.data[kind];
  if (!data || typeof data !== "object") return null;
  const media = data as { src: string; assetId?: string };
  const asset = files.assets.find(asset => asset.id === media.assetId);
  return <Box sx={{ px: 1, py: 2 }}>
    <Typography variant="body2" sx={{ mb: 1, overflowWrap: "anywhere" }}>{media.src ? "Using an internet link" : asset ? `File: ${asset.name}` : "Choose a local file or enter a Source link below."}</Typography>
    <MediaButton kind={kind} button label={emptyMediaKind(node) ? kind === "image" ? "Add Image" : "Add Video" : undefined}
      disabled={node.data.locked || !node.data.visible} replace={file => fill(node.id, [file], { replace: true })} />
    {asset && !media.src && <Typography variant="caption" display="block" sx={{ mt: 1 }}>The Source field below is optional. Enter a link to use it instead of this file.</Typography>}
  </Box>;
}
