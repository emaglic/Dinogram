import type { EditorHistory } from "@/utils/editorHistory";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { Divider, ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import Undo from "@mui/icons-material/Undo";
import Redo from "@mui/icons-material/Redo";
import FormatBold from "@mui/icons-material/FormatBold";
import FormatItalic from "@mui/icons-material/FormatItalic";
import FormatUnderlined from "@mui/icons-material/FormatUnderlined";
import FormatColorText from "@mui/icons-material/FormatColorText";
import FormatColorFill from "@mui/icons-material/FormatColorFill";
import FormatAlignLeft from "@mui/icons-material/FormatAlignLeft";
import FormatAlignCenter from "@mui/icons-material/FormatAlignCenter";
import FormatAlignRight from "@mui/icons-material/FormatAlignRight";
import FormatAlignJustify from "@mui/icons-material/FormatAlignJustify";
import FormatListBulleted from "@mui/icons-material/FormatListBulleted";
import FormatListNumbered from "@mui/icons-material/FormatListNumbered";
import Checklist from "@mui/icons-material/Checklist";
import InsertLink from "@mui/icons-material/InsertLink";
import Add from "@mui/icons-material/Add";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import ArrowDropDown from "@mui/icons-material/ArrowDropDown";
import TableChartOutlined from "@mui/icons-material/TableChartOutlined";
import ImageOutlined from "@mui/icons-material/ImageOutlined";
import HorizontalRule from "@mui/icons-material/HorizontalRule";
import Check from "@mui/icons-material/Check";
import type { AssetInfo } from "@/storage/types";
import { richTextAssetSource } from "@/storage/richTextAssets";
import { EditorMenu, EditorPopover } from "./EditorPopup";
import TablePicker from "./TablePicker";

type Props = { assetHistory?:Pick<EditorHistory,"undo"|"redo"|"canUndo"|"canRedo">; editor: Editor; owner: string; assets: AssetInfo[]; busy: boolean; onImages: (files: File[]) => void; onTableMenu: (anchor: HTMLElement) => void };
type Panel = "insert" | "table" | "more" | "paragraph" | "color" | "highlight" | "assets";
const fonts = ["Arial", "Georgia", "Times New Roman", "Verdana", "Courier New"];
const sizes = [10, 12, 14, 16, 18, 20, 24, 32, 48, 64];
const palette = ["#000000", "#434343", "#666666", "#999999", "#cccccc", "#ffffff", "#980000", "#ff0000", "#ff9900", "#ffff00", "#00ff00", "#00ffff", "#4a86e8", "#0000ff", "#9900ff", "#ff00ff", "#f4cccc", "#fce5cd", "#fff2cc", "#d9ead3", "#d0e0e3", "#c9daf8", "#d9d2e9", "#ead1dc"];
function colorHex(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  const rgb = /^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/i.exec(value);
  return rgb ? `#${rgb.slice(1, 4).map(n => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}` : fallback;
}
export default function Toolbar({ assetHistory, editor, owner, assets, busy, onImages, onTableMenu }: Props) {
  const fileInput = useRef<HTMLInputElement>(null), toolbar = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [popup, setPopup] = useState<{ panel: Panel; anchor: HTMLElement } | null>(null);
  const [customColor, setCustomColor] = useState("#000000");
  useEffect(() => {
    const element = toolbar.current; if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width)); observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const state = useEditorState({ editor, selector: ({ editor: e }) => ({
    bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"),
    subscript: e.isActive("subscript"), superscript: e.isActive("superscript"), code: e.isActive("code"),
    blockquote: e.isActive("blockquote"), codeBlock: e.isActive("codeBlock"), taskList: e.isActive("taskList"),
    orderedList: e.isActive("orderedList"), bulletList: e.isActive("bulletList"), link: e.isActive("link"), table: e.isActive("table"),
    heading: [1, 2, 3, 4, 5, 6].find(level => e.isActive("heading", { level })) || 0,
    style: e.getAttributes("textStyle"), lineHeight: e.getAttributes("paragraph").lineHeight || e.getAttributes("heading").lineHeight || "",
    align: ["left", "center", "right", "justify"].find(textAlign => e.isActive({ textAlign })) || "left",
    canUndo: e.can().undo(), canRedo: e.can().redo(),
  }) });
  const visible = { history: width >= 540, style: width >= 300, family: width >= 860, size: width >= 620, format: width >= 570, colors: width >= 740, link: width >= 800, paragraph: width >= 680 };
  const close = () => { setPopup(null); if (!editor.isDestroyed) editor.commands.focus(); };
  const run = (action: () => unknown) => { setPopup(null); action(); };
  const editLink = () => {
    setPopup(null);
    const value = window.prompt("Link URL (leave empty to remove)", editor.getAttributes("link").href || "");
    if (value === null) { editor.commands.focus(); return; }
    if (!value.trim()) { editor.chain().focus().extendMarkRange("link").unsetLink().run(); return; }
    const href = /^(https?:|mailto:|tel:)/i.test(value.trim()) ? value.trim() : `https://${value.trim()}`;
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };
  const icon = (label: string, content: ReactNode, action: () => unknown, active?: boolean, disabled = false) => <button type="button" className="rt-tool-button" aria-label={label} title={label} aria-pressed={active} disabled={disabled} onMouseDown={event => event.preventDefault()} onClick={() => action()}>{content}</button>;
  const menuButton = (label: string, panel: Panel, content: ReactNode, className = "") => <button type="button" className={`rt-tool-button ${className}`} aria-label={label} title={label} aria-haspopup={panel === "color" || panel === "highlight" ? "dialog" : "menu"} aria-expanded={popup?.panel === panel} onMouseDown={event => event.preventDefault()} onClick={event => {
    if (panel === "color" || panel === "highlight") setCustomColor(colorHex(panel === "color" ? state.style.color : state.style.backgroundColor, panel === "color" ? "#000000" : "#ffff00"));
    setPopup({ panel, anchor: event.currentTarget });
  }}>{content}</button>;
  const item = (label: string, action: () => unknown, active?: boolean, disabled = false, glyph?: ReactNode) => <MenuItem key={label} disabled={disabled} selected={active} role={active === undefined ? "menuitem" : "menuitemcheckbox"} aria-checked={active} onClick={() => run(action)}>
    <ListItemIcon>{active ? <Check fontSize="small" /> : glyph}</ListItemIcon><ListItemText>{label}</ListItemText>
  </MenuItem>;
  const styleSelect = <select aria-label="Text style" className="rt-style-select" value={state.heading} onChange={event => {
    const level = Number(event.target.value); if (level >= 1 && level <= 6) editor.chain().focus().setHeading({ level: level as 1 | 2 | 3 | 4 | 5 | 6 }).run(); else editor.chain().focus().setParagraph().run();
  }}><option value="0">Normal text</option>{[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>Heading {n}</option>)}</select>;
  const fontSelect = <select aria-label="Font family" className="rt-font-select" value={state.style.fontFamily || ""} onChange={event => event.target.value ? editor.chain().focus().setFontFamily(event.target.value).run() : editor.chain().focus().unsetFontFamily().run()}>
    <option value="">Default font</option>{fonts.map(font => <option key={font}>{font}</option>)}{state.style.fontFamily && !fonts.includes(state.style.fontFamily) && <option>{state.style.fontFamily}</option>}
  </select>;
  const sizeSelect = <select aria-label="Font size" className="rt-size-select" value={state.style.fontSize || ""} onChange={event => event.target.value ? editor.chain().focus().setFontSize(event.target.value).run() : editor.chain().focus().unsetFontSize().run()}>
    <option value="">Size</option>{sizes.map(size => <option key={size} value={`${size}px`}>{size}</option>)}{state.style.fontSize && !sizes.some(n => `${n}px` === state.style.fontSize) && <option value={state.style.fontSize}>{state.style.fontSize}</option>}
  </select>;
  const alignmentIcon = state.align === "center" ? <FormatAlignCenter /> : state.align === "right" ? <FormatAlignRight /> : state.align === "justify" ? <FormatAlignJustify /> : <FormatAlignLeft />;
  const alignItems = ["left", "center", "right", "justify"].map(align => item(`Align ${align}`, () => editor.chain().focus().setTextAlign(align).run(), state.align === align));
  const listItems = [item("Bullet list", () => editor.chain().focus().toggleBulletList().run(), state.bulletList, false, <FormatListBulleted fontSize="small" />), item("Numbered list", () => editor.chain().focus().toggleOrderedList().run(), state.orderedList, false, <FormatListNumbered fontSize="small" />), item("Checklist", () => editor.chain().focus().toggleTaskList().run(), state.taskList, false, <Checklist fontSize="small" />)];
  const colorPanel = popup?.panel === "color" || popup?.panel === "highlight";
  const applyColor = (color: string) => run(() => popup?.panel === "highlight" ? editor.chain().focus().setBackgroundColor(color).run() : editor.chain().focus().setColor(color).run());
  return <div className="rich-text-toolbar-shell"><div ref={toolbar} className="rich-text-toolbar nodrag nopan" role="toolbar" aria-label="Text formatting">
    {visible.history && <><div className="rt-tool-group">{icon("Undo text edit", <Undo />, () => assetHistory?assetHistory.undo():editor.chain().focus().undo().run(), undefined, !(assetHistory?assetHistory.canUndo():state.canUndo))}{icon("Redo text edit", <Redo />, () => assetHistory?assetHistory.redo():editor.chain().focus().redo().run(), undefined, !(assetHistory?assetHistory.canRedo():state.canRedo))}</div><span className="rt-tool-separator" /></>}
    {visible.style && styleSelect}{visible.family && fontSelect}{visible.size && sizeSelect}
    {visible.style && <span className="rt-tool-separator" />}
    {icon("Bold", <FormatBold />, () => editor.chain().focus().toggleBold().run(), state.bold)}
    {visible.format && <>{icon("Italic", <FormatItalic />, () => editor.chain().focus().toggleItalic().run(), state.italic)}{icon("Underline", <FormatUnderlined />, () => editor.chain().focus().toggleUnderline().run(), state.underline)}</>}
    {visible.colors && <>{menuButton("Text color", "color", <span className="rt-color-icon" style={{ borderColor: colorHex(state.style.color, "#000000") }}><FormatColorText /></span>)}{menuButton("Highlight color", "highlight", <span className="rt-color-icon" style={{ borderColor: colorHex(state.style.backgroundColor, "#ffff00") }}><FormatColorFill /></span>)}</>}
    {visible.link && icon("Link", <InsertLink />, editLink, state.link)}
    {visible.paragraph && menuButton("Paragraph formatting", "paragraph", alignmentIcon)}
    <span className="rt-toolbar-spacer" />
    {state.table && <button type="button" className="rt-tool-button" aria-label="Table actions" title="Table actions" aria-haspopup="menu" onMouseDown={event => event.preventDefault()} onClick={event => onTableMenu(event.currentTarget)}><TableChartOutlined /></button>}
    {menuButton("Insert", "insert", <><Add />{width >= 400 && <span>Insert</span>}<ArrowDropDown className="rt-small-arrow" /></>, "rt-insert-button")}
    {menuButton("More formatting", "more", <MoreHoriz />)}
    <input ref={fileInput} type="file" hidden accept="image/*" aria-label="Insert image files" multiple onChange={event => { const picked = Array.from(event.target.files ?? []); event.target.value = ""; if (picked.length) onImages(picked); }} />
    <EditorMenu owner={owner} label={popup?.panel === "insert" ? "Insert content" : popup?.panel === "paragraph" ? "Paragraph formatting" : popup?.panel === "assets" ? "Project images" : "More formatting"}
      open={!!popup && !colorPanel && popup.panel !== "table"} anchorEl={popup?.anchor} onClose={close}>
      {popup?.panel === "insert" && [
        item("Table", () => setPopup({ ...popup, panel: "table" }), undefined, false, <TableChartOutlined fontSize="small" />),
        <MenuItem key="insert-image" disabled={busy} onClick={() => { setPopup(null); fileInput.current?.click(); }}><ListItemIcon><ImageOutlined fontSize="small" /></ListItemIcon><ListItemText>Insert image</ListItemText></MenuItem>,
        item("Project images", () => setPopup({ ...popup, panel: "assets" }), undefined, busy || !assets.some(a => a.kind === "image"), <ImageOutlined fontSize="small" />),
        <Divider key="insert-divider" />, item("Horizontal rule", () => editor.chain().focus().setHorizontalRule().run(), undefined, false, <HorizontalRule fontSize="small" />),
      ]}
      {popup?.panel === "assets" && assets.filter(a => a.kind === "image").map(asset => item(asset.name, () => editor.chain().focus().setImage({ src: richTextAssetSource(asset.id), alt: "", title: asset.name, width: Math.min(480, asset.width || 480) }).run(), undefined, busy, <ImageOutlined fontSize="small" />))}
      {popup?.panel === "paragraph" && [alignItems, <Divider key="align-divider" />, listItems, <Divider key="list-divider" />,
        <li key="spacing" role="presentation" className="rt-menu-fields" onKeyDown={event => { if (event.key !== "Escape") event.stopPropagation(); }}><label>Line spacing<select aria-label="Line spacing" value={state.lineHeight} onChange={event => event.target.value ? editor.chain().focus().setLineHeight(event.target.value).run() : editor.chain().focus().unsetLineHeight().run()}><option value="">Default</option>{["1", "1.15", "1.5", "2"].map(value => <option key={value}>{value}</option>)}{state.lineHeight && !["1", "1.15", "1.5", "2"].includes(state.lineHeight) && <option>{state.lineHeight}</option>}</select></label></li>,
        item("Indent list", () => editor.chain().focus().sinkListItem(state.taskList ? "taskItem" : "listItem").run(), undefined, !editor.can().sinkListItem(state.taskList ? "taskItem" : "listItem")),
        item("Outdent list", () => editor.chain().focus().liftListItem(state.taskList ? "taskItem" : "listItem").run(), undefined, !editor.can().liftListItem(state.taskList ? "taskItem" : "listItem")),
      ]}
      {popup?.panel === "more" && [
        <li key="font-fields" role="presentation" className="rt-menu-fields" onKeyDown={event => { if (event.key !== "Escape") event.stopPropagation(); }}>{!visible.style && <label>Style{styleSelect}</label>}{!visible.family && <label>Font{fontSelect}</label>}{!visible.size && <label>Size{sizeSelect}</label>}</li>,
        !visible.history && item("Undo text edit", () => assetHistory?assetHistory.undo():editor.chain().focus().undo().run(), undefined, !(assetHistory?assetHistory.canUndo():state.canUndo), <Undo fontSize="small" />),
        !visible.history && item("Redo text edit", () => assetHistory?assetHistory.redo():editor.chain().focus().redo().run(), undefined, !(assetHistory?assetHistory.canRedo():state.canRedo), <Redo fontSize="small" />),
        !visible.format && item("Italic", () => editor.chain().focus().toggleItalic().run(), state.italic, false, <FormatItalic fontSize="small" />),
        !visible.format && item("Underline", () => editor.chain().focus().toggleUnderline().run(), state.underline, false, <FormatUnderlined fontSize="small" />),
        !visible.colors && item("Text color", () => { setCustomColor(colorHex(state.style.color, "#000000")); setPopup({ ...popup, panel: "color" }); }, undefined, false, <FormatColorText fontSize="small" />),
        !visible.colors && item("Highlight color", () => { setCustomColor(colorHex(state.style.backgroundColor, "#ffff00")); setPopup({ ...popup, panel: "highlight" }); }, undefined, false, <FormatColorFill fontSize="small" />),
        !visible.link && item("Link", editLink, state.link, false, <InsertLink fontSize="small" />),
        !visible.paragraph && item("Paragraph formatting", () => setPopup({ ...popup, panel: "paragraph" }), undefined, false, alignmentIcon),
        <Divider key="more-divider" />,
        item("Strikethrough", () => editor.chain().focus().toggleStrike().run(), state.strike),
        item("Subscript", () => editor.chain().focus().unsetSuperscript().toggleSubscript().run(), state.subscript),
        item("Superscript", () => editor.chain().focus().unsetSubscript().toggleSuperscript().run(), state.superscript),
        item("Quote", () => editor.chain().focus().toggleBlockquote().run(), state.blockquote),
        item("Inline code", () => editor.chain().focus().toggleCode().run(), state.code),
        item("Code block", () => editor.chain().focus().toggleCodeBlock().run(), state.codeBlock),
        <Divider key="clear-divider" />,
        item("Remove highlight", () => editor.chain().focus().unsetBackgroundColor().run()),
        item("Clear formatting", () => editor.chain().focus().unsetAllMarks().clearNodes().unsetTextAlign().unsetLineHeight().run()),
      ]}
    </EditorMenu>
    <EditorPopover owner={owner} label="Insert table" open={popup?.panel === "table"} anchorEl={popup?.anchor} onClose={close} anchorOrigin={{ vertical: "bottom", horizontal: "left" }}>
      <TablePicker disabled={state.table} onInsert={(rows, columns) => run(() => editor.chain().focus().insertTable({ rows, cols: columns, withHeaderRow: true }).run())} />
    </EditorPopover>
    <EditorPopover owner={owner} label={popup?.panel === "highlight" ? "Highlight color" : "Text color"} open={!!colorPanel} anchorEl={popup?.anchor} onClose={close} anchorOrigin={{ vertical: "bottom", horizontal: "left" }}>
      <div className="rt-color-panel"><strong>{popup?.panel === "highlight" ? "Highlight color" : "Text color"}</strong>
        <div className="rt-color-grid">{palette.map(color => <button type="button" key={color} aria-label={`Apply ${color}`} title={color} style={{ background: color }} onClick={() => applyColor(color)} />)}</div>
        <label>Custom<input type="color" aria-label="Custom color" value={customColor} onChange={event => setCustomColor(event.target.value)} /></label>
        <div className="rt-color-panel-actions"><button type="button" onClick={() => run(() => popup?.panel === "highlight" ? editor.chain().focus().unsetBackgroundColor().run() : editor.chain().focus().unsetColor().run())}>Reset</button><button type="button" className="rt-primary-button" onClick={() => applyColor(customColor)}>Apply</button></div>
      </div>
    </EditorPopover>
  </div></div>;
}
