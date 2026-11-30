import { RootState } from "../store";
import { createSlice } from "@reduxjs/toolkit";
import { loadLSJSON } from "@/hooks/LocalStorage/load";

// StateSaver runs on the project picker too; preserve its existing saved manifest.
const initialValues = loadLSJSON<import("../Project/projectSlice").ProjectState[]>("manifest", []);

const manifestSlice = createSlice({
  name: "manifest",
  initialState: initialValues,
  reducers: {
    setManifest: (_state, action) => {
      return action.payload;
    },
    updateManifest: (state, action) => {
      return state.map((project) => {
        if (project.id === action.payload.id) {
          return action.payload;
        }
        return project;
      });
    },
  },
});

export const { setManifest, updateManifest } = manifestSlice.actions;

export const selectManifest = (state: RootState) => state.manifest;
export default manifestSlice.reducer;
