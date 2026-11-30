import { useDispatch, useSelector } from "react-redux";
import Styles from "./index.style";
import { JsonForms } from "@jsonforms/react";
import { renderers, materialCells } from "@/form/renderers";
import schemaDefinitions from "@/form";
import {
  selectProject,
  updateProject
} from "@/state/Project/projectSlice";
import { updateManifest } from "@/state/Manifest/manifestSlice";
import { Box } from "@mui/material";

const Settings = () => {
  const styles = Styles();
  const dispatch = useDispatch();
  const project = useSelector(selectProject);

  const handleChange = (data: import("@/state/Project/projectSlice").ProjectState) => {
    dispatch(updateManifest(data));
    dispatch(updateProject(data));
  };

  const schema = schemaDefinitions.settings.schema;
  const uischema = schemaDefinitions.settings.uischema;

  return (
    <Box sx={styles.container}>
      <JsonForms
        schema={schema}
        uischema={uischema}
        data={project}
        renderers={renderers}
        cells={materialCells}
        onChange={({ data }) => handleChange(data)}
      />
    </Box>
  );
};

export default Settings;
