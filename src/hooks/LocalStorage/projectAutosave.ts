export interface ProjectSnapshot {
  project: { id: string };
  chart: { nodes?: unknown[]; edges?: unknown[] };
}

interface AutosaveOptions {
  delay?: number;
  maxWait?: number;
  onError?: (error: unknown | null) => void;
  clock?: {
    now: () => number;
    setTimeout: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>;
    clearTimeout: (timer: ReturnType<typeof setTimeout>) => void;
  };
}

// Keep immutable snapshots until writing; serialization happens only when a save is due.
export const createProjectAutosaver = (
  write: (snapshot: ProjectSnapshot) => void,
  { delay = 250, maxWait = 1000, onError, clock }: AutosaveOptions = {}
) => {
  const timers = clock ?? {
    now: () => Date.now(),
    setTimeout: (callback: () => void, delay: number) => setTimeout(callback, delay),
    clearTimeout: (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer),
  };
  const pending = new Map<string, ProjectSnapshot>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let firstQueuedAt: number | null = null;
  let lastProjectId: string | null = null;

  const flush = () => {
    if (timer !== undefined) timers.clearTimeout(timer);
    timer = undefined;
    firstQueuedAt = null;
    let failure: unknown | null = null;
    for (const [id, snapshot] of pending) {
      try {
        write(snapshot);
        pending.delete(id);
      } catch (error) {
        // Retain failed snapshots for another edit, lifecycle flush or explicit retry.
        failure = error;
      }
    }
    onError?.(failure);
  };

  const schedule = (snapshot: ProjectSnapshot) => {
    if (lastProjectId !== null && lastProjectId !== snapshot.project.id) flush();
    lastProjectId = snapshot.project.id;
    pending.set(snapshot.project.id, snapshot);
    firstQueuedAt ??= timers.now();
    if (timer !== undefined) timers.clearTimeout(timer);
    const remaining = Math.max(0, maxWait - (timers.now() - firstQueuedAt));
    timer = timers.setTimeout(flush, Math.min(delay, remaining));
  };

  return { schedule, flush };
};
