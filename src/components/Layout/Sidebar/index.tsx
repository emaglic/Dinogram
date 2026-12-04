import { useState } from "react";
import { Box, Button, IconButton, Tooltip } from "@mui/material";
import useSidebarWorkspace from "@/hooks/useSidebarWorkspace";
import SidebarTabsMenu from "./SidebarTabsMenu";
import { useSelector } from "react-redux";
import { selectProject } from "@/state/Project/projectSlice";
import AssetsSidebar from "@/components/ProjectFiles/AssetsSidebar";
import PermMediaOutlined from "@mui/icons-material/PermMediaOutlined";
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

const Sidebar = ({ expanded, setExpanded, side }: Props) => {
  const projectId=useSelector(selectProject).id;
  const theme = useTheme();
  const styles = Styles(theme);
  const workspace = useSidebarWorkspace();
  const layout = workspace.layout[side];
  const [tabAnchor, setTabAnchor] = useState<HTMLElement | null>(null);

  const tabs = [
    {
      id: "layers" as const,
      label: "Layers",
      component: <LayersPanel />,
      icon: LayersIcon,
    },
    {
      id: "properties" as const,
      label: "Properties",
      component: <LayerSettings />,
      icon: BorderColorIcon,
    },
    {
      id: "settings" as const,
      label: "Project settings",
      component: <Settings />,
      icon: SettingsIcon,
    },
  ];

  const allTabs = [...tabs, {id: "assets" as const, label:"Assets",component:<AssetsSidebar key={projectId} side={side} />,icon:PermMediaOutlined}];
  const visibleTabs = layout.tabs.flatMap(id => allTabs.filter(tab => tab.id === id));

  return (
    <Box
      sx={styles.container(side, expanded)}
      data-sidebar={side}
    >
      <Tooltip title={`${expanded ? "Collapse" : "Expand"} ${side} sidebar`}>
      <IconButton
        aria-label={`${expanded ? "Collapse" : "Expand"} ${side} sidebar`}
        aria-expanded={expanded} aria-controls={`${side}-sidebar-content`}
        sx={styles.expandButton(side)}
        onClick={() => {
          setExpanded(!expanded);
        }}
      >
        <ExpandButton side={side} expanded={expanded} />
      </IconButton></Tooltip>
      <Box id={`${side}-sidebar-content`} inert={!expanded} sx={{ width: "100%", height: "100%", overflow: "hidden", display:expanded?"block":"none" }}>
      {visibleTabs.length ? <AutoTabs iconOnly={true} tabs={visibleTabs}
        value={Math.max(0, layout.tabs.indexOf(layout.active!))}
        onChange={index => workspace.setActive(side, layout.tabs[index])} ariaLabel={`${side} sidebar tabs`} />
        : <Box sx={{p:2}}><Button aria-haspopup="menu" aria-expanded={!!tabAnchor} onClick={event => setTabAnchor(event.currentTarget)}>Choose tabs</Button></Box>}
      </Box>
      <SidebarTabsMenu side={side} anchor={tabAnchor} closeOnToggle onClose={() => {
        const trigger=tabAnchor;setTabAnchor(null);
        requestAnimationFrame(()=>{if(trigger?.isConnected)trigger.focus();else document.querySelector<HTMLElement>(`[data-sidebar="${side}"] [role="tab"][aria-selected="true"]`)?.focus();});
      }} />
    </Box>
  );
};

export default Sidebar;
