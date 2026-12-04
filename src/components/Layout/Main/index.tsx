import useSidebarWorkspace from "@/hooks/useSidebarWorkspace";
import SidebarWorkspaceProvider from "@/components/Layout/Sidebar/WorkspaceProvider";
import Chart from "@/components/Layout/Chart";
import Header from "@/components/Layout/Header";
import Styles from "./index.style";
import { Box } from "@mui/material";
import FloatingControlBar from "@/components/Layout/Controls/Left";
import TopControls from "@/components/Layout/Controls/Top";
import Sidebar from "@/components/Layout/Sidebar";
import KeyboardEvents from "@/components/Settings/KeyboardEvents";
import { ReactFlowProvider } from "@xyflow/react";
import ProjectFilesProvider from "@/components/ProjectFiles/ProjectFilesProvider";
import { useSelector } from "react-redux";
import { selectProject } from "@/state/Project/projectSlice";

const Main = ({ initialPicker = false }: { initialPicker?: boolean }) => {
  const styles = Styles();
  const projectId = useSelector(selectProject).id;

  const { layout, setExpanded } = useSidebarWorkspace();
  const leftPanelExpanded = layout.left.expanded, rightPanelExpanded = layout.right.expanded;
  const setLeftPanelExpanded = (value: boolean) => setExpanded('left', value);
  const setRightPanelExpanded = (value: boolean) => setExpanded('right', value);

  return (
    <>
      <ReactFlowProvider>
        <ProjectFilesProvider initialPicker={initialPicker}>
        <KeyboardEvents />
        <Box sx={styles.container}>
          <Header leftExpanded={leftPanelExpanded} rightExpanded={rightPanelExpanded} toggleLeft={() => setLeftPanelExpanded(!leftPanelExpanded)} toggleRight={() => setRightPanelExpanded(!rightPanelExpanded)} />
          <TopControls />
          <Box
            sx={{
              ...styles.lowerContainer,
              gridTemplateColumns: `${
                leftPanelExpanded ? "auto" : "auto"
              } auto 1fr ${rightPanelExpanded ? "auto" : "auto"}`,
            }}
          >
            <Sidebar
              side="left"
              defaultTab={0}
              expanded={leftPanelExpanded}
              setExpanded={setLeftPanelExpanded}
            />
            <FloatingControlBar />
            <Chart key={projectId} />
            <Sidebar
              side="right"
              defaultTab={1}
              expanded={rightPanelExpanded}
              setExpanded={setRightPanelExpanded}
            />
          </Box>
        </Box>
        </ProjectFilesProvider>
      </ReactFlowProvider>
    </>
  );
};

export default function WorkspaceMain(props: { initialPicker?: boolean }) {
  return <SidebarWorkspaceProvider><Main {...props} /></SidebarWorkspaceProvider>;
}
