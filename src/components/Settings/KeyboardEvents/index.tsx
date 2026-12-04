import { groupSelectedNodes, ungroupSelectedNodes, selectNodeIds, selectNodes, selectCanGroupSelectedNodes, selectCanUngroupSelectedNodes } from "@/state/Chart/chartSlice";
import { selectEnteredGroup, setEnteredGroup } from "@/state/Settings/settingsSlice";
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
  '[role="tablist"]',
  '[role="dialog"]',
  ".application-menu-paper",
  '[aria-label="Group location"]',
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
      if (document.querySelector("[data-focused-asset-editor]")) return;
      if(!selectActiveKeyboardScope(store.getState())&&!isEditableElementActive()&&!event.altKey){
        const key=event.key.toLowerCase(),state=store.getState(),nodes=selectNodes(state),selected=nodes.filter(n=>n.selected),scope=selectEnteredGroup(state);
        if(key==="backspace"&&!event.ctrlKey&&!event.metaKey){event.preventDefault();dispatch(deleteNodes());dispatch(deleteEdges());return;}
        if((event.ctrlKey||event.metaKey)&&key==="g"){
          event.preventDefault();event.stopPropagation();
          if(event.shiftKey?selectCanUngroupSelectedNodes(state):selectCanGroupSelectedNodes(state))dispatch(event.shiftKey?ungroupSelectedNodes():groupSelectedNodes());return;
        }
        if(!event.ctrlKey&&!event.metaKey&&(key==="enter"||key==="escape")){
          if(key==="enter"&&!event.shiftKey&&selected.length===1&&selected[0].type==="group"){
            dispatch(setEnteredGroup(selected[0].id));const child=nodes.find(n=>n.parentId===selected[0].id);dispatch(selectNodeIds(child?[child.id]:[]));
          }else if(key==="enter"&&!event.shiftKey&&selected.length===1&&["richText","code","web","video","drawing"].includes(selected[0].type)&&!selected[0].data.locked&&(selected[0].parentId??null)===scope){
            document.querySelector(`[data-editor-node="${CSS.escape(selected[0].id)}"]`)?.dispatchEvent(new CustomEvent("dinogram-edit"));
          }else if(scope&&(key==="escape"||event.shiftKey)){const group=nodes.find(n=>n.id===scope);dispatch(setEnteredGroup(group?.parentId??null));dispatch(selectNodeIds(group?[group.id]:[]));}
          else if(key==="escape")dispatch(selectNodeIds([]));else return;
          event.preventDefault();event.stopPropagation();return;
        }
      }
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
    if (document.querySelector("[data-focused-asset-editor]") || activeKeyboardScope || isEditableElementActive()) {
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
