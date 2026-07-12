import { Theme } from "@mui/system/createTheme";

const Styles = (theme: Theme) => ({
  container: {
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
  },
  itemHeader: {
    display: {
      xs: "none",
      sm: "grid",
    },
    gridTemplateColumns: "minmax(4.5rem, 0.85fr) minmax(0, 1.45fr) 2.25rem",
    alignItems: "center",
    columnGap: {
      xs: "0.5rem",
      sm: "1rem",
    },
    padding: "1rem",
    width: "100%",
    boxSizing: "border-box",
    borderBottom: `1px solid`,
  },
  items: {
    overflowY: "auto",
    maxHeight: "min(42vh, 28rem)",
    minHeight: 0,
  },
  item: {
    display: "grid",
    gridTemplateColumns: {
      xs: "minmax(0, 1fr) 2.25rem",
      sm: "minmax(4.5rem, 0.85fr) minmax(0, 1.45fr) 2.25rem",
    },
    gridTemplateAreas: {
      xs: '"name delete" "date delete"',
      sm: '"name date delete"',
    },
    alignItems: "center",
    columnGap: {
      xs: "0.5rem",
      sm: "1rem",
    },
    rowGap: {
      xs: "0.25rem",
      sm: 0,
    },
    padding: {
      xs: "0.875rem 1rem",
      sm: "1rem",
    },
    width: "100%",
    boxSizing: "border-box",
    cursor: "pointer",

    "&:hover": {
      backgroundColor: theme.palette.primary.main,
      color: theme.palette.primary.contrastText,
    },
  },
  itemContents: {
    border: `1px solid ${theme.palette.primary.main}`,
  },
  headerName: {
    width: "100%",
    minWidth: 0,
    whiteSpace: "nowrap",
  },
  itemName: {
    display: "block",
    gridArea: "name",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  itemDate: {
    width: "100%",
    minWidth: 0,
    whiteSpace: "nowrap",
  },
  itemDateValue: {
    display: "block",
    gridArea: "date",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: {
      xs: "0.75rem",
      sm: "1rem",
    },
  },
  mobileDateLabel: {
    display: {
      xs: "inline",
      sm: "none",
    },
  },
  deleteButton: {
    gridArea: "delete",
    justifySelf: "end",
    color: "inherit",
  },
});

export default Styles;
