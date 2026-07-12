const Styles = () => ({
  container: {
    "& .MuiDialog-paper": {
      width: "min(34rem, calc(100vw - 2rem))",
      maxHeight: "calc(100vh - 3rem)",
      overflow: "hidden",
    },
  },
  dialogContent: {
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
    overflow: "hidden",
    padding: "0px 1.25rem 1.25rem 1.25rem",
  },
  contentContainer: {
    display: "flex",
    flexDirection: "column",
    gap: "1rem",
    minHeight: 0,
  },
  titleContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "1rem 0",
  },
});

export default Styles;
