const KEY = "pt_theme";
const root = document.documentElement;
const media = matchMedia("(prefers-color-scheme: dark)");
const btn = document.getElementById("theme");
const meta = document.querySelector('meta[name="theme-color"]');

const saved = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

function sync() {
  const dark = root.dataset.theme === "dark";
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  btn?.setAttribute("aria-label", label);
  btn?.setAttribute("title", label);
  meta?.setAttribute("content", dark ? "#0a0a0a" : "#f7f7f5");
}

btn?.addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {}
  sync();
});

media.addEventListener("change", (e) => {
  const preference = saved();
  if (preference === "light" || preference === "dark") return;
  root.dataset.theme = e.matches ? "dark" : "light";
  sync();
});

sync();

export {};
