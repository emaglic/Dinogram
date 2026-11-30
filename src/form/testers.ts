import { and, not, or, rankWith, schemaMatches, schemaTypeIs, scopeEndsWith, type UISchemaElement } from "@jsonforms/core";
const hasEnum = schemaMatches(schema => schema.enum !== undefined && Array.isArray(schema.enum));
export const colorPickerControlTester = rankWith(3, or(scopeEndsWith("color"), scopeEndsWith("backgroundColor")));
export const CustomSelectTester = rankWith(3, hasEnum);
export const CustomTextFieldTester = rankWith(3, and(or(schemaTypeIs("string"), schemaTypeIs("number")), not(hasEnum)));
export const headerTester = (uischema: UISchemaElement) => uischema.type === "Header" ? 1 : -1;
