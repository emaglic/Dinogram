import type { CanvasNodeProps } from '@/types/chart/nodes/props';
import type factory from '@/base/nodes/video';
import ReactPlayer from "react-player";
import BaseNode from "@/components/Nodes/BaseNode";
import { Box, Typography } from "@mui/material";
import hexToRgba from "@/utils/hexToRgba";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import shapeMap from "@/map/shape-map";
import PlayArrow from "@mui/icons-material/PlayArrow";
import EmbeddedEditorFrame from "../EmbeddedEditorFrame";
import useNodeInteraction from "@/hooks/useNodeInteraction";
import useAssetSource from "@/hooks/useAssetSource";
import MediaPlaceholder from "@/components/ProjectFiles/MediaPlaceholder";
import { useEffect } from 'react';
import useMediaStatus from '@/hooks/useMediaStatus';

// React Player 2 exposes a nested default under native CommonJS interop.
const Player: typeof ReactPlayer = typeof ReactPlayer === "function"
  ? ReactPlayer
  : Reflect.get(ReactPlayer, "default");

const minWidth = 10;
const minHeight = 10;

const VideoNode = ({ id, selected = false, type, data }: CanvasNodeProps<ReturnType<typeof factory>["data"]>) => {
  const theme = useTheme();
  const styles = Styles();
  const {state,error,attempt,ready,fail} = useMediaStatus(id,data.video.src,data.video.assetId);
  const source = useAssetSource(data.video.src, data.video.assetId,attempt);
  useEffect(()=>{if(source.error)fail(`${source.error} Choose another file or retry.`);},[source.error,fail]);

  const {container,eligible,interactive,dragging,start,stop} = useNodeInteraction(id,selected,'video',source.url ?? '');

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
      <Box ref={container}
        className={source.url ? undefined : "editor-drag-handle nopan"}
        sx={{
          ...styles.container,
          position: 'relative',
          backgroundColor: !source.url
            ? theme.palette.getContrastText(theme.palette.background.default)
            : theme.palette.background.default,
          border: `${data.stroke.width}px solid ${hexToRgba(
            data.stroke.color,
            data.stroke.opacity / 100
          )}`,
        }}
      >
        {source.url ? <EmbeddedEditorFrame editorId={id} selected={eligible}
          isDragging={dragging} isEditing={interactive} keyboardScope="video"
          editTooltip="Interact with video" stopTooltip="Stop interacting with video" inactiveTooltip="Double-click to interact with video"
          startIcon={<PlayArrow fontSize="small" />} onStartEditing={start} onStopEditing={() => stop(true)}
          sx={{cursor:interactive?'default':'grab'}}>
          <Box sx={styles.videoContainer}>
          {data.video.assetId && !data.video.src
            ? <video key={attempt} src={source.url} controls preload="metadata" onLoadedData={ready}
                onError={()=>fail('Could not load this video. Check the link or choose another file.')}
                style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            : <Player key={attempt} url={source.url} controls style={styles.video} onReady={ready}
                onError={()=>fail('Could not load this video. Check the link or choose another file.')} />}
          </Box>
        </EmbeddedEditorFrame> : <Box sx={styles.videoContainer}>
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
        </Box>}
        {state === 'error' && source.url && <Box sx={{position:'absolute',bottom:0,left:0,right:0,p:1,bgcolor:'background.paper',pointerEvents:'none'}}>
          <Typography variant="body2" color="error">{error}</Typography>
        </Box>}
      </Box>
    </BaseNode>
  );
};

export default VideoNode;
