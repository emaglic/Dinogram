import { withJsonFormsControlProps } from "@jsonforms/react";
import type { ControlElement, ControlProps } from "@jsonforms/core";
import CustomSelect from "@/components/Form/CustomComponents/CustomSelect";
import { UpdateType } from "./CustomComponents/updateType";

type Props = ControlProps;

const CustomSelectControl = ({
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
    <CustomSelect
      type={schema.type === "number" || schema.type === "integer" ? schema.type : "text"}
      label={typeof label === "string" ? label : undefined}
      value={data}
      updateType={schemaOptions?.updateType || UpdateType.CHANGE}
      uiSchemaOptions={uischema.options}
      schemaOptions={schemaOptions}
      selectOptions={schema.enum || []}
      updateValue={(newValue) => handleChange(path, newValue)}
    />
  );
};

const ConnectedCustomSelectControl = withJsonFormsControlProps(CustomSelectControl);
export default ConnectedCustomSelectControl;
