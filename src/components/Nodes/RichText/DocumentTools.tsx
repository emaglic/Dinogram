import { useImperativeHandle, useState, type ReactNode, type Ref } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { Button, MenuItem, Divider, ListItemText, Paper, Popper } from "@mui/material";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import AspectRatio from "@mui/icons-material/AspectRatio";
import { EditorMenu, EditorPopover } from "./EditorPopup";
import { activeTableColumn, setTableColumnWidth, MIN_COLUMN_WIDTH, MAX_COLUMN_WIDTH } from "./tableColumnWidth";
import { selectTableCell } from "./tableSelection";

export interface DocumentToolsHandle { openTable: (anchor?: HTMLElement) => void }
type Target = { kind: "table" | "image" | "column"; anchor?: HTMLElement; point?: { top: number; left: number } };

export default function DocumentTools({ editor, enabled, owner, children, ref }: {
  editor: Editor; enabled: boolean; owner: string; children: ReactNode; ref: Ref<DocumentToolsHandle>;
}) {
  const [columnWidth, setColumnWidth] = useState("");
  const [columnIndex, setColumnIndex] = useState(0);
  const [mergedColumn, setMergedColumn] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const state = useEditorState({ editor, selector: ({ editor: e }) => ({ image: e.isActive("image"), table: e.isActive("table"), attrs: e.getAttributes("image"), from: e.state.selection.from }) });
  if (target && (!enabled || target.kind === "image" && !state.image || (target.kind === "table" || target.kind === "column") && !state.table)) setTarget(null);
  const close = () => { setTarget(null); if (!editor.isDestroyed && enabled) editor.commands.focus(); };
  const currentDOM = () => editor.view.nodeDOM(editor.state.selection.from);
  const openTable = (anchor?: HTMLElement) => { if (enabled && editor.isActive("table")) setTarget({ kind: "table", anchor: anchor ?? editor.view.domAtPos(editor.state.selection.from).node.parentElement ?? editor.view.dom }); };
  useImperativeHandle(ref, () => ({ openTable }));
  const imageDOM = state.image ? currentDOM() : null;
  const imageAnchor = imageDOM instanceof HTMLElement ? imageDOM : null;
  const tableActions: { label: string; run: () => boolean; disabled?: boolean; danger?: boolean; divider?: boolean }[] = [
    { label: "Insert row above", run: () => editor.chain().focus().addRowBefore().run() },
    { label: "Insert row below", run: () => editor.chain().focus().addRowAfter().run() },
    { label: "Insert column left", run: () => editor.chain().focus().addColumnBefore().run() },
    { label: "Insert column right", run: () => editor.chain().focus().addColumnAfter().run() },
    { label: "Toggle header row", divider: true, run: () => editor.chain().focus().toggleHeaderRow().run() },
    { label: "Merge cells", disabled: !editor.can().mergeCells(), run: () => editor.chain().focus().mergeCells().run() },
    { label: "Split cell", disabled: !editor.can().splitCell(), run: () => editor.chain().focus().splitCell().run() },
    { label: "Delete row", divider: true, danger: true, run: () => editor.chain().focus().deleteRow().run() },
    { label: "Delete column", danger: true, run: () => editor.chain().focus().deleteColumn().run() },
    { label: "Delete table", danger: true, run: () => editor.chain().focus().deleteTable().run() },
  ];
  const openImage = (anchor?: HTMLElement) => { if (enabled) setTarget({ kind: "image", anchor: anchor ?? imageAnchor ?? editor.view.dom }); };
  return <div className="rich-text-body" onContextMenuCapture={event => {
    if (!enabled) return;
    event.stopPropagation();
    if (!(event.target instanceof Element)) return;
    const cell = event.target.closest("td,th");
    if (cell && editor.view.dom.contains(cell)) {
      event.preventDefault();
      if (selectTableCell(editor, editor.view.posAtDOM(cell, 0))) setTarget({ kind: "table", point: { top: event.clientY, left: event.clientX } });
    } else {
      const image = event.target.closest(".rich-text-image");
      if (image) {
        event.preventDefault();
        const pos = editor.view.posAtDOM(image, 0);
        editor.commands.setNodeSelection(pos);
        setTarget({ kind: "image", point: { top: event.clientY, left: event.clientX } });
      }
    }
  }} onKeyDownCapture={event => {
    if (!enabled || !(event.key === "ContextMenu" || event.key === "F10" && event.shiftKey)) return;
    if (event.target instanceof Element && event.target.closest("input,textarea,select,.rich-text-popup")) return;
    if (editor.isActive("table") || editor.isActive("image")) {
      event.preventDefault(); event.stopPropagation();
      if (editor.isActive("image")) openImage(); else openTable();
    }
  }}>
    {children}
    <EditorMenu owner={owner} label="Table actions" open={enabled && target?.kind === "table"} onClose={close}
      anchorEl={target?.anchor} anchorReference={target?.point ? "anchorPosition" : "anchorEl"} anchorPosition={target?.point}>
      <MenuItem disabled={!state.table} onClick={() => {
        const column = activeTableColumn(editor);
        if (!column) return;
        setColumnWidth(String(column.widths[column.column])); setColumnIndex(column.column); setMergedColumn(column.colspan > 1);
        setTarget(current => current ? {...current,kind:"column"} : null);
      }}><ListItemText>Column width...</ListItemText></MenuItem>
      <Divider />
      {tableActions.flatMap(action => [
        ...(action.divider ? [<Divider key={`${action.label}-divider`} />] : []),
        <MenuItem key={action.label} disabled={action.disabled || !editor.isActive("table")} onClick={() => { setTarget(null); action.run(); }} sx={action.danger ? { color: "#b42318" } : undefined}>
          <ListItemText>{action.label}</ListItemText>
        </MenuItem>,
      ])}
    </EditorMenu>
    <EditorPopover owner={owner} label="Column width" open={enabled && target?.kind === "column" && state.table} onClose={close}
      anchorEl={target?.anchor} anchorReference={target?.point ? "anchorPosition" : "anchorEl"} anchorPosition={target?.point}
      anchorOrigin={{vertical:"bottom",horizontal:"left"}}>
      <form className="rich-text-options-panel" onSubmit={event => {
        event.preventDefault();
        if (setTableColumnWidth(editor, Number(columnWidth))) close();
      }}>
        <strong>Column width</strong>
        <label>Column {columnIndex + 1} width (px)<input autoFocus aria-label="Column width (px)" aria-describedby={`${owner}-column-help`}
          type="number" min={MIN_COLUMN_WIDTH} max={MAX_COLUMN_WIDTH} step="1" value={columnWidth} onChange={event => setColumnWidth(event.target.value)} /></label>
        <small id={`${owner}-column-help`}>{mergedColumn ? "Adjusts the first column of this merged cell. " : ""}Other columns keep their widths. Wide tables scroll horizontally.</small>
        <div style={{display:"flex",justifyContent:"flex-end",gap:8}}>
          <Button size="small" onClick={close}>Cancel</Button>
          <Button size="small" variant="contained" type="submit" disabled={!columnWidth || !Number.isInteger(Number(columnWidth)) || Number(columnWidth) < MIN_COLUMN_WIDTH || Number(columnWidth) > MAX_COLUMN_WIDTH}>Apply</Button>
        </div>
      </form>
    </EditorPopover>
    <Popper open={enabled && state.image && !!imageAnchor && !target} anchorEl={imageAnchor} placement="top-start" popperOptions={{ strategy: "fixed" }}
      modifiers={[{ name: "offset", options: { offset: [0, 8] } }, { name: "preventOverflow", options: { padding: 8 } }]}
      className="rich-text-image-bubble" sx={{ zIndex: theme => theme.zIndex.modal + 1 }}>
      <Paper className="rich-text-popup rich-text-image-actions" {...{ "data-rich-text-owner": owner }} elevation={3} role="toolbar" aria-label="Image actions">
        <button type="button" aria-label="Image options" title="Image options" onMouseDown={event => event.preventDefault()} onClick={event => openImage(event.currentTarget)}><SettingsOutlined fontSize="small" /></button>
        <button type="button" aria-label="Image original width" title="Original width" onMouseDown={event => event.preventDefault()} onClick={() => editor.chain().focus().updateAttributes("image", { width: null, height: null }).run()}><AspectRatio fontSize="small" /></button>
        <button type="button" aria-label="Remove image" title="Remove image" onMouseDown={event => event.preventDefault()} onClick={() => editor.chain().focus().deleteSelection().run()}><DeleteOutline fontSize="small" /></button>
      </Paper>
    </Popper>
    <EditorPopover owner={owner} label="Image options" open={enabled && target?.kind === "image" && state.image} onClose={close}
      anchorEl={target?.anchor} anchorReference={target?.point ? "anchorPosition" : "anchorEl"} anchorPosition={target?.point}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}>
      <div className="rich-text-options-panel">
        <strong>Image options</strong>
        <label>Alternative text<input autoFocus aria-label="Image alternative text" value={state.attrs.alt || ""} onChange={event => editor.commands.updateAttributes("image", { alt: event.target.value })} /></label>
        <label>Width (px)<input aria-label="Image width" type="number" min="24" max="10000" value={state.attrs.width || ""} placeholder="Original" onChange={event => {
          const width = Number(event.target.value); if (width >= 24 && width <= 10000) editor.commands.updateAttributes("image", { width, height: null });
        }} /></label>
        <button type="button" onClick={close}>Done</button>
      </div>
    </EditorPopover>
  </div>;
}
