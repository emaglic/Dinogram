import { JsonForms } from "@jsonforms/react";
import { useDispatch, useSelector } from "react-redux";
import { updateEdge, updateNode } from "@/state/Chart/chartSlice";
import { Box } from "@mui/material";
import Styles from "./index.style";
import schemaGenerator from "@/form/SchemaGenerator";
import { selectIsDragging } from "@/state/Settings/settingsSlice";
import { renderers, materialCells } from "@/form/renderers";
import MediaProperties from "@/components/ProjectFiles/MediaProperties";
import type { ChartNode } from "@/types/chart/nodes";

const ElementProperties = ({ selectedChartElements }: { selectedChartElements: (import("@/types/chart/nodes").ChartNode | import("@/types/chart/edges").ChartEdge)[] }) => {
  const styles = Styles();
  const dispatch = useDispatch();
  const element = selectedChartElements[0];
  const isDragging = useSelector(selectIsDragging);

  /*   const renderers = [
    ...materialRenderers,
    { tester: headerTester, renderer: HeaderRenderer },
    { tester: colorPickerControlTester, renderer: ColorPickerControl },
    { tester: CustomTextFieldTester, renderer: CustomTextFieldControl },
  ]; */

  const schemas = schemaGenerator
    .setBase(element.data.type)
    .setElement(element.type || "")
    .getSchema();
  const schema = schemas.schema;
  const uischema = schemas.uischema;

  const handleChange = (newData: unknown) => {
    if (isDragging) return;
    // if (JSON.stringify(data) === JSON.stringify(element)) return;
    if (element.data.type === "node") {
      dispatch(updateNode(newData));
    } else if (element.data.type === "edge") {
      dispatch(updateEdge(newData));
    }
  };

  return (
    <Box sx={styles.container}>
      {element.data.type === "node" && <MediaProperties node={element as ChartNode} />}
      <JsonForms
        schema={schema}
        uischema={uischema}
        data={element}
        renderers={renderers}
        cells={materialCells}
        onChange={({ data }) => handleChange(data)}
      />
    </Box>
  );
};

export default ElementProperties;
