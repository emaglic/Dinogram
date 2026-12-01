import { Box } from "@mui/material";
import nodeTypes from "@/base/nodes";
import { useTheme } from "@mui/material/styles";
import Styles from "./index.style";
import BasicNodeGenerator from "./BasicGenerator";
import ShapePicker from "@/components/Nodes/Shape/ShapePicker";
import MediaButton from "@/components/ProjectFiles/MediaButton";

const FloatingControlBar = () => {
  const theme = useTheme();
  const styles = Styles(theme);

  return (
    <Box sx={styles.container}>
      <ShapePicker />
      <BasicNodeGenerator
        type={nodeTypes.text.type}
        label={nodeTypes.text.label}
        Icon={nodeTypes.text.icon}
        defaultData={nodeTypes.text.defaultData}
      />
      <MediaButton kind="image" />
      <MediaButton kind="video" />
      <BasicNodeGenerator
        type={nodeTypes.richText.type}
        label={nodeTypes.richText.label}
        Icon={nodeTypes.richText.icon}
        defaultData={nodeTypes.richText.defaultData}
      />
      <BasicNodeGenerator
        type={nodeTypes.code.type}
        label={nodeTypes.code.label}
        Icon={nodeTypes.code.icon}
        defaultData={nodeTypes.code.defaultData}
      />
      <BasicNodeGenerator
        type={nodeTypes.drawing.type}
        label={nodeTypes.drawing.label}
        Icon={nodeTypes.drawing.icon}
        defaultData={nodeTypes.drawing.defaultData}
      />
      <BasicNodeGenerator
        type={nodeTypes.web.type}
        label={nodeTypes.web.label}
        Icon={nodeTypes.web.icon}
        defaultData={nodeTypes.web.defaultData}
      />
    </Box>
  );
};

export default FloatingControlBar;
