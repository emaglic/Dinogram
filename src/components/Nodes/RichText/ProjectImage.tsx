import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useRef, useState } from "react";
import useAssetSource from "@/hooks/useAssetSource";
import { richTextAssetId } from "@/storage/richTextAssets";

export default function ProjectImageView({ node, selected, editor, updateAttributes, getPos }: NodeViewProps) {
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; width: number; scale: number; next: number } | null>(null);
  const [previewWidth, setPreviewWidth] = useState<number | null>(null);
  const src = String(node.attrs.src ?? "");
  const assetId = richTextAssetId(src);
  const { url, error } = useAssetSource(assetId ? "" : src, assetId);
  return <NodeViewWrapper className={`rich-text-image${selected ? " is-selected" : ""}`} contentEditable={false}>
    {url ? <img ref={image} src={url} alt={node.attrs.alt ?? ""} title={node.attrs.title ?? undefined} className={node.attrs.legacyClass ?? undefined}
      width={previewWidth ?? node.attrs.width ?? undefined} height={previewWidth ? undefined : node.attrs.height ?? undefined} draggable={false} />
      : <span role="status">{error || "Loading image…"}</span>}
    {url && selected && editor.isEditable && <button type="button" className="rich-text-image-resize" aria-label="Resize image" title="Drag to resize; arrow keys adjust width"
      onClick={event => { event.preventDefault(); event.stopPropagation(); }}
      onPointerDown={event => {
        if (event.button !== 0 || !image.current) return;
        event.preventDefault(); event.stopPropagation();
        const width = image.current.clientWidth;
        drag.current = { x: event.clientX, width, next: width, scale: image.current.getBoundingClientRect().width / width || 1 };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (!start) return;
        start.next = Math.max(24, Math.min(10000, Math.round(start.width + (event.clientX - start.x) / start.scale)));
        setPreviewWidth(start.next);
      }}
      onPointerUp={event => {
        if (!drag.current) return;
        event.preventDefault(); event.stopPropagation();
        const pos = getPos();
        if (typeof pos === "number") editor.chain().setNodeSelection(pos).updateAttributes("image", { width: drag.current.next, height: null }).run();
        drag.current = null; setPreviewWidth(null);
        event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { drag.current = null; setPreviewWidth(null); }}
      onKeyDown={event => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
        event.preventDefault(); event.stopPropagation();
        const delta = (["ArrowLeft", "ArrowDown"].includes(event.key) ? -1 : 1) * (event.shiftKey ? 1 : 10);
        updateAttributes({ width: Math.max(24, Math.min(10000, (image.current?.clientWidth || 160) + delta)), height: null });
      }}>&#8600;</button>}
  </NodeViewWrapper>;
}
