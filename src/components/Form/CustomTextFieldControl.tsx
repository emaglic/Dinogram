import { withJsonFormsControlProps } from "@jsonforms/react";
import type { ControlElement, ControlProps } from "@jsonforms/core";
import CustomTextField from "@/components/Form/CustomComponents/CustomTextField";
import { UpdateType } from "./CustomComponents/updateType";

type Props = ControlProps;

const CustomTextFieldControl = ({
  data,
  handleChange,
  path,
  uischema,
  schema,
}: Props) => {
  const schemaOptions = (schema as Props["schema"] & {
    options?: { updateType?: UpdateType; defaultValue?: string | number };
  }).options;
  const label = (uischema as ControlElement).label;
  return (
    <CustomTextField
      type={schema.type === "number" || schema.type === "integer" ? schema.type : "text"}
      label={typeof label === "string" ? label : undefined}
      value={data}
      updateType={schemaOptions?.updateType || UpdateType.CHANGE}
      options={uischema.options}
      updateValue={(newValue) => handleChange(path, newValue)}
    />
  );
};

const ConnectedCustomTextFieldControl = withJsonFormsControlProps(CustomTextFieldControl);
export default ConnectedCustomTextFieldControl;
