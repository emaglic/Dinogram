import _ from "lodash";
import schemaDefinitions from ".";
import type { JsonSchema, UISchemaElement } from "@jsonforms/core";
type LayoutSchema = UISchemaElement & { elements?: UISchemaElement[] };
const definitions: Record<string, { schema: JsonSchema; uischema: LayoutSchema }> = schemaDefinitions;

class SchemaGenerator {
  baseSchema: JsonSchema | null = null;
  baseUISchema: LayoutSchema | null = null;
  elementSchema: JsonSchema | null = null;
  elementUISchema: LayoutSchema | null = null;

  constructor() {}

  setBase(type: string) {
    switch (type) {
      case "node":
        this.baseSchema = definitions[type].schema;
        this.baseUISchema = definitions[type].uischema;
        break;

      case "edge":
        this.baseSchema = definitions[type].schema;
        this.baseUISchema = definitions[type].uischema;
        break;
    }
    return this;
  }

  setElement(type: string) {
    this.elementSchema = definitions[type]?.schema || {};
    this.elementUISchema = definitions[type]?.uischema || null;
    return this;
  }

  getSchema() {
    const schema = _.merge({}, this.baseSchema, this.elementSchema);
    const uischema = _.cloneDeep(this.baseUISchema) || undefined;
    if (this.elementUISchema?.elements && uischema?.elements) {
      uischema.elements.push(...this.elementUISchema.elements);
    }
    return { schema, uischema };
  }
}

export default new SchemaGenerator();
