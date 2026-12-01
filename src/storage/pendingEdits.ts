const pendingEditors = new Set<() => void>();

export function registerPendingEditor(flush: () => void) {
  pendingEditors.add(flush);
  return () => { pendingEditors.delete(flush); };
}

/** Commit editor-side debounce buffers before taking a portable snapshot. */
export function flushPendingEdits() {
  for (const flush of pendingEditors) flush();
}
