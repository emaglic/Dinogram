import { useEffect, useState, type ReactNode } from 'react';
import { sidebarWorkspaceContext as Context } from '@/hooks/useSidebarWorkspace';
import { defaultSidebarWorkspace, normalizeSidebarWorkspace, sidebarStorageKey, toggleSidebarTab } from '@/utils/sidebarLayout';

function readWorkspace() {
  try { return normalizeSidebarWorkspace(JSON.parse(localStorage.getItem(sidebarStorageKey) ?? 'null')); }
  catch { return defaultSidebarWorkspace(); }
}
export default function SidebarWorkspaceProvider({ children }: { children: ReactNode }) {
  const [layout, setLayout] = useState(readWorkspace);
  useEffect(() => {
    try { localStorage.setItem(sidebarStorageKey, JSON.stringify(layout)); } catch { /* Preferences still work for this session. */ }
  }, [layout]);
  return <Context.Provider value={{ layout,
    setExpanded: (side, expanded) => setLayout(current => ({ ...current, [side]: { ...current[side], expanded } })),
    setActive: (side, active) => setLayout(current => current[side].tabs.includes(active) ? { ...current, [side]: { ...current[side], active } } : current),
    toggleTab: (side, id) => setLayout(current => ({ ...current, [side]: toggleSidebarTab(current[side], id) })),
    reset: () => setLayout(defaultSidebarWorkspace()),
  }}>{children}</Context.Provider>;
}
