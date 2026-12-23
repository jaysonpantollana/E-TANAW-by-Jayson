// Splice the six redesigned page sections back into index.html, install their
// CSS under frontend/src/pages/ and import it from main.ts.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";

const pages = ["dashboard", "twin", "phenology", "health", "market", "fields"];
let html = readFileSync("frontend/index.html", "utf8");

function extract(src, id) {
  const marker = `<section class="page" id="${id}"`;
  const start = src.indexOf(marker);
  if (start < 0) throw new Error("section not found: " + id);
  const re = /<section\b|<\/section>/g;
  re.lastIndex = start;
  let depth = 0,
    m;
  while ((m = re.exec(src))) {
    if (m[0].startsWith("</")) {
      depth--;
      if (depth === 0) return { start, end: m.index + m[0].length };
    } else depth++;
  }
  throw new Error("unbalanced section: " + id);
}

mkdirSync("frontend/src/pages", { recursive: true });
for (const p of pages) {
  const file = `.redesign/${p}.section.html`;
  if (!existsSync(file)) throw new Error("missing " + file);
  const next = readFileSync(file, "utf8").trim();
  const { start, end } = extract(html, p);
  html = html.slice(0, start) + next + html.slice(end);
  copyFileSync(`.redesign/${p}.css`, `frontend/src/pages/${p}.css`);
}
writeFileSync("frontend/index.html", html);

const mainPath = "frontend/src/main.ts";
let main = readFileSync(mainPath, "utf8");
const imports = pages.map((p) => `import "./pages/${p}.css";`).join("\n");
if (!main.includes('import "./pages/dashboard.css"')) {
  main = main.replace('import "./bento.css";', 'import "./bento.css";\n' + imports);
  writeFileSync(mainPath, main);
}
console.log("merged", pages.join(", "));
