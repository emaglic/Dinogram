export const sidebarTabs = [
  { id: 'layers', label: 'Layers' },
  { id: 'assets', label: 'Assets' },
  { id: 'properties', label: 'Properties' },
  { id: 'settings', label: 'Project settings' },
] as const;
export type SidebarTab = typeof sidebarTabs[number]['id'];
export type SidebarSide = 'left' | 'right';
export interface SidebarLayout { tabs: SidebarTab[]; active: SidebarTab | null; expanded: boolean }
export type SidebarWorkspace = Record<SidebarSide, SidebarLayout>;
export const sidebarStorageKey = 'dinogram-sidebar-workspace-v1';
export const defaultSidebarWorkspace = (): SidebarWorkspace => ({
  left: { tabs: ['layers', 'assets'], active: 'layers', expanded: true },
  right: { tabs: ['properties', 'settings'], active: 'properties', expanded: true },
});

/** Validate local preferences without confusing an intentionally empty sidebar with missing data. */
export function normalizeSidebarWorkspace(value: unknown): SidebarWorkspace {
  const defaults = defaultSidebarWorkspace();
  if (!value || typeof value !== 'object') return defaults;
  for (const side of ['left', 'right'] as const) {
    const raw = (value as Record<string, unknown>)[side];
    if (!raw || typeof raw !== 'object') continue;
    const input = raw as Record<string, unknown>;
    const tabs = Array.isArray(input.tabs)
      ? sidebarTabs.filter(tab => input.tabs instanceof Array && input.tabs.includes(tab.id)).map(tab => tab.id)
      : defaults[side].tabs;
    defaults[side] = {
      tabs,
      active: tabs.includes(input.active as SidebarTab) ? input.active as SidebarTab : tabs[0] ?? null,
      expanded: typeof input.expanded === 'boolean' ? input.expanded : true,
    };
  }
  return defaults;
}

export function toggleSidebarTab(layout: SidebarLayout, id: SidebarTab): SidebarLayout {
  const tabs = sidebarTabs.filter(tab => tab.id === id ? !layout.tabs.includes(id) : layout.tabs.includes(tab.id)).map(tab => tab.id);
  return { ...layout, tabs, active: layout.active && tabs.includes(layout.active) ? layout.active : tabs[0] ?? null };
}
