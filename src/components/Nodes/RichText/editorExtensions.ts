import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { LineHeight, TextStyle, TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import { TableKit, TableView } from "@tiptap/extension-table";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Image from "@tiptap/extension-image";
import { ReactNodeViewRenderer } from "@tiptap/react";
import ProjectImageView from "./ProjectImage";
import { columnResizing } from "@tiptap/pm/tables";

// Tiptap leaves a previous <col> width in place when an undo restores an
// unspecified width. Clear it before the standard view applies current attrs.
class DocumentTableView extends TableView {
  update(node: Parameters<TableView["update"]>[0]) {
    this.colgroup.querySelectorAll("col").forEach(column => { column.style.width = ""; });
    return super.update(node);
  }
}

const ProjectImage = Image.extend({
  addNodeView() { return ReactNodeViewRenderer(ProjectImageView); },
}).configure({ allowBase64: true });

// The stock command styles a text mark even when configured for paragraph nodes.
const ParagraphSpacing = LineHeight.extend({
  addCommands() {
    return {
      setLineHeight: lineHeight => ({ chain }) => chain().updateAttributes("paragraph", { lineHeight }).updateAttributes("heading", { lineHeight }).run(),
      unsetLineHeight: () => ({ chain }) => chain().resetAttributes("paragraph", "lineHeight").resetAttributes("heading", "lineHeight").run(),
    };
  },
}).configure({ types: ["paragraph", "heading"] });

// Canvas editors start read-only. Register once; the plugin checks view.editable
// on each gesture, so entering edit mode later still enables column resizing.
const CanvasTableResize = Extension.create({
  name: "canvasTableResize",
  priority: 110,
  addProseMirrorPlugins() { return [columnResizing({ View: null, cellMinWidth: 25, defaultCellMinWidth: 25 })]; },
});

// Retain Quill's existing indentation/alignment/font classes on HTML import/export.
const LegacyClasses = Extension.create({
  name: "legacyClasses",
  addGlobalAttributes() {
    return [{
      types: ["paragraph", "heading", "listItem", "bulletList", "orderedList", "blockquote", "codeBlock", "textStyle", "image"],
      attributes: {
        legacyClass: {
          default: null,
          parseHTML: (element) => element.getAttribute("class"),
          renderHTML: (attributes) => attributes.legacyClass ? { class: attributes.legacyClass } : {},
        },
      },
    }];
  },
});

const LegacyTextStyle = TextStyle.extend({
  parseHTML() {
    return [...(this.parent?.() || []), { tag: "span[class]", consuming: false }];
  },
});

export const richTextExtensions = [
  StarterKit.configure({ link: { openOnClick: false, defaultProtocol: "https" } }),
  TextStyleKit.configure({ textStyle: false, lineHeight: false }),
  ParagraphSpacing,
  LegacyTextStyle,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  CanvasTableResize,
  TableKit.configure({ table: { resizable: false, View: DocumentTableView } }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Subscript,
  Superscript,
  ProjectImage,
  LegacyClasses,
];
