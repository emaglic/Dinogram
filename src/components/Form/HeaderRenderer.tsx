import { withJsonFormsControlProps } from "@jsonforms/react";
import CustomHeader, {
  CustomHeaderProps,
} from "./CustomComponents/CustomHeader";

interface UISchema {
  type: "Header" | "Control";
  label: string;
  options?: {
    variant: CustomHeaderProps["variant"];
    divider?: CustomHeaderProps["divider"];
    margin?: CustomHeaderProps["margin"];
  };
}

type RendererProps = import("@jsonforms/core").ControlProps;

const HeaderRenderer = ({ uischema: element }: RendererProps) => {
  const uischema = element as UISchema;
  return (
    <CustomHeader
      label={uischema.label}
      variant={uischema.options?.variant}
      divider={uischema.options?.divider}
      margin={uischema.options?.margin}
    />
  );
};

// Wrap it so JSON Forms can inject props
const ConnectedHeaderRenderer = withJsonFormsControlProps(HeaderRenderer);
export default ConnectedHeaderRenderer;
