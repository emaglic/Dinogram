import React from "react";
import { Box, IconButton, Tooltip } from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import { SxProps, Theme } from "@mui/material/styles";
import { KeyboardScope } from "@/state/Settings/settingsSlice";

interface EmbeddedEditorFrameProps {
  directEditing?: boolean;
  children: React.ReactNode;
  editTooltip: string;
  isDragging: boolean;
  isEditing: boolean;
  keyboardScope: Exclude<KeyboardScope, null>;
  selected: boolean;
  onStartEditing: () => void;
  sx?: SxProps<Theme>;
}

const EmbeddedEditorFrame = ({
  children,
  editTooltip,
  isDragging,
  isEditing,
  keyboardScope,
  selected,
  onStartEditing,
  sx,
  directEditing = false,
}: EmbeddedEditorFrameProps) => (
  <Box
    className={directEditing || isEditing && !isDragging ? "nodrag" : undefined}
    data-dinogram-keyboard-scope={isEditing ? keyboardScope : undefined}
    sx={[
      {
        position: "relative",
        width: "100%",
        height: "100%",
      },
      ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
    ]}
  >
    {children}
    {selected && !isEditing && !directEditing ? (
      <Tooltip title={editTooltip} arrow placement="left">
        <IconButton
          className="nodrag nopan"
          aria-label={editTooltip}
          size="small"
          onMouseDown={(evt) => {
            evt.preventDefault();
            evt.stopPropagation();
          }}
          onClick={(evt) => {
            evt.preventDefault();
            evt.stopPropagation();
            onStartEditing();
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
          <EditIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    ) : null}
  </Box>
);

export default EmbeddedEditorFrame;
