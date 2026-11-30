import { ChartNode } from "@/types/chart/nodes";
import { RootState } from "../store";
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { ChartEdge } from "@/types/chart/edges";

export type KeyboardKeyValue = 0 | 1 | 2;
interface KeyboardKeys {
  [key: string]: KeyboardKeyValue;
}

export type KeyboardScope = "richText" | "code" | "drawing" | "form" | "transform" | null;
export type ToolMode = "select" | "rotate";

interface Clipboard {
  nodes: ChartNode[];
  edges: ChartEdge[];
}

const initialValues = {
  isDragging: false,
  keyboardKeys: {
    alt: 0,
    ctrl: 0,
    shift: 0,
    delete: 0,
    z: 0,
    c: 0,
    v: 0,
  } as KeyboardKeys,
  clipboard: {
    nodes: [],
    edges: [],
  } as Clipboard,
  dragLockAxis: null,
  activeKeyboardScope: null as KeyboardScope,
  toolMode: "select" as ToolMode,
};

const settingsSlice = createSlice({
  name: "settings",
  initialState: initialValues,
  reducers: {
    setToolMode: (state, action: PayloadAction<ToolMode>) => {
      state.toolMode = action.payload;
    },
    setDragging: (state, action) => {
      state.isDragging = action.payload;
    },
    setKeyboardKeys: (state, action) => {
      state.keyboardKeys = action.payload;
    },
    setClipboard: (state, action) => {
      state.clipboard.nodes = action.payload.nodes;
      state.clipboard.edges = action.payload.edges;
    },
    setDragLockAxis: (state, action) => {
      state.dragLockAxis = action.payload;
    },
    setActiveKeyboardScope: (state, action) => {
      state.activeKeyboardScope = action.payload;
    },
  },
});

// Export Types
export type KeyboardKeysType = typeof initialValues.keyboardKeys;

// Export Reducer Actions
export const {
  setToolMode,
  setDragging,
  setKeyboardKeys,
  setClipboard,
  setDragLockAxis,
  setActiveKeyboardScope,
} = settingsSlice.actions;

// Export Selectors
export const selectIsDragging = (state: RootState) => state.settings.isDragging;
export const selectKeyboardKeys = (state: RootState) =>
  state.settings.keyboardKeys;
export const selectClipboard = (state: RootState) => state.settings.clipboard;
export const selectDragLockAxis = (state: RootState) =>
  state.settings.dragLockAxis;
export const selectActiveKeyboardScope = (state: RootState) =>
  state.settings.activeKeyboardScope;
export const selectToolMode = (state: RootState) => state.settings.toolMode;

// Export Reducer
export default settingsSlice.reducer;
