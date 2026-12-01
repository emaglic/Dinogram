import { Box, IconButton, Tooltip } from "@mui/material";
import LayersPanel from "../Panels/Layers";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import AutoTabs from "@/components/AutoTabs";
import LayerSettings from "../Panels/LayerSettings/index";
import LayersIcon from "@mui/icons-material/Layers";
import BorderColorIcon from "@mui/icons-material/BorderColor";
import KeyboardDoubleArrowLeftIcon from "@mui/icons-material/KeyboardDoubleArrowLeft";
import KeyboardDoubleArrowRightIcon from "@mui/icons-material/KeyboardDoubleArrowRight";
import Settings from "@/components/Layout/Panels/Settings";
import SettingsIcon from "@mui/icons-material/Settings";

interface Props {
  defaultTab?: number;
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
  side: "left" | "right";
}

const ExpandButton = ({ side, expanded }: Pick<Props, "side" | "expanded">) => {
  if (side === "left") {
    return expanded ? (
      <KeyboardDoubleArrowLeftIcon />
    ) : (
      <KeyboardDoubleArrowRightIcon />
    );
  }
  if (side === "right") {
    return expanded ? (
      <KeyboardDoubleArrowRightIcon />
    ) : (
      <KeyboardDoubleArrowLeftIcon />
    );
  }
};

const Sidebar = ({ defaultTab, expanded, setExpanded, side }: Props) => {
  const theme = useTheme();
  const styles = Styles(theme);

  const tabs = [
    {
      label: "Layers",
      component: <LayersPanel />,
      icon: LayersIcon,
    },
    {
      label: "Layer Props",
      component: <LayerSettings />,
      icon: BorderColorIcon,
    },
    {
      label: "Settings",
      component: <Settings />,
      icon: SettingsIcon,
    },
  ];

  return (
    <Box
      sx={styles.container(side, expanded)}
      data-sidebar={side}
    >
      <Tooltip title={`${expanded ? "Collapse" : "Expand"} ${side === "left" ? "Layers" : "Properties"} sidebar`}>
      <IconButton
        aria-label={`${expanded ? "Collapse" : "Expand"} ${side === "left" ? "Layers" : "Properties"} sidebar`}
        aria-expanded={expanded} aria-controls={`${side}-sidebar-content`}
        sx={styles.expandButton(side)}
        onClick={() => {
          setExpanded(!expanded);
        }}
      >
        <ExpandButton side={side} expanded={expanded} />
      </IconButton></Tooltip>
      <Box id={`${side}-sidebar-content`} sx={{ width: "100%", height: "100%", overflow: "hidden" }}>
      {expanded && (
        <AutoTabs iconOnly={true} tabs={tabs} defaultTab={defaultTab} />
      )}
      </Box>
    </Box>
  );
};

export default Sidebar;
