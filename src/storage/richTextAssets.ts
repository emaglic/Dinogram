/** Stable HTML image sources; object URLs belong only to the rendered node view. */
export const richTextAssetSource = (id: string) => `dinogram-asset:${id}`;
export function richTextAssetId(src: string): string | undefined {
  const match = /^dinogram-asset:([a-zA-Z0-9_-]{1,128})$/.exec(src);
  return match?.[1];
}

export function richTextAssetIds(html: string): string[] {
  const ids: string[] = [];
  // Saved editor HTML always quotes sources. Also accept ordinary unquoted HTML.
  for (const tag of html.matchAll(/<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const attributes = Array.from(tag[0].slice(4, -1).matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g));
    const source = attributes.find(attribute => attribute[1].toLowerCase() === "src");
    const src = (source?.[2] ?? source?.[3] ?? source?.[4] ?? "").replace(/&#(x[\da-f]+|\d+);?|&colon;/gi, (entity, code: string | undefined) => {
      if (!code) return ":";
      const value = code[0].toLowerCase() === "x" ? parseInt(code.slice(1), 16) : Number(code);
      return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : entity;
    });
    if (/^blob:/i.test(src)) throw new Error("Temporary text image links cannot be saved.");
    if (src.startsWith("dinogram-asset:")) {
      const id = richTextAssetId(src);
      if (!id) throw new Error("Invalid text image file reference.");
      ids.push(id);
    }
  }
  return ids;
}
