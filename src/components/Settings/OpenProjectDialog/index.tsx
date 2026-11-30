import { useState } from "react";
import { loadLSJSON } from "@/hooks/LocalStorage/load";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Divider,
  Typography,
} from "@mui/material";
import ManifestList from "./ManifestList";
import Styles from "./index.styles";
import NewProject from "./NewProject";
import getNewProject from "@/base/project";
import { useDispatch } from "react-redux";
import { updateProject } from "@/state/Project/projectSlice";
import getNewChart from "@/base/chart";
import { replaceChart } from "@/state/Chart/chartSlice";
import { setManifest } from "@/state/Manifest/manifestSlice";
import ShapeSVG from "@/components/Nodes/Shape/ShapeSVG";
import logo from "@/assets/logo.svg?react";
import StateSaver from "@/components/Settings/StateSaver";

type ProjectManifestItem = {
  id: string;
  name: string;
  createdDate: string;
};

const OpenProjectDialog = () => {
  const styles = Styles();
  const dispatch = useDispatch();
  const [dialogOpen, setDialogOpen] = useState(true);
  const [manifest, setLocalManifest] = useState<ProjectManifestItem[]>(
    loadLSJSON("manifest", []) as ProjectManifestItem[]
  );
  const [projectToDelete, setProjectToDelete] =
    useState<ProjectManifestItem | null>(null);

  const handleCreateNewProject = (projectName: string) => {
    if (!projectName) return;
    const newProject = getNewProject(projectName);
    const newChart = getNewChart();
    const nextManifest = [...manifest, newProject];
    setLocalManifest(nextManifest);
    dispatch(setManifest(nextManifest));
    dispatch(updateProject(newProject));
    dispatch(replaceChart(newChart));
    setDialogOpen(false);
  };

  const handleLoadProject = (projectId: string) => {
    const project = loadLSJSON<(import("@/state/Project/projectSlice").ProjectState & { chart: import("@/state/Chart/chartSlice").ChartState }) | null>(projectId, null);
    if (!project) return;
    const { chart, ...projectProps } = project;
    dispatch(setManifest(manifest));
    dispatch(updateProject(projectProps));
    dispatch(replaceChart(chart));
    setDialogOpen(false);
  };

  const handleConfirmDeleteProject = () => {
    if (!projectToDelete) return;
    const nextManifest = manifest.filter(
      (project) => project.id !== projectToDelete.id
    );
    localStorage.removeItem(projectToDelete.id);
    localStorage.setItem("manifest", JSON.stringify(nextManifest));
    setLocalManifest(nextManifest);
    dispatch(setManifest(nextManifest));
    setProjectToDelete(null);
  };

  return (
    <>
      <Dialog sx={styles.container} open={dialogOpen}>
        <Box sx={styles.titleContainer}>
          <ShapeSVG
            component={logo}
            fill={{ color: "#fff" }}
            width="4rem"
            height="4rem"
          />
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            Dinogram
          </Typography>
          <Divider sx={{ width: "100%", marginTop: "1rem" }} />
        </Box>

        <DialogContent sx={styles.dialogContent}>
          <Box sx={styles.contentContainer}>
            {manifest && manifest.length ? (
              <>
                <ManifestList
                  manifest={manifest}
                  handleLoadProject={handleLoadProject}
                  handleDeleteProject={setProjectToDelete}
                />
                <Divider />
              </>
            ) : (
              <></>
            )}

            <NewProject handleCreateNewProject={handleCreateNewProject} />
          </Box>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(projectToDelete)}
        onClose={() => setProjectToDelete(null)}
      >
        <DialogContent>
          <Typography variant="h6" component="div" gutterBottom>
            Delete project?
          </Typography>
          <Typography>
            Are you sure you want to delete "{projectToDelete?.name}"? This
            cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setProjectToDelete(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleConfirmDeleteProject}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
      {!dialogOpen ? <StateSaver /> : null}
    </>
  );
};

export default OpenProjectDialog;
