import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createProjectAutosaver, type ProjectSnapshot } from "./projectAutosave";

type LocalStorageProject = {
  id: string;
};

type LocalStorageChart = {
  nodes?: unknown[];
  edges?: unknown[];
};

export const useLSSaveProject = (
  project: LocalStorageProject,
  chart: LocalStorageChart,
  getSnapshot: () => ProjectSnapshot
) => {
  const [error, setError] = useState<string | null>(null);
  const [autosaver] = useState(() => createProjectAutosaver(
    ({ project, chart }) => {
      localStorage.setItem(project.id, JSON.stringify({ ...project, chart }));
    },
    { onError: (error) => setError(error === null ? null : "Your latest changes could not be saved in this browser. Free some storage space and retry.") }
  ));

  // Capture committed chart changes before a page-hide event can flush an older snapshot.
  useLayoutEffect(() => {
    autosaver.schedule(getSnapshot());
  }, [project, chart, autosaver, getSnapshot]);

  const flushLatest = useCallback(() => {
    // Redux may already contain an edit that React has not rendered yet.
    autosaver.schedule(getSnapshot());
    autosaver.flush();
  }, [autosaver, getSnapshot]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushLatest();
    };
    window.addEventListener("pagehide", flushLatest);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flushLatest);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flushLatest();
    };
  }, [flushLatest]);

  return { error, retry: flushLatest };
};

export const useLSSaveManifest = (manifest: unknown[] | null | undefined) => {
  useEffect(() => {
    if (manifest) {
      localStorage.setItem("manifest", JSON.stringify(manifest));
    }
  }, [manifest]);
};
