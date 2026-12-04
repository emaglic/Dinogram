import { Theme } from "@mui/system/createTheme";

const Styles = (theme: Theme) => ({
  tabContainer: {
    flexShrink:0,
    borderBottom: `1px solid ${theme.palette.divider}`,
  },
  tabContentContainer: {
    width: "100%",
    flex:1,
    minHeight:0,
    overflowY: "auto",

  },
});

export default Styles;
