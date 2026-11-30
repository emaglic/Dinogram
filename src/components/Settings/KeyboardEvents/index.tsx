import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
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

    if (keyboardPatterns("redo", keys)) {
      dispatch(redo());
      return;
    }

    if (keyboardPatterns("undo", keys)) {
      dispatch(undo());
      return;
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
