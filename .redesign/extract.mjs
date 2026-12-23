// Extract each workspace page section from index.html into .redesign/orig/<page>.html
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { section } from "./sections.mjs";

const html = readFileSync("frontend/index.html", "utf8");
const pages = ["dashboard", "twin", "phenology", "health", "market", "fields"];
mkdirSync(".redesign/orig", { recursive: true });

for (const p of pages) {
  const { start, end } = section(html, p);
  const sectionHtml = html.slice(start, end);
  writeFileSync(`.redesign/orig/${p}.html`, sectionHtml + "\n");
  console.log(p, sectionHtml.length);
}
