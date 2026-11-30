import { withJsonFormsControlProps } from "@jsonforms/react";
import ColorPicker from "@/components/Controls/ColorPicker";

type RatingControlProps = import("@jsonforms/core").ControlProps;

const ColorPickerControl = ({
  data,
  handleChange,
  path,
  uischema,
}: RatingControlProps) => (
  <ColorPicker
    value={data}
    label={typeof (uischema as import("@jsonforms/core").ControlElement).label === "string" ? (uischema as import("@jsonforms/core").ControlElement).label as string : undefined}
    updateValue={(newValue: string) => handleChange(path, newValue)}
  />
);

const ConnectedColorPickerControl = withJsonFormsControlProps(ColorPickerControl);
export default ConnectedColorPickerControl;
