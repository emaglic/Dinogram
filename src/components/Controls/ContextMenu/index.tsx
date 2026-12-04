import MenuList from "@mui/material/MenuList";
import MenuItem from "@mui/material/MenuItem";
import ListItemText from "@mui/material/ListItemText";
import ListItemIcon from "@mui/material/ListItemIcon";
import OpenInFull from "@mui/icons-material/OpenInFull";
import DeleteIcon from "@mui/icons-material/Delete";
import ControlPointDuplicateIcon from "@mui/icons-material/ControlPointDuplicate";
import ContentCopy from "@mui/icons-material/ContentCopy";
import ContentPaste from "@mui/icons-material/ContentPaste";
import GroupWorkIcon from "@mui/icons-material/GroupWork";
import CallSplitIcon from "@mui/icons-material/CallSplit";
import { Menu } from "@mui/material";
import { getToDuplicate } from "@/utils/context-menu";
import { useReactFlow } from "@xyflow/react";

import {
  deleteNodes,
  duplicateNodes,
  groupSelectedNodes,
  pasteNodes,
  selectCanGroupSelectedNodes,
  selectCanUngroupSelectedNodes,
  selectSelectedEdges,
  selectSelectedNodes,
  selectNodes,
  ungroupSelectedNodes,
} from "@/state/Chart/chartSlice";
import { useDispatch, useSelector, useStore } from "react-redux";
import { selectClipboard, setClipboard } from "@/state/Settings/settingsSlice";
import useProjectFiles from "@/hooks/useProjectFiles";
import useMediaFill from "@/components/ProjectFiles/useMediaFill";
import { emptyMediaKind } from "@/utils/mediaTarget";
import { readMediaClipboard } from "@/storage/mediaClipboard";
import type { RootState } from "@/state/store";

const ContextMenu = ({ position, handleClose, payload }: {
  position: { top: number; left: number } | null;
  handleClose: () => void;
  payload: import('@/types/chart/nodes').ChartNode | import('@/types/chart/edges').ChartEdge | null;
}) => {
  const dispatch = useDispatch();
  const nodes = useSelector(selectSelectedNodes);
  const edges = useSelector(selectSelectedEdges);
  const canGroup = useSelector(selectCanGroupSelectedNodes);
  const canUngroup = useSelector(selectCanUngroupSelectedNodes);
  const clipboard = useSelector(selectClipboard);
  const reactFlow = useReactFlow();
  const files = useProjectFiles();
  const fill = useMediaFill();
  const store = useStore<RootState>();
  const allNodes = useSelector(selectNodes);
  const mediaTarget = payload?.data.type === "node" ? allNodes.find(node => node.id === payload.id) : undefined;
  const targetKind = emptyMediaKind(mediaTarget);

  const handleDuplicate = () => {
    const [dupNodes] = getToDuplicate(nodes, edges, payload);
    dispatch(duplicateNodes(dupNodes));
    handleClose();
  };

  const handleCopy = () => {
    const [dupNodes] = getToDuplicate(nodes, edges, payload);
    dispatch(setClipboard({ nodes: dupNodes, edges: [] }));
    handleClose();
  };

  const handlePaste = () => {
    if (!clipboard.nodes.length || !position) return;
    const flowPosition = reactFlow.screenToFlowPosition({
      x: position.left,
      y: position.top,
    });
    console.log(flowPosition);
    dispatch(
      pasteNodes({
        nodes: clipboard.nodes,
        position: flowPosition,
      })
    );
    handleClose();
  };

  const handleDelete = () => {
    dispatch(deleteNodes());
    handleClose();
  };

  const handleGroup = () => {
    dispatch(groupSelectedNodes());
    handleClose();
  };

  const handleUngroup = () => {
    dispatch(ungroupSelectedNodes());
    handleClose();
  };

  return (
    <Menu
      className="dinogram-context-menu"
      sx={{ width: 420, maxWidth: "100%" }}
      open={Boolean(position)}
      onClose={handleClose}
      anchorReference="anchorPosition"
      anchorPosition={
        position ? { top: position.top, left: position.left } : undefined
      }
    >
      <MenuList>
        {mediaTarget?.data.contentAssetId && ["richText", "code", "drawing"].includes(mediaTarget.type) && <MenuItem disabled={!files.active || !!files.busy || mediaTarget.data.locked || !mediaTarget.data.visible}
          onClick={() => { handleClose(); files.openAssetEditor(mediaTarget.data.contentAssetId!, "canvas", mediaTarget.id); }}>
          <ListItemIcon><OpenInFull fontSize="small" /></ListItemIcon><ListItemText>Open in editor</ListItemText>
        </MenuItem>}
        {mediaTarget && targetKind && <MenuItem disabled={!files.active || !!files.busy || mediaTarget.data.locked || !mediaTarget.data.visible}
          onClick={() => {
            const id = mediaTarget.id, kind = targetKind, projectId = store.getState().project.id;
            handleClose();
            void files.run(`Pasting ${kind}…`, async () => { const incoming = await readMediaClipboard(kind); await fill(id, incoming, { projectId }); });
          }}>
          <ListItemIcon><ContentPaste fontSize="small" /></ListItemIcon>
          <ListItemText>{targetKind === "image" ? "Paste Image" : "Paste Video"}</ListItemText>
        </MenuItem>}
        {nodes.length ? (
          <MenuItem onClick={handleCopy}>
            <ListItemIcon>
              <ContentCopy fontSize="small" />
            </ListItemIcon>
            <ListItemText>Copy</ListItemText>
            {/* <Typography variant="body2" sx={{ color: "text.secondary" }}>
            ⌘C
          </Typography> */}
          </MenuItem>
        ) : null}

        {clipboard.nodes.length ? (
          <MenuItem onClick={handlePaste}>
            <ListItemIcon>
              <ContentPaste fontSize="small" />
            </ListItemIcon>
            <ListItemText>Paste</ListItemText>
            {/* <Typography variant="body2" sx={{ color: "text.secondary" }}>
            ⌘C
          </Typography> */}
          </MenuItem>
        ) : null}

        {nodes.length ? (
          <MenuItem onClick={handleDuplicate}>
            <ListItemIcon>
              <ControlPointDuplicateIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Duplicate</ListItemText>
            {/* <Typography
            variant="body2"
            sx={{ color: "text.secondary", marginLeft: "0.5rem" }}
          >
            CTRL + D
          </Typography> */}
          </MenuItem>
        ) : null}

        {canGroup ? (
          <MenuItem onClick={handleGroup}>
            <ListItemIcon>
              <GroupWorkIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Group</ListItemText>
          </MenuItem>
        ) : null}

        {canUngroup ? (
          <MenuItem onClick={handleUngroup}>
            <ListItemIcon>
              <CallSplitIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Ungroup</ListItemText>
          </MenuItem>
        ) : null}

        {nodes.length || edges.length ? (
          <MenuItem onClick={handleDelete}>
            <ListItemIcon>
              <DeleteIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Remove from canvas</ListItemText>
            {/* <Typography variant="body2" sx={{ color: "text.secondary" }}>
            ⌘C
          </Typography> */}
          </MenuItem>
        ) : null}
      </MenuList>
    </Menu>
  );
};

export default ContextMenu;
