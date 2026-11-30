import { useEditorState, type Editor } from "@tiptap/react";
import FormatBold from "@mui/icons-material/FormatBold";
import FormatItalic from "@mui/icons-material/FormatItalic";
import FormatUnderlined from "@mui/icons-material/FormatUnderlined";
import InsertLink from "@mui/icons-material/InsertLink";
import FormatListNumbered from "@mui/icons-material/FormatListNumbered";
import FormatListBulleted from "@mui/icons-material/FormatListBulleted";
import FormatClear from "@mui/icons-material/FormatClear";

export default function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({ editor, selector: ({ editor: current }) => ({
    bold: current.isActive("bold"), italic: current.isActive("italic"), underline: current.isActive("underline"),
    link: current.isActive("link"), orderedList: current.isActive("orderedList"), bulletList: current.isActive("bulletList"),
    heading: [1, 2, 3].find((level) => current.isActive("heading", { level })) || 0,
  }) });
  const editLink = () => {
    const url = window.prompt("Link URL (leave empty to remove)", editor.getAttributes("link").href || "");
    if (url === null) return;
    if (!url.trim()) { editor.chain().focus().extendMarkRange("link").unsetLink().run(); return; }
    const href = /^(https?:|mailto:|tel:)/i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };
  const actions = [
    { label: "Bold", active: state.bold, Icon: FormatBold, run: () => editor.chain().focus().toggleBold().run() },
    { label: "Italic", active: state.italic, Icon: FormatItalic, run: () => editor.chain().focus().toggleItalic().run() },
    { label: "Underline", active: state.underline, Icon: FormatUnderlined, run: () => editor.chain().focus().toggleUnderline().run() },
    { label: "Link", active: state.link, Icon: InsertLink, run: editLink },
    { label: "Numbered list", active: state.orderedList, Icon: FormatListNumbered, run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: "Bullet list", active: state.bulletList, Icon: FormatListBulleted, run: () => editor.chain().focus().toggleBulletList().run() },
    { label: "Clear formatting", active: false, Icon: FormatClear, run: () => editor.chain().focus().unsetAllMarks().clearNodes().run() },
  ];
  return (
    <div className="rich-text-toolbar nodrag" role="toolbar" aria-label="Text formatting">
      <select aria-label="Text style" value={state.heading} onChange={(event) => {
        const level = Number(event.target.value);
        if (level === 1 || level === 2 || level === 3) editor.chain().focus().setHeading({ level }).run();
        else editor.chain().focus().setParagraph().run();
      }}>
        <option value="0">Normal</option><option value="1">Heading 1</option>
        <option value="2">Heading 2</option><option value="3">Heading 3</option>
      </select>
      {actions.map(({ label, active, Icon, run }) => (
        <button type="button" key={label} aria-label={label} title={label} aria-pressed={active}
          onMouseDown={(event) => event.preventDefault()} onClick={run}><Icon fontSize="small" /></button>
      ))}
    </div>
  );
}
