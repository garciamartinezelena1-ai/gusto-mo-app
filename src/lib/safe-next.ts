/** Only same-site relative paths are allowed as post-login targets (no //host, no backslashes, no control chars). */
export function safeNext(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || raw[0] !== '/' || raw[1] === '/' || raw[1] === '\\' || /[\\\u0000-\u001f]/.test(raw)) return fallback;
  return raw;
}
