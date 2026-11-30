export interface Point { x: number; y: number }
export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
export type Side = "top" | "right" | "bottom" | "left";
export interface RotatedBounds { position: Point; width: number; height: number; rotation: number }

export const normalizeRotation = (angle: number) =>
  (Math.round((((angle % 360) + 360) % 360) * 1000) / 1000) % 360;

export const rotationDelta = (previous: number, next: number) =>
  ((next - previous + 540) % 360) - 180;

export const snapRotation = (angle: number, snap: boolean) =>
  normalizeRotation(snap ? Math.round(angle / 15) * 15 : angle);

export const resizeCursor = (rotation: number, corner: Corner) => {
  const diagonal = corner === "top-left" || corner === "bottom-right" ? 45 : 135;
  return ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][Math.round(normalizeRotation(rotation + diagonal) / 45) % 4];
};

export const rotateVector = ({ x, y }: Point, degrees: number): Point => {
  const radians = degrees * Math.PI / 180;
  return { x: x * Math.cos(radians) - y * Math.sin(radians), y: x * Math.sin(radians) + y * Math.cos(radians) };
};

export const connectionPoint = (width: number, height: number, rotation: number, side: Side) => {
  const vectors = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
  const normal = rotateVector(vectors[side], rotation);
  const offset = rotateVector({ x: vectors[side].x * width / 2, y: vectors[side].y * height / 2 }, rotation);
  const direction: Side = Math.abs(normal.x) > Math.abs(normal.y)
    ? normal.x >= 0 ? "right" : "left"
    : normal.y >= 0 ? "bottom" : "top";
  return { x: width / 2 + offset.x, y: height / 2 + offset.y, direction };
};

// Move a corner in the element's own axes, keeping its opposite corner fixed on canvas.
export const resizeRotatedBounds = (
  start: RotatedBounds, corner: Corner, canvasDelta: Point, minWidth: number, minHeight: number
): RotatedBounds => {
  const local = rotateVector(canvasDelta, -start.rotation);
  const sx = corner.endsWith("left") ? -1 : 1;
  const sy = corner.startsWith("top") ? -1 : 1;
  const width = Math.max(minWidth, start.width + sx * local.x);
  const height = Math.max(minHeight, start.height + sy * local.y);
  const centerShift = rotateVector({ x: sx * (width - start.width) / 2, y: sy * (height - start.height) / 2 }, start.rotation);
  return {
    ...start, width, height,
    position: { x: start.position.x + (start.width - width) / 2 + centerShift.x, y: start.position.y + (start.height - height) / 2 + centerShift.y },
  };
};
