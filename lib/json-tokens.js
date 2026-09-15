// Split JSON text into typed tokens for syntax highlighting. Joining every
// token's text reproduces the input exactly.
const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\b(null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}[\],])/g;

export function tokenizeJson(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) out.push({ type: "plain", text: text.slice(last, m.index) });
    if (m[1] !== undefined) {
      out.push({ type: m[2] ? "key" : "string", text: m[1] });
      if (m[2]) out.push({ type: "punct", text: m[2] });
    } else if (m[3] !== undefined) out.push({ type: "boolean", text: m[3] });
    else if (m[4] !== undefined) out.push({ type: "null", text: m[4] });
    else if (m[5] !== undefined) out.push({ type: "number", text: m[5] });
    else out.push({ type: "punct", text: m[6] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: "plain", text: text.slice(last) });
  return out;
}
