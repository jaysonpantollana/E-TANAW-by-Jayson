// Content-preservation checker for a redesigned page section.
// Usage: node .redesign/check.mjs <page>
import { readFileSync } from "node:fs";

const page = process.argv[2];
if (!page) throw new Error("usage: node .redesign/check.mjs <page>");
const orig = readFileSync(`.redesign/orig/${page}.html`, "utf8");
const next = readFileSync(`.redesign/${page}.section.html`, "utf8");

const problems = [];
const multiset = (list) => {
  const m = new Map();
  for (const x of list) m.set(x, (m.get(x) || 0) + 1);
  return m;
};
const compare = (label, a, b) => {
  const A = multiset(a),
    B = multiset(b);
  for (const [k, n] of A) {
    const m = B.get(k) || 0;
    if (m !== n) problems.push(`${label}: "${k}" ${n} -> ${m}`);
  }
  for (const [k, n] of B) if (!A.has(k)) problems.push(`${label}: "${k}" added ${n}`);
};

const ids = (s) => [...s.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const icons = (s) => [...s.matchAll(/data-lucide="([^"]+)"/g)].map((m) => m[1]);
const controls = (s) =>
  [...s.matchAll(/<(input|select|button|canvas|dialog|textarea|table|svg)\b/g)].map((m) =>
    m[1] === "input"
      ? "input:" + (/\btype="([^"]+)"/.exec(s.slice(m.index, m.index + 200))?.[1] || "text")
      : m[1],
  );
const cards = (s) => [...s.matchAll(/class="([^"]*\bcard\b[^"]*)"/g)].map((m) => m[1].trim());
const dec = (t) =>
  t
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
const words = (s) =>
  dec(
    s
      .replace(/<script[\s\S]*?<\/script>/g, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .split(/\s+/)
    .filter(Boolean);

compare("id", ids(orig), ids(next));
compare("icon", icons(orig), icons(next));
compare("control", controls(orig), controls(next));
compare("card", cards(orig), cards(next));
compare("word", words(orig), words(next));

const idList = ids(next);
const dup = idList.filter((x, i) => idList.indexOf(x) !== i);
if (dup.length) problems.push("duplicate ids: " + [...new Set(dup)].join(", "));

const root = next.trim();
if (!root.startsWith(`<section class="page" id="${page}"`))
  problems.push(`root must start with <section class="page" id="${page}" ...>`);
if (!root.endsWith("</section>")) problems.push("root must end with </section>");

// Balanced block tags (ignore voids and self-closing).
const VOID = new Set(["input", "br", "img", "hr", "meta", "link", "source", "circle", "line", "path", "polyline", "text"]);
const stack = [];
for (const m of root.matchAll(/<(\/)?([a-zA-Z][\w-]*)([^>]*?)(\/)?>/g)) {
  const [, close, tag, , self] = m;
  if (VOID.has(tag) || self) continue;
  if (close) {
    const top = stack.pop();
    if (top !== tag) {
      problems.push(`unbalanced tag: closing </${tag}> but open <${top}>`);
      break;
    }
  } else stack.push(tag);
}
if (stack.length) problems.push("unclosed tags: " + stack.join(", "));

if (problems.length) {
  console.log(`FAIL ${page}`);
  for (const p of problems) console.log("  - " + p);
  process.exit(1);
}
console.log(`PASS ${page}: ids, icons, controls, cards and copy preserved; tags balanced`);
