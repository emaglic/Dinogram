/** Font sizes are stored in canvas CSS pixels, independently of viewport zoom. */
export function parseFontSize(input: string, rootPx: number, emPx: number): number | null {
  const match = input.trim().match(/^(\d+(?:\.\d*)?|\.\d+)\s*(px|pt|rem|em)?$/i);
  if (!match) return null;
  const unit = (match[2] || "px").toLowerCase();
  const px = Number(match[1]) * ({px:1, pt:96/72, rem:rootPx, em:emPx}[unit] ?? 1);
  return Number.isFinite(px) && px >= 0.1 && px <= 4096 ? Math.round(px * 100) / 100 : null;
}
export function textElement(id: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  return [...document.querySelectorAll<HTMLElement>("[data-text-node]")].find(el => el.dataset.textNode === id) ?? null;
}
/** Measure offscreen using the same font/wrapping rules as the live text. */
export function measureText(id: string, width: number, height: number, preferred?: number, typography?: {lineHeight?: string | number; fontWeight?: string | number; letterSpacing?: string | number}) {
  const source = textElement(id);
  if (!source) return null;
  const style = getComputedStyle(source), probe = document.createElement("div");
  for (const key of ["fontFamily", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "textTransform"] as const) probe.style[key] = style[key];
  const sourcePx = parseFloat(style.fontSize);
  // Preserve proportional line spacing while changing font size.
  probe.style.lineHeight = `${parseFloat(style.lineHeight) / sourcePx || 1.5}`;
  Object.assign(probe.style, {position:"fixed", left:"-100000px", top:"0", visibility:"hidden", width:`${Math.max(1,width)}px`, whiteSpace:"pre-wrap", overflowWrap:"anywhere", margin:"0", padding:"0"});
  if (typography?.lineHeight !== undefined) probe.style.lineHeight = String(typography.lineHeight);
  if (typography?.fontWeight !== undefined) probe.style.fontWeight = String(typography.fontWeight);
  if (typography?.letterSpacing !== undefined) probe.style.letterSpacing = String(typography.letterSpacing);
  probe.textContent = source.textContent;
  document.body.append(probe);
  const max = preferred ?? (Number(source.dataset.presetFontSize) || sourcePx);
  probe.style.fontSize = `${max}px`;
  const naturalHeight = probe.scrollHeight;
  // A range reports occupied line widths rather than the full wrapping container.
  // Capture at the requested font size before any fit-to-height search.
  let naturalWidth = width;
  if (typeof document.createRange === "function") {
    const range = document.createRange();
    range.selectNodeContents(probe);
    naturalWidth = Math.max(0, ...Array.from(range.getClientRects(), rect => rect.width));
    range.detach();
  }
  let low = 0.1, high = max;
  if (naturalHeight <= height && probe.scrollWidth <= probe.clientWidth) low = max;
  else for (let i=0;i<18;i++) {
    const mid=(low+high)/2; probe.style.fontSize=`${mid}px`;
    if (probe.scrollHeight<=height && probe.scrollWidth<=probe.clientWidth) low=mid; else high=mid;
  }
  probe.remove();
  return {fontSize:Math.floor(low*100)/100, naturalHeight, naturalWidth, sourceFontSize:sourcePx, preferredFontSize:max};
}
