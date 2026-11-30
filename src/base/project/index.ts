import { v4 as uuidv4 } from "uuid";
import type { ProjectState } from "@/state/Project/projectSlice";

const getNewProject = (name: string): ProjectState => {
  return {
    id: uuidv4(),
    name: name,
    mode: window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light",
    projectDescription: "",
    createdDate: new Date().toISOString(),
    lastUpdated: new Date().toISOString(),
  };
};

export default getNewProject;
