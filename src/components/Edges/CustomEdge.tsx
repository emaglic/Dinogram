import {
  EdgeLabelRenderer,
  EdgeProps,
  getBezierPath,
  getSimpleBezierPath,
  getSmoothStepPath,
  getStraightPath
} from "@xyflow/react";
import { useTheme } from "@mui/material/styles";

// ["Straight", "Bezier", "Simple Bezier", "Smooth Step"],

type Props = EdgeProps & { data: import("@/types/chart/edges").ChartEdge["data"] };

const getPathMethod = (type: string) => {
  const path = {
    bezier: getBezierPath,
    simpleBezier: getSimpleBezierPath,
    smoothStep: getSmoothStepPath,
    straight: getStraightPath,
  };
  return path[type as keyof typeof path];
};

const CustomEdge = (props: Props) => {
  const theme = useTheme();

  const pathMethod = getPathMethod(props.data.pathType);

  const {
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    style = {},
    markerEnd,
    data,
    selected,
  } = props;

  const [edgePath] = pathMethod({
    sourceX,
    sourceY,
    targetX,
    targetY,
  });

  return (
    <>
      {selected ? (
        <path
          d={edgePath}
          fill="none"
          stroke={theme.palette.primary.main}
          strokeWidth={data.stroke.width + 8} // Slightly thicker than the main stroke
          style={{ position: "absolute" }}
        />
      ) : null}

      <path
        id={id}
        d={edgePath}
        fill="none"
        stroke={data.stroke.color}
        strokeWidth={data.stroke.width} // Change the thickness here
        style={{
          ...style,
          opacity: data.stroke.opacity / 100,
          display: props.data.visible ? "block" : "none",
        }}
        markerEnd={markerEnd}
      />
      <EdgeLabelRenderer>
        <></>
      </EdgeLabelRenderer>
    </>
  );
};

export default CustomEdge;
