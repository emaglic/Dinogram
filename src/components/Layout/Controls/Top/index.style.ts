import { Theme } from "@mui/system/createTheme";

const Styles = (theme: Theme) => ({
  container: {
    display: "flex",
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    boxSizing: "border-box",
    flexShrink: 0,
    minHeight: 42,
    width: "100%",
    backgroundColor: theme.palette.background.paper,
    borderBottom: `1px solid ${theme.palette.divider}`,
    gap: 0,
    padding: "6px 8px",
    overflowX: "auto",
    scrollbarWidth: "thin",
    "&::-webkit-scrollbar": { height: 4 },
    "& [data-toolbar-group] + [data-toolbar-group]": {
      borderLeft: `1px solid ${theme.palette.divider}`,
      marginLeft: "8px",
      paddingLeft: "8px",
    },
    // Scope this common shape to the canvas toolbar; sidebar controls stay intact.
    "& [data-toolbar-group] > div:not([role='group']), & [data-toolbar-group] .MuiIconButton-root": {
      boxSizing: "border-box",
      flexShrink: 0,
      width: 30,
      height: 30,
      minWidth: 30,
      padding: 0,
      borderRadius: "4px",
      backgroundColor: theme.palette.divider,
      color: theme.palette.text.primary,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      "& svg": { width: 18, height: 18 },
      "&:hover, &[aria-pressed='true']": {
        backgroundColor: theme.palette.primary.main,
        color: theme.palette.primary.contrastText,
      },
      "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
    },
  },
  section: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
    gap: "4px",
    "& > [role='group']": { gap: "4px" },
  },
});

export default Styles;
