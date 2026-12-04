/** Staged remote links must be full web URLs; stored sources are never rewritten automatically. */
export function validateMediaLink(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return ['http:', 'https:'].includes(url.protocol) && !!url.hostname ? null : 'Enter a full http:// or https:// link.';
  } catch { return 'Enter a full http:// or https:// link.'; }
}
