import { useState } from "react";
import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import Sidebar from "../Sidebar";

const RightPanel = () => {
  const [expanded, setExpanded] = useState(false);
  const theme = useTheme();
  const styles = Styles(theme);

  return (
    <Box sx={styles.container}>
      <Sidebar defaultTab={1} expanded={expanded} setExpanded={setExpanded} side="right" />
    </Box>
  );
};

export default RightPanel;
