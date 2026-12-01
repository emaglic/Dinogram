import { Theme } from "@mui/system/createTheme";

const Styles = (theme: Theme) => ({
  container: {
    display: "flex",
    flexDirection: "row",
    flexWrap: "nowrap",
    flexShrink: 0,
    minHeight: "1.5rem",
    "& > svg": { flexShrink: 0 },
    width: "100%",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "0.5rem",
    backgroundColor:
      theme.palette.mode === "dark"
        ? theme.palette.grey[700]
        : theme.palette.grey[300],
    border: `1px solid ${theme.palette.divider}`,
    cursor: "move",
    padding: "0 0.5rem",
  },
  label: {
    flex: 1,
    minWidth: 0,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    color: theme.palette.text.primary,
    textAlign: "center",
  },
});

export default Styles;
