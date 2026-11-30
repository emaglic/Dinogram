import type { CanvasNodeProps } from '@/types/chart/nodes/props';
import type factory from '@/base/nodes/shape';
import { Box } from "@mui/material";
import BaseNode from "@/components/Nodes/BaseNode";
import Styles from "./index.styles";
import ShapeSVG from "./ShapeSVG";
import shapeMap from "@/map/shape-map";
import hexToRgba from "@/utils/hexToRgba";

const minWidth = 25;
const minHeight = 25;

const ShapeNode = ({ id, selected, type, data }: CanvasNodeProps<ReturnType<typeof factory>["data"]>) => {
  const styles = Styles();

  return (
    <>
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
            ...styles.container,
            minWidth: `${minWidth}px`,
            minHeight: `${minHeight}px`,
            border: `${data.stroke.width}px solid ${hexToRgba(
              data.stroke.color,
              data.stroke.opacity / 100
            )}`,
          }}
        >
          <ShapeSVG
            component={shapeMap[data.iconKey].icon}
            width={"100%"}
            height={"100%"}
            fill={data.fill}
            // stroke={data.stroke}
          />
          {data.showLabel && <Box sx={styles.text}>{data.label}</Box>}
        </Box>
      </BaseNode>
    </>
  );
};

export default ShapeNode;
