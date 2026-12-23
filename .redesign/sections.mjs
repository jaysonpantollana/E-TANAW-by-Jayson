// Locate a workspace page section in index.html, shared by extract.mjs and merge.mjs.
// Returns the half-open range [start, end) of the <section class="page" id="..."> block.
export function section(html, id) {
  const marker = `<section class="page" id="${id}"`;
  const start = html.indexOf(marker);
  if (start < 0) throw new Error("section not found: " + id);
  const re = /<section\b|<\/section>/g;
  re.lastIndex = start;
  let depth = 0;
  let m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith("</")) {
      depth--;
      if (depth === 0) return { start, end: m.index + m[0].length };
    } else depth++;
  }
  throw new Error("unbalanced section: " + id);
}
