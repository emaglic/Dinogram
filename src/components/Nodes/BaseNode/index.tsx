import React, { useEffect, useState } from "react";
import { Handle, Position, useUpdateNodeInternals } from "@xyflow/react";
import { Box } from "@mui/material";
import NodeHeader from "./NodeHeader";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.styles";
import classes from "./index.module.css";
import { useDispatch, useSelector } from "react-redux";
import { onSelectNode, selectNodeById } from "@/state/Chart/chartSlice";
import { selectActiveKeyboardScope, selectEnteredGroup, selectKeyboardKeys, selectToolMode, setActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import type { RootState } from "@/state/store";
import type { BaseNodeData } from "@/types/chart/nodes/base";
import { localMatrix } from "@/utils/affine";
import { connectionPoint, type Side } from "@/utils/rotation";



interface Props {
  id: string;
  children: React.ReactNode;
  minWidth: number;
  minHeight: number;
  selected?: boolean;
  label: string;
  data: Pick<BaseNodeData,"rotation"|"visible"|"label"|"locked"|"baseNodeComponent"> & Partial<BaseNodeData>;
  type: string;
}
const positions = { top: Position.Top, right: Position.Right, bottom: Position.Bottom, left: Position.Left };
const sides: Side[] = ["top", "right", "bottom", "left"];

const BaseNode = ({ id, children, minWidth = 100, minHeight = 100, selected, label, data, type }: Props) => {
  const dispatch = useDispatch();

  const keyboardKeys = useSelector(selectKeyboardKeys);
  const theme = useTheme();
  const styles = Styles(theme);
  const [hovered, setHovered] = useState(false);
  const node = useSelector((state: RootState) => selectNodeById(state, id));
  const mode = useSelector(selectToolMode);
  const editorScope = useSelector(selectActiveKeyboardScope);
  const enteredGroup=useSelector(selectEnteredGroup);
  const interactive=!!node && !data.locked && node.id!==enteredGroup && (node.parentId??null)===enteredGroup;
  const updateNodeInternals = useUpdateNodeInternals();
  const rotation = data.rotation || 0;
  const width = node?.width ?? node?.measured?.width ?? minWidth;
  const height = node?.height ?? node?.measured?.height ?? minHeight;
  const render=data._render;
  const matrix=render?.matrix??(node?localMatrix({...node,position:{x:0,y:0}}):[1,0,0,1,0,0]);
  const scale=data.contentScale??{x:1,y:1};
  const transformKey=matrix.join(",");
  useEffect(() => { updateNodeInternals(id); }, [id, rotation, width, height, transformKey, updateNodeInternals]);

  return (
    <Box data-id="node-transform-root"
      sx={{ width: "100%", height: "100%", position: "relative", display: data.visible ? "block" : "none" }}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onContextMenu={() => { if (node && !node.selected) dispatch(onSelectNode({ id, keyboardKeys })); }}>
      <Box data-id="rotated-node-content" sx={{ ...styles.container(selected, data.visible), outline:selected?`1px solid ${theme.palette.primary.main}`:null, position:"absolute",width:width/scale.x,height:height/scale.y,transformOrigin:"0 0",transform: `matrix(${matrix.join(",")}) scale(${scale.x},${scale.y})` }}
        className={`${data.locked ? "nodrag" : ""} ${classes.rotatableNode}`}>
        {data.baseNodeComponent?.showHeader || type === "richText" || type === "code" || type === "web" || type === "video" || type === "drawing" ? <Box className={type === "richText" || type === "code" || type === "web" || type === "video" || type === "drawing" ? "editor-drag-handle" : undefined}
          inert={type === "drawing" && !selected} aria-hidden={type === "drawing" && !selected ? true : undefined}
          tabIndex={type === "richText" || type === "code" || type === "web" || type === "video" || type === "drawing" ? 0 : undefined} aria-label={`Move ${label}`} title={`Drag to move ${label}`}
          onPointerDownCapture={() => {
            if (type !== "richText" && type !== "code" && type !== "web" && type !== "video" && type !== "drawing") return;
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
            dispatch(setActiveKeyboardScope(null));
          }} sx={[!data.baseNodeComponent?.showHeader ? { height: 16, overflow: "hidden", cursor: "grab", flexShrink: 0, "& > div": { minHeight: 16, height: 16 }, "& svg": { fontSize: 16 } } : { cursor: "grab" },
            // Keep the artwork's layout stable when selection reveals the drag grip.
            type === "drawing" && !selected ? { visibility: "hidden" } : {}]}>
          <NodeHeader label={data.baseNodeComponent?.showHeader ? label : ""} />
        </Box> : null}
        <Box sx={{ overflow: "hidden", display: "flex", width: "100%", height: "100%", minHeight: 0, flex: "1 1 0" }}>{children}</Box>
      </Box>
      {sides.flatMap((side) => {
        const anchor = connectionPoint(width, height, 0, side);
        const x=matrix[0]*anchor.x+matrix[2]*anchor.y+matrix[4], y=matrix[1]*anchor.x+matrix[3]*anchor.y+matrix[5];
        const normal=side==="top"?[0,-1]:side==="bottom"?[0,1]:side==="left"?[-1,0]:[1,0];
        const nx=matrix[3]*normal[0]-matrix[1]*normal[1],ny=-matrix[2]*normal[0]+matrix[0]*normal[1];
        const direction=Math.abs(nx)>Math.abs(ny)?(nx>0?"right":"left"):(ny>0?"bottom":"top");
        return (["target", "source"] as const).map((type) => <Handle
          key={`${side}-${type}`} id={`${side}-handle-${type}`} type={type} position={positions[direction]}
          className={`${classes.handle} ${hovered && interactive && mode === "select" ? "" : classes.handleHidden}`}
          isConnectable={interactive && mode === "select" && !data.locked && !editorScope}
          style={{ left: x, top: y, right: "auto", bottom: "auto", transform: "translate(-50%, -50%)" }} />);
      })}
    </Box>
  );
};
export default BaseNode;
