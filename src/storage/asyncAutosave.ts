export type SaveStatus = "saved" | "pending" | "saving" | "error";

/** One writer at a time; retain the newest pending edit on rejection. */
export function createAsyncAutosaver<T>(write: (snapshot: T) => Promise<void>, onStatus: (status: SaveStatus, error?: unknown) => void, delay = 250, maxWait = 1000) {
  let pending: { snapshot: T } | undefined;
  let running: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let firstQueued = 0;
  const clearTimer = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  const flush = (): Promise<void> => {
    clearTimer();
    if (running) return running;
    if (!pending) return Promise.resolve();
    running = (async () => {
      onStatus("saving");
      while (pending) {
        const next = pending; pending = undefined;
        try { await write(next.snapshot); }
        catch (error) { pending ??= next; onStatus("error", error); throw error; }
      }
      firstQueued = 0;
      onStatus("saved");
    })().finally(() => { running = undefined; });
    return running;
  };
  return {
    schedule(snapshot: T) {
      pending = { snapshot };
      firstQueued ||= Date.now();
      clearTimer();
      onStatus(running ? "saving" : "pending");
      timer = setTimeout(() => { void flush().catch(() => {}); }, Math.min(delay, Math.max(0, maxWait - (Date.now() - firstQueued))));
    },
    flush,
    hasPending: () => !!pending || !!running,
  };
}
