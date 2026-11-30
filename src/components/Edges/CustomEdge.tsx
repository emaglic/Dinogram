import {
  EdgeLabelRenderer,
  EdgeProps,
  getBezierPath,
  getSimpleBezierPath,
  getSmoothStepPath,
  getStraightPath,
  useInternalNode,
  type InternalNode,
} from "@xyflow/react";
import { useTheme } from "@mui/material/styles";

// ["Straight", "Bezier", "Simple Bezier", "Smooth Step"],

type Props = EdgeProps & { data: import("@/types/chart/edges").ChartEdge["data"] };

const handleCenter = (
  node: InternalNode | undefined, kind: "source" | "target", id: string | null | undefined,
  fallback: { x: number; y: number }
) => {
  const handles = node?.internals.handleBounds?.[kind];
  const handle = id ? handles?.find((item) => item.id === id) : handles?.[0];
  return node && handle ? {
    x: node.internals.positionAbsolute.x + handle.x + handle.width / 2,
    y: node.internals.positionAbsolute.y + handle.y + handle.height / 2,
  } : fallback;
};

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
  const sourceNode = useInternalNode(props.source);
  const targetNode = useInternalNode(props.target);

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

  // React Flow normally attaches to the outside of the handle hit area; its center
  // lies on the actual element boundary, including at nonzero rotation.
  const source = handleCenter(sourceNode, "source", props.sourceHandleId, { x: sourceX, y: sourceY });
  const target = handleCenter(targetNode, "target", props.targetHandleId, { x: targetX, y: targetY });
  const [edgePath] = pathMethod({
    sourceX: source.x, sourceY: source.y,
    targetX: target.x, targetY: target.y,
    sourcePosition: props.sourcePosition,
    targetPosition: props.targetPosition,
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
