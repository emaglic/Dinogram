import type { MediaKind } from "../utils/mediaTarget";

interface ClipboardMediaItem { types: readonly string[]; getType: (type: string) => Promise<Blob> }
export async function readMediaClipboard(kind: MediaKind, reader?: () => Promise<readonly ClipboardMediaItem[]>): Promise<File[]> {
  const fallback = `Press Ctrl+V / Cmd+V on the selected element, or use Add ${kind === "image" ? "Image" : "Video"} to choose a file.`;
  const read = reader ?? (typeof navigator !== "undefined" && navigator.clipboard?.read ? () => navigator.clipboard.read() : undefined);
  if (!read) throw new Error(`Clipboard access is unavailable here. ${fallback}`);
  let items: readonly ClipboardMediaItem[];
  try { items = await read(); } catch { throw new Error(`Clipboard access was not allowed by this browser. ${fallback}`); }
  const matches = items.flatMap(item => {
    const type = item.types.find(type => type.startsWith(`${kind}/`));
    return type ? [{ item, type }] : [];
  });
  if (matches.length !== 1) throw new Error(`Copy one ${kind} that the browser can read. ${fallback}`);
  const { item, type } = matches[0];
  let blob: Blob;
  try { blob = await item.getType(type); } catch { throw new Error(`The browser could not provide that ${kind}. ${fallback}`); }
  const extension = ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm", "video/ogg": "ogv" } as Record<string, string>)[type] ?? "bin";
  return [new File([blob], `Pasted ${kind}.${extension}`, { type })];
}
