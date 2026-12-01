import { useContext } from "react";
import { projectFilesContext } from "@/storage/runtimeContext";

export default function useProjectFiles() {
  const context = useContext(projectFilesContext);
  if (!context) throw new Error("Project controls must be inside the project workspace.");
  return context;
}
