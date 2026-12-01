import { Box, Typography } from "@mui/material";
import { useDispatch } from "react-redux";
import type { ChartNode } from "@/types/chart/nodes";
import { updateNodeData } from "@/state/Chart/chartSlice";
import useProjectFiles from "@/hooks/useProjectFiles";
import MediaButton from "./MediaButton";

export default function MediaProperties({ node }: { node: ChartNode }) {
  const files = useProjectFiles();
  const dispatch = useDispatch();
  if (node.type !== "image" && node.type !== "video") return null;
  const kind = node.type;
  const data = node.data[kind];
  if (!data || typeof data !== "object") return null;
  const media = data as { src: string; assetId?: string };
  const asset = files.assets.find(asset => asset.id === media.assetId);
  return <Box sx={{ px: 1, py: 2 }}>
    <Typography variant="body2" sx={{ mb: 1, overflowWrap: "anywhere" }}>{media.src ? "Using an internet link" : asset ? `File: ${asset.name}` : "Choose a local file or enter a Source link below."}</Typography>
    <MediaButton kind={kind} button replace={async file => {
      const [added] = await files.importAssets([file]);
      if (added.kind !== kind) throw new Error(`This file cannot be previewed as ${kind} in this browser. It is available in Assets as an attachment.`);
      dispatch(updateNodeData({ id: node.id, data: { [kind]: { ...media, src: "", assetId: added.id } } }));
    }} />
    {asset && !media.src && <Typography variant="caption" display="block" sx={{ mt: 1 }}>The Source field below is optional. Enter a link to use it instead of this file.</Typography>}
  </Box>;
}
