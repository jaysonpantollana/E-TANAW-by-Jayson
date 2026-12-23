// Splice the six redesigned page sections back into index.html, install their
// CSS under frontend/src/pages/ and import it from main.ts.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { section } from "./sections.mjs";

const pages = ["dashboard", "twin", "phenology", "health", "market", "fields"];
let html = readFileSync("frontend/index.html", "utf8");

mkdirSync("frontend/src/pages", { recursive: true });
for (const p of pages) {
  const file = `.redesign/${p}.section.html`;
  const next = readFileSync(file, "utf8").trim();
  const { start, end } = section(html, p);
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
