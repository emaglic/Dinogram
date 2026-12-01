import { AppBar, Toolbar, Typography } from "@mui/material";
import { useSelector } from "react-redux";
import { selectProject } from "@/state/Project/projectSlice";
import ShapeSVG from "@/components/Nodes/Shape/ShapeSVG";
import logo from "@/assets/logo.svg?react";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import ProjectFileControls from "@/components/ProjectFiles/ProjectFileControls";

const Header = () => {
  const theme = useTheme();
  const styles = Styles();
  const project = useSelector(selectProject);
  return (
    <AppBar position="relative">
      <Toolbar sx={{ gap: 1, flexWrap: "wrap" }}>
        <ShapeSVG
          sx={styles.logo}
          component={logo}
          fill={{ color: theme.palette.text.primary }}
          width="2rem"
          height="2rem"
        />
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
          Dinogram
        </Typography>
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
          {project.name}
        </Typography>
        <ProjectFileControls />
      </Toolbar>
    </AppBar>
  );
};

export default Header;
