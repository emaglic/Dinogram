import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TextStyle, TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";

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
  StarterKit.configure({ link: { openOnClick: false, defaultProtocol: "https" }, trailingNode: false }),
  TextStyleKit.configure({ textStyle: false }),
  LegacyTextStyle,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  Image.configure({ allowBase64: true }),
  LegacyClasses,
];
