/**
 * The address of a book link as the button may use it: trimmed, and only an
 * absolute http(s) URL. Anything else (empty, a relative path, another
 * scheme) gives `null`, so no button points to it.
 */
export const externalUrl = (value: string | null | undefined) => {
  const url = value?.trim();
  if (!url) return null;
  try {
    const { protocol } = new URL(url);
    return protocol === 'https:' || protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
};
