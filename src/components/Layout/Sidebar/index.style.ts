import type { SxProps } from "@mui/system";
import { Theme } from "@mui/system/createTheme";

const Styles = (theme: Theme) => ({
  container: (side: "left" | "right", expanded: boolean): SxProps<Theme> => ({
    position: "relative",
    width: expanded ? "350px" : 0,
    height: "100%",
    display: "flex",
    flexDirection: "column",
    overflow: "visible",
    zIndex: 20,
    borderLeft: side === "right" ? `1px solid ${theme.palette.divider}` : undefined,
    borderRight: side === "left" ? `1px solid ${theme.palette.divider}` : undefined,
    transition: "width 0.3s ease-in-out",
  }),
  expandButton: (side: "left" | "right") => ({
    position: "absolute",
    top: 10,
    ...(side === "left" ? { right: -56 } : { left: -24 }),
    width: 24,
    height: 34,
    zIndex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: side === "left" ? "flex-end" : "flex-start",
    justifyContent: "center",
    padding: 0,
    borderRadius: side === "left" ? "0 6px 6px 0" : "6px 0 0 6px",
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    boxShadow: "0 2px 5px #0002",
    "&:hover": { backgroundColor: theme.palette.action.hover },
    "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
    "& svg": { fontSize: 18 },
    cursor: "pointer",
  }),
});

export default Styles;
