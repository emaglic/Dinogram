import { createContext, useContext } from 'react';
import type { SidebarSide, SidebarTab, SidebarWorkspace } from '@/utils/sidebarLayout';

interface WorkspaceContext {
  layout: SidebarWorkspace;
  setExpanded: (side: SidebarSide, expanded: boolean) => void;
  setActive: (side: SidebarSide, id: SidebarTab) => void;
  toggleTab: (side: SidebarSide, id: SidebarTab) => void;
  reset: () => void;
}
export const sidebarWorkspaceContext = createContext<WorkspaceContext | null>(null);
export default function useSidebarWorkspace() {
  const context = useContext(sidebarWorkspaceContext);
  if (!context) throw new Error('Sidebar workspace provider is missing');
  return context;
}
