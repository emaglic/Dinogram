import { useEffect } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import type { RootState } from "@/state/store";
import { deleteEdges, deleteNodes, redo, undo } from "@/state/Chart/chartSlice";
import useKeyboard from "@/hooks/useKeyboard";
import { selectActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import keyboardPatterns from "./keyboardPatterns";

const editableElementSelector = [
  "input",
  "textarea",
  "select",
  '[contenteditable="true"]',
  ".ql-container",
  ".ql-editor",
  ".ql-toolbar",
  ".monaco-editor",
  "[data-dinogram-keyboard-scope]",
  '[role="menu"]',
  '[role="menubar"]',
  ".application-menu-paper",
].join(",");

const isEditableElementActive = () => {
  const activeElement = document.activeElement;

  if (!activeElement || activeElement === document.body) {
    return false;
  }

  return activeElement.closest(editableElementSelector) !== null;
};

const KeyboardEvents = () => {
  const keys = useKeyboard();
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const activeKeyboardScope = useSelector(selectActiveKeyboardScope);

  useEffect(() => {
    const historyKey = (event: KeyboardEvent) => {
      if ((!event.ctrlKey && !event.metaKey) || event.altKey || selectActiveKeyboardScope(store.getState()) || isEditableElementActive()) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault(); event.stopPropagation();
      dispatch(key === "y" || event.shiftKey ? redo() : undo());
    };
    window.addEventListener("keydown", historyKey, true);
    return () => window.removeEventListener("keydown", historyKey, true);
  }, [dispatch, store]);

  useEffect(() => {
    if (activeKeyboardScope || isEditableElementActive()) {
      return;
    }

    if (keyboardPatterns("copy", keys)) {
      console.log("copy");
      return;
    }

    if (keyboardPatterns("paste", keys)) {
      console.log("paste");
    }

    if (keyboardPatterns("delete", keys)) {
      dispatch(deleteNodes());
      dispatch(deleteEdges());
      return;
    }
  }, [activeKeyboardScope, keys, dispatch]); // Re-run effect when keys change

  return null;
};

export default KeyboardEvents;
