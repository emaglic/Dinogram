import { useEffect, useState, type DragEvent, type ReactNode } from "react";
import { useSelector } from "react-redux";
import { Box, Typography } from "@mui/material";
import { selectActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import useProjectFiles from "@/hooks/useProjectFiles";
import useAssetInsertion from "./useAssetInsertion";

const editable = (target: EventTarget | null) => target instanceof Element && !!target.closest('input,textarea,select,[contenteditable="true"],.monaco-editor,[role="dialog"]');
export default function CanvasFileInput({ children }: { children: ReactNode }) {
  const files = useProjectFiles();
  const { importAndPlace } = useAssetInsertion();
  const scope = useSelector(selectActiveKeyboardScope);
  const [over, setOver] = useState(false);
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (!files.active || files.pickerOpen || files.busy || scope || editable(event.target)) return;
      const images = Array.from(event.clipboardData?.files ?? []).filter(file => file.type.startsWith("image/"));
      if (!images.length) return;
      event.preventDefault();
      void files.run("Pasting images…", () => importAndPlace(images));
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [files, scope, importAndPlace]);
  const dragOver = (event: DragEvent) => {
    if (!event.dataTransfer.types.includes("Files") || editable(event.target)) return;
    event.preventDefault(); event.dataTransfer.dropEffect = files.active ? "copy" : "none";
    setOver(files.active);
  };
  return <Box onDragOver={dragOver} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false); }}
    onDrop={event => {
      if (!event.dataTransfer.types.includes("Files") || editable(event.target)) return;
      event.preventDefault(); setOver(false);
      const picked = Array.from(event.dataTransfer.files);
      if (!picked.length) return;
      const point = { x: event.clientX, y: event.clientY };
      void files.run("Importing files…", async () => {
        if (picked.length === 1 && picked[0].name.toLowerCase().endsWith(".dinogram")) await files.importProject(picked[0]);
        else await importAndPlace(picked, point);
      });
    }} sx={{ position: "relative", minWidth: 0, minHeight: 0, height: "100%" }}>
    {children}
    {over && <Box sx={{ position: "absolute", inset: 4, border: "2px dashed", borderColor: "primary.main", bgcolor: "background.paper", opacity: 0.9, pointerEvents: "none", zIndex: 10, display: "grid", placeItems: "center" }}><Typography>Drop files to add them to this project</Typography></Box>}
  </Box>;
}
