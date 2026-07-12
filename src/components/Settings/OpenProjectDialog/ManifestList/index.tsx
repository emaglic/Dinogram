import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.styles";
import CloseIcon from "@mui/icons-material/Close";

type ProjectManifestItem = {
  id: string;
  name: string;
  createdDate: string;
};

type ManifestListProps = {
  manifest: ProjectManifestItem[];
  handleLoadProject: (projectId: string) => void;
  handleDeleteProject: (project: ProjectManifestItem) => void;
};

const formatCreatedDate = (createdDate: string) => {
  const date = new Date(createdDate);
  if (Number.isNaN(date.getTime())) return createdDate;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour24 = date.getHours();
  const hour12 = hour24 % 12 || 12;
  const hour = String(hour12).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  const second = String(date.getSeconds()).padStart(2, "0");
  const period = hour24 >= 12 ? "PM" : "AM";

  return `${year}/${month}/${day} ${hour}:${minute}:${second} ${period}`;
};

const ManifestList = ({
  manifest,
  handleLoadProject,
  handleDeleteProject,
}: ManifestListProps) => {
  const theme = useTheme();
  const styles = Styles(theme);

  if (!manifest || !manifest.length) {
    return <Typography>No projects found</Typography>;
  }

  return (
    <Box sx={styles.container}>
      <Box sx={styles.itemHeader}>
        <Typography sx={styles.headerName}>Project</Typography>
        <Typography sx={styles.itemDate}>Created Date</Typography>
        <Box />
      </Box>
      <Box sx={styles.items}>
        {manifest.map((item) => (
          <Box
            sx={styles.item}
            onClick={() => {
              handleLoadProject(item.id);
            }}
            key={item.id}
          >
            <Tooltip title={item.name}>
              <Typography noWrap sx={styles.itemName}>
                {item.name}
              </Typography>
            </Tooltip>
            <Typography sx={styles.itemDateValue}>
              <Box component="span" sx={styles.mobileDateLabel}>
                Created Date:{" "}
              </Box>
              {formatCreatedDate(item.createdDate)}
            </Typography>
            <Tooltip title="Delete project">
              <IconButton
                aria-label={`Delete ${item.name}`}
                size="small"
                sx={styles.deleteButton}
                onClick={(event) => {
                  event.stopPropagation();
                  handleDeleteProject(item);
                }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default ManifestList;
