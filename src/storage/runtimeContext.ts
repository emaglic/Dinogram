import { createContext } from "react";
import type { AssetInfo, StoredProject } from "./types";
import type { SaveStatus } from "./asyncAutosave";

export type AssetEditorOrigin = "assets" | "sidebar" | "sidebar-left" | "sidebar-right" | "canvas";

export interface ProjectFilesContext {
  active: boolean;
  busy: string;
  error: string;
  saveStatus: SaveStatus;
  assets: AssetInfo[];
  pickerOpen: boolean;
  setPickerOpen: (value: boolean) => void;
  openAssetEditor: (id: string, origin?: AssetEditorOrigin, nodeId?: string) => void;
  setAssetsOpen: (value: boolean) => void;
  clearError: () => void;
  reportError: (error: unknown) => void;
  run: (label: string, work: () => Promise<void>) => Promise<void>;
  openProject: (project: StoredProject) => Promise<void>;
  closeProject: () => Promise<void>;
  exportProject: () => Promise<void>;
  importProject: (file: File) => Promise<void>;
  importAssets: (files: File[]) => Promise<AssetInfo[]>;
  retry: () => void;
}
export const projectFilesContext = createContext<ProjectFilesContext | null>(null);
