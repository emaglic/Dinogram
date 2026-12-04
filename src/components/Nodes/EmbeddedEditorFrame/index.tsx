import React, { useEffect, useRef } from "react";
import { Box, IconButton, Tooltip } from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import CloseIcon from "@mui/icons-material/Close";
import { SxProps, Theme } from "@mui/material/styles";
import { KeyboardScope } from "@/state/Settings/settingsSlice";

interface EmbeddedEditorFrameProps {
  editorId: string;
  children: React.ReactNode;
  editTooltip: string;
  isDragging: boolean;
  isEditing: boolean;
  keyboardScope: Exclude<KeyboardScope, null>;
  selected: boolean;
  onStartEditing: (coords?: {left:number;top:number}) => void;
  onStopEditing?: () => void;
  stopTooltip?: string;
  inactiveTooltip?: string;
  startIcon?: React.ReactNode;
  sx?: SxProps<Theme>;
}

const EmbeddedEditorFrame = ({
  editorId,
  children,
  editTooltip,
  isDragging,
  isEditing,
  keyboardScope,
  selected,
  onStartEditing,
  onStopEditing,
  stopTooltip = "Stop editing",
  inactiveTooltip = "Double-click to edit",
  startIcon,
  sx,
}: EmbeddedEditorFrameProps) => {
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = frame.current;
    const edit = () => { if (selected && !isEditing) onStartEditing(); };
    element?.addEventListener("dinogram-edit", edit);
    return () => element?.removeEventListener("dinogram-edit", edit);
  }, [selected, isEditing, onStartEditing]);
  return (
  <Box
    ref={frame}
    data-editor-node={editorId}
    data-editing={isEditing ? "true" : "false"}
    className={`${isEditing && !isDragging ? "nodrag" : "editor-drag-handle"} nopan nowheel`}
    title={!isEditing ? inactiveTooltip : undefined}
    onDoubleClick={event => {
      if (isEditing || !selected) return;
      event.preventDefault(); event.stopPropagation();
      onStartEditing({left:event.clientX,top:event.clientY});
    }}
    data-dinogram-keyboard-scope={isEditing ? keyboardScope : undefined}
    sx={[
      {
        position: "relative",
        width: "100%",
        height: "100%",
        cursor: isEditing ? "text" : "grab",
        userSelect: isEditing ? undefined : "none",
      },
      ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
    ]}
  >
    <div inert={!isEditing} style={{width:"100%",height:"100%",pointerEvents:isEditing ? "auto" : "none"}}>{children}</div>
    {selected && (!isEditing || onStopEditing) ? (
      <Tooltip title={isEditing ? stopTooltip : editTooltip} arrow placement="left">
        <IconButton
          className="nodrag nopan"
          aria-label={isEditing ? stopTooltip : editTooltip}
          size="small"
          onMouseDown={(evt) => {
            evt.preventDefault();
            evt.stopPropagation();
          }}
          onClick={(evt) => {
            evt.preventDefault();
            evt.stopPropagation();
            if (isEditing) onStopEditing?.(); else onStartEditing();
          }}
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
            zIndex: 1000,
            pointerEvents: "auto",
            backgroundColor: "background.paper",
            border: "1px solid",
            borderColor: "divider",
            boxShadow: 1,
            "&:hover": {
              backgroundColor: "background.paper",
            },
          }}
        >
          {isEditing ? <CloseIcon fontSize="small" /> : startIcon ?? <EditIcon fontSize="small" />}
        </IconButton>
      </Tooltip>
    ) : null}
  </Box>
  );
};

export default EmbeddedEditorFrame;
