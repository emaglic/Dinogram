import { useCallback } from "react";
import { useSelector, useStore } from "react-redux";
import type { RootState } from "@/state/store";
import { useLSSaveManifest, useLSSaveProject } from "@/hooks/LocalStorage/save";
import { selectManifest } from "@/state/Manifest/manifestSlice";
import { selectProject } from "@/state/Project/projectSlice";
import { selectChart } from "@/state/Chart/chartSlice";
import { Alert, Button, Snackbar } from "@mui/material";

const StateSaver = () => {
  const manifest = useSelector(selectManifest);
  const project = useSelector(selectProject);
  const chart = useSelector(selectChart);
  const store = useStore<RootState>();
  const getSnapshot = useCallback(() => {
    const state = store.getState();
    return { project: selectProject(state), chart: selectChart(state) };
  }, [store]);

  useLSSaveManifest(manifest);
  const { error, retry } = useLSSaveProject(project, chart, getSnapshot);

  return (
    <Snackbar open={error !== null}>
      <Alert severity="error" action={<Button color="inherit" onClick={retry}>Retry</Button>}>
        {error}
      </Alert>
    </Snackbar>
  );
};

export default StateSaver;
