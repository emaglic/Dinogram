import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { deleteEdges, deleteNodes, redo, undo } from "@/state/Chart/chartSlice";
import useKeyboard from "@/hooks/useKeyboard";
import { selectActiveKeyboardScope } from "@/state/Settings/settingsSlice";
import keyboardPatterns, { PatternLabel } from "./keyboardPatterns";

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
  const activeKeyboardScope = useSelector(selectActiveKeyboardScope);

  const hasPattern = (pattern: PatternLabel) => {
    return keyboardPatterns(pattern, keys);
  };

  useEffect(() => {
    if (activeKeyboardScope || isEditableElementActive()) {
      return;
    }

    if (hasPattern("copy")) {
      console.log("copy");
      return;
    }

    if (hasPattern("paste")) {
      console.log("paste");
    }

    if (hasPattern("redo")) {
      dispatch(redo());
      return;
    }

    if (hasPattern("undo")) {
      dispatch(undo());
      return;
    }

    if (hasPattern("delete")) {
      dispatch(deleteNodes());
      dispatch(deleteEdges());
      return;
    }
  }, [activeKeyboardScope, keys]); // Re-run effect when keys change

  return null;
};

export default KeyboardEvents;
