// Extract each workspace page section from index.html into .redesign/orig/<page>.html
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const html = readFileSync("frontend/index.html", "utf8");
const pages = ["dashboard", "twin", "phenology", "health", "market", "fields"];
mkdirSync(".redesign/orig", { recursive: true });

function extract(id) {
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
      if (depth === 0) return html.slice(start, m.index + m[0].length);
    } else depth++;
  }
  throw new Error("unbalanced section: " + id);
}

for (const p of pages) {
  const section = extract(p);
  writeFileSync(`.redesign/orig/${p}.html`, section + "\n");
  console.log(p, section.length);
}
