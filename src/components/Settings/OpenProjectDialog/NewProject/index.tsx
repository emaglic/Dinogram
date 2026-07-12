import { useState } from "react";
import { Box, Button, TextField, Typography } from "@mui/material";
import Styles from "./index.styles";

type NewProjectProps = {
  handleCreateNewProject: (projectName: string) => void;
};

const NewProject = ({ handleCreateNewProject }: NewProjectProps) => {
  const styles = Styles();
  const [value, setValue] = useState("");
  return (
    <Box>
      <Typography textAlign="center" variant={"h6"}>
        Create New Project
      </Typography>
      <Box sx={styles.input}>
        <TextField
          size="small"
          fullWidth
          value={value}
          onChange={(evt) => setValue(evt.target.value)}
        />
        <Button
          size="small"
          variant="contained"
          onClick={() => {
            handleCreateNewProject(value);
          }}
        >
          Create
        </Button>
      </Box>
    </Box>
  );
};

export default NewProject;
