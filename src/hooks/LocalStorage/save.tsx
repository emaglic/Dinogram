import { useEffect } from "react";

type LocalStorageProject = {
  id: string;
  [key: string]: unknown;
};

type LocalStorageChart = {
  nodes?: unknown[];
  edges?: unknown[];
  [key: string]: unknown;
};

export const useLSSaveProject = (
  project: LocalStorageProject,
  chart: LocalStorageChart
) => {
  useEffect(() => {
    if (!chart?.nodes?.length && !chart?.edges?.length) return;
    localStorage.setItem(project.id, JSON.stringify({ ...project, chart }));
  }, [project, chart]);
};

export const useLSSaveManifest = (manifest: unknown[] | null | undefined) => {
  useEffect(() => {
    if (manifest) {
      localStorage.setItem("manifest", JSON.stringify(manifest));
    }
  }, [manifest]);
};
