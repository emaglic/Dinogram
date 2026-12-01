import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Divider,
  Typography,
  Alert,
  LinearProgress,
} from "@mui/material";
import ManifestList from "./ManifestList";
import Styles from "./index.styles";
import NewProject from "./NewProject";
import getNewProject from "@/base/project";
import getNewChart from "@/base/chart";
import ShapeSVG from "@/components/Nodes/Shape/ShapeSVG";
import logo from "@/assets/logo.svg?react";
import { createProject, deleteProject, getProject, listProjects } from "@/storage/repository";
import useProjectFiles from "@/hooks/useProjectFiles";
import { useSelector } from "react-redux";
import { selectProject } from "@/state/Project/projectSlice";

type ProjectManifestItem = {
  id: string;
  name: string;
  createdDate: string;
};

const OpenProjectDialog = ({ open, onClose }: { open: boolean; onClose?: () => void }) => {
  const styles = Styles();
  const files = useProjectFiles();
  const currentProject = useSelector(selectProject);
  const [manifest, setLocalManifest] = useState<ProjectManifestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    let canceled = false;
    void listProjects().then(rows => { if (!canceled) { setLocalManifest(rows); setLoadError(""); setLoading(false); } }, () => {
      if (!canceled) { setLoadError("Browser storage could not be opened. Check storage permissions and reload to retry."); setLoading(false); }
    });
    return () => { canceled = true; };
  }, [open]);
  const [projectToDelete, setProjectToDelete] =
    useState<ProjectManifestItem | null>(null);

  const handleCreateNewProject = (projectName: string) => {
    if (!projectName.trim()) return;
    void files.run("Creating project…", async () => {
      const record = await createProject({ project: getNewProject(projectName.trim()), chart: getNewChart() });
      await files.openProject(record);
    });
  };

  const handleLoadProject = (projectId: string) => {
    void files.run("Opening project…", async () => { await files.openProject(await getProject(projectId)); });
  };

  const handleConfirmDeleteProject = () => {
    if (!projectToDelete) return;
    void files.run("Deleting project…", async () => {
      if (files.active && currentProject.id === projectToDelete.id) await files.closeProject();
      await deleteProject(projectToDelete.id);
      setLocalManifest(await listProjects());
      setProjectToDelete(null);
    });
  };

  return (
    <>
      <Dialog sx={styles.container} open={open} onClose={files.busy ? undefined : onClose}>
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
          <Typography variant="body2" sx={{ mt: 1 }}>Projects are saved in this browser. Export a .dinogram file to keep a portable copy.</Typography>
          <Button disabled={!!files.busy || !!loadError} onClick={() => input.current?.click()}>Import project file</Button>
          <input ref={input} type="file" accept=".dinogram" hidden aria-label="Open Dinogram project file" onChange={event => {
            const file = event.target.files?.[0]; event.target.value = "";
            if (file) void files.run("Importing project…", () => files.importProject(file));
          }} />
        </Box>

        <DialogContent sx={styles.dialogContent}>
          <Box sx={styles.contentContainer}>
            {loading && <LinearProgress />}
            {loadError && <Alert severity="error">{loadError}</Alert>}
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

            {!loading && !loadError && <NewProject handleCreateNewProject={handleCreateNewProject} />}
          </Box>
        </DialogContent>
        {onClose && <DialogActions><Button onClick={onClose}>Back to project</Button></DialogActions>}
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
    </>
  );
};

export default OpenProjectDialog;
