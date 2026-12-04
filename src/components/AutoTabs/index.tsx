import { useId, useState } from "react";
import { Box, Tab, Tabs, Tooltip } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";

interface AutoTabsProps {
  ariaLabel?: string;
  tabs: { label: string; icon?: React.ElementType; component: React.ReactNode }[];
  iconOnly?: boolean;
  defaultTab?: number;
  value?: number;
  onChange?: (value: number) => void;
}

const AutoTabs = ({ tabs, iconOnly, defaultTab, value, onChange, ariaLabel = "Sidebar tabs" }: AutoTabsProps) => {
  const id=useId();
  const theme = useTheme();
  const styles = Styles(theme);
  const [localSelected, setTabSelected] = useState(defaultTab || 0);
  const tabSelected = value ?? Math.min(localSelected, Math.max(0, tabs.length - 1));

  const handleChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabSelected(newValue);
    onChange?.(newValue);
  };

  return (
    <Box sx={{height:"100%",display:"flex",flexDirection:"column",minHeight:0}}>
      <Tabs
        sx={styles.tabContainer}
        value={tabSelected}
        onChange={handleChange}
        aria-label={ariaLabel}
        variant="fullWidth"
      >
        {tabs.map((tab,index) => (
          <Tooltip title={tab.label} key={tab.label} placement="top" arrow>
            <Tab
              id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`} aria-label={tab.label}
              sx={{minWidth:0,px:1}}
              icon={tab.icon ? <tab.icon /> : undefined}
              label={iconOnly && tab.icon ? "" : tab.label}
            />
          </Tooltip>
        ))}
      </Tabs>
      <>
        {tabs.map((tab, index) => (
          <Box
            sx={{...styles.tabContentContainer,display:tabSelected===index?"block":"none"}}
            role="tabpanel" id={`${id}-panel-${index}`} aria-labelledby={`${id}-tab-${index}`}
            key={tab.label}
            hidden={tabSelected !== index}
          >
            {tab.component}
          </Box>
        ))}
      </>
    </Box>
  );
};

export default AutoTabs;
