import { WebNode } from "./web";
import { RichTextNode } from "./richText";
import { ShapeNode } from "./shape";
import type { BaseNodeData, Node } from "./base";

export type ChartNode = WebNode | RichTextNode | ShapeNode | Node<BaseNodeData>;
