import { Menu, MenuItem } from '@mui/material';
import type { KeyboardEvent } from 'react';
import useSidebarWorkspace from '@/hooks/useSidebarWorkspace';
import { sidebarTabs, type SidebarSide } from '@/utils/sidebarLayout';

export default function SidebarTabsMenu({ side, anchor, onClose, closeOnToggle = false }: {
  side: SidebarSide; anchor: HTMLElement | null; onClose: () => void; closeOnToggle?: boolean;
}) {
  const { layout, toggleTab } = useSidebarWorkspace();
  return <Menu open={!!anchor} anchorEl={anchor} onClose={onClose}
    anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }}
    marginThreshold={8} disableRestoreFocus disableEnforceFocus disableScrollLock hideBackdrop
    sx={{pointerEvents:'none','& .MuiPaper-root':{pointerEvents:'auto'}}}
    onKeyDown={event => event.stopPropagation()}
    slotProps={{ paper: {className:'application-menu-paper'}, list: { 'aria-label': `${side} sidebar tabs`, onKeyDown: (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' || event.key === 'Escape') {
        event.preventDefault(); event.stopPropagation(); onClose();
      }
    } } }}>
    {sidebarTabs.map(tab => <MenuItem key={tab.id} role="menuitemcheckbox"
      aria-checked={layout[side].tabs.includes(tab.id)} onClick={() => {toggleTab(side, tab.id);if(closeOnToggle)onClose();}}>
      <span aria-hidden="true" style={{ width: 24 }}>{layout[side].tabs.includes(tab.id) ? '\u2713' : ''}</span>{tab.label}
    </MenuItem>)}
  </Menu>;
}
