import type { CanvasNodeProps } from '@/types/chart/nodes/props';
import type factory from '@/base/nodes/image';
import BaseNode from "@/components/Nodes/BaseNode";
import { Box, Typography } from "@mui/material";
import hexToRgba from "@/utils/hexToRgba";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import shapeMap from "@/map/shape-map";
import useAssetSource from "@/hooks/useAssetSource";
import MediaPlaceholder from "@/components/ProjectFiles/MediaPlaceholder";
import { useEffect } from 'react';
import useMediaStatus from '@/hooks/useMediaStatus';

const minWidth = 10;
const minHeight = 10;

const ImageNode = ({ id, selected, type, data }: CanvasNodeProps<ReturnType<typeof factory>["data"]>) => {
  const theme = useTheme();
  const styles = Styles();
  const {state,error,attempt,ready,fail} = useMediaStatus(id,data.image.src,data.image.assetId);
  const source = useAssetSource(data.image.src, data.image.assetId,attempt);
  useEffect(() => {
    if (source.error) { fail(`${source.error} Choose another file or retry.`);return; }
    if (!source.url) return;
    let disposed=false;
    const image=new Image();
    image.onload=()=>{if(!disposed)ready();};
    image.onerror=()=>{if(!disposed)fail('Could not load this image. Check the link or choose another file.');};
    image.src=source.url;
    return ()=>{disposed=true;image.onload=null;image.onerror=null;};
  },[source.url,source.error,attempt,ready,fail]);

  const Icon = shapeMap["image"].icon;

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
        sx={{
          backgroundColor: !source.url
            ? theme.palette.getContrastText(theme.palette.background.default)
            : theme.palette.background.default,
          backgroundImage: source.url && state !== 'error' ? `url(${JSON.stringify(source.url)})` : undefined,
          backgroundSize: data.image.size,
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          width: "100%",
          height: "100%",
          border: `${data.stroke.width}px solid ${hexToRgba(
            data.stroke.color,
            data.stroke.opacity / 100
          )}`,
        }}
      >
        {!data.image.src && !data.image.assetId ? <MediaPlaceholder id={id} kind="image" locked={data.locked} /> : !source.url || state === 'error' ? (
          <Box
            sx={{
              ...styles.noSource,
              color: theme.palette.text.primary,
            }}
          >
            <Icon sx={{ width: "35%", height: "35%" }} />
            <Typography variant="body2" color={state === 'error' ? 'error' : 'text.primary'}>{error || source.error || 'Loading image...'}</Typography>
          </Box>
        ) : null}
      </Box>
    </BaseNode>
  );
};

export default ImageNode;
