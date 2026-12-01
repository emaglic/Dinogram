import type { CanvasNodeProps } from '@/types/chart/nodes/props';
import type factory from '@/base/nodes/video';
import ReactPlayer from "react-player";
import BaseNode from "@/components/Nodes/BaseNode";
import { Box, Typography } from "@mui/material";
import hexToRgba from "@/utils/hexToRgba";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import shapeMap from "@/map/shape-map";
import { useSelector } from "react-redux";
import { selectIsDragging } from "@/state/Settings/settingsSlice";
import useAssetSource from "@/hooks/useAssetSource";
import MediaPlaceholder from "@/components/ProjectFiles/MediaPlaceholder";

// React Player 2 exposes a nested default under native CommonJS interop.
const Player: typeof ReactPlayer = typeof ReactPlayer === "function"
  ? ReactPlayer
  : Reflect.get(ReactPlayer, "default");

const minWidth = 10;
const minHeight = 10;

const ImageNode = ({ id, selected, type, data }: CanvasNodeProps<ReturnType<typeof factory>["data"]>) => {
  const theme = useTheme();
  const styles = Styles();
  const source = useAssetSource(data.video.src, data.video.assetId);

  const isDragging = useSelector(selectIsDragging);

  const Icon = shapeMap["movie"].icon;

  return (
    <BaseNode
      id={id}
      type={type}
      data={data}
      label={data.label}
      selected={selected}
      minWidth={minWidth}
      minHeight={minHeight}
    >
      <Box
        className={isDragging ? undefined : "nodrag"}
        sx={{
          ...styles.container,
          backgroundColor: !source.url
            ? theme.palette.getContrastText(theme.palette.background.default)
            : theme.palette.background.default,
          border: `${data.stroke.width}px solid ${hexToRgba(
            data.stroke.color,
            data.stroke.opacity / 100
          )}`,
        }}
      >
        <Box sx={styles.videoContainer}>
          {source.url ? data.video.assetId && !data.video.src
            ? <video src={source.url} controls preload="metadata" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            : <Player url={source.url} controls style={styles.video} /> : null}
          {!data.video.src && !data.video.assetId ? <MediaPlaceholder id={id} kind="video" locked={data.locked} /> : !source.url ? (
            <Box
              sx={{
                ...styles.noSource,
                color: theme.palette.getContrastText(
                  theme.palette.text.primary
                ),
              }}
            >
              <Icon sx={{ width: "35%", height: "35%" }} />
              <Typography variant="body2">{source.error || (data.video.assetId ? "Loading video…" : "Choose a file or video link")}</Typography>
            </Box>
          ) : null}
        </Box>
      </Box>
    </BaseNode>
  );
};

export default ImageNode;
