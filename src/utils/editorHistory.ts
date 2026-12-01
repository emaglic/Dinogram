export interface EditorHistory {
  undo: () => void; redo: () => void; focus: () => void;
  canUndo: () => boolean; canRedo: () => boolean;
  release: () => void;
}
const editors = new WeakMap<Element, EditorHistory>();
export function registerEditorHistory(element: Element, history: EditorHistory) {
  editors.set(element, history);
  return () => { editors.delete(element); };
}
export function focusedEditorHistory(element: Element | null) {
  for (let current = element; current; current = current.parentElement) {
    const history = editors.get(current); if (history) return history;
  }
  return undefined;
}
