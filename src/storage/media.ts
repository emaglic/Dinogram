import { MAX_FILE_BYTES, assertSize, type StoredAsset } from "./types";

const imageMimes: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", bmp: "image/bmp" };
const videoMimes: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", ogv: "video/ogg" };
export async function prepareAsset(file: File, projectId: string): Promise<StoredAsset> {
  assertSize(file.size, MAX_FILE_BYTES, `${file.name} exceeds the 100 MB file limit.`);
  if (!file.size) throw new Error(`${file.name} is empty.`);
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mime = file.type || imageMimes[extension] || videoMimes[extension] || "application/octet-stream";
  const asset: StoredAsset = { id: crypto.randomUUID(), projectId, name: file.name, mime, size: file.size, kind: "attachment", blob: file.slice(0, file.size, mime) };
  if (Object.values(imageMimes).includes(mime)) {
    const image = await createImageBitmap(file);
    asset.width = image.width; asset.height = image.height; image.close(); asset.kind = "image";
  } else if (Object.values(videoMimes).includes(mime) && document.createElement("video").canPlayType(mime)) {
    asset.kind = "video";
    const url = URL.createObjectURL(asset.blob);
    try {
      const size = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const video = document.createElement("video");
        const cleanup = () => { clearTimeout(timer); video.removeAttribute("src"); video.load(); };
        const timer = setTimeout(() => { cleanup(); reject(new Error(`Cannot read ${file.name}. Its video format may not be supported.`)); }, 8000);
        video.onloadedmetadata = () => { const size = { width: video.videoWidth, height: video.videoHeight }; cleanup(); resolve(size); };
        video.onerror = () => { cleanup(); reject(new Error(`Cannot play ${file.name} in this browser.`)); };
        video.preload = "metadata"; video.src = url;
      });
      asset.width = size.width || 640; asset.height = size.height || 360;
    } finally { URL.revokeObjectURL(url); }
  }
  return asset;
}
