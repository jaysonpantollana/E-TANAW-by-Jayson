type ElementType<K extends string> = K extends "cvHealth" | "cvDash"
  ? HTMLCanvasElement
  : K extends "q" | "fname" | "dap" | "tPlants" | "tFruit" | "tObjects"
    ? HTMLInputElement
    : K extends "fieldSel" | "detail" | "colorMode" | "scen" | "radius"
      ? HTMLSelectElement
      : K extends "go" | "search" | "cancel" | "play" | "today"
        ? HTMLButtonElement
        : K extends "cfgDlg"
          ? HTMLDialogElement
          : HTMLElement;

export function $<K extends string>(id: K) {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing element #" + id);
  return el as ElementType<K>;
}

export const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
];
export const cssVar = (name: string, fallback = "") =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
export const escapeHtml = (value: string | number) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
export function toast(msg: string, type = "info") {
  const t = document.createElement("div");
  t.className = "toast " + type;
  t.textContent = msg;
  $("toasts").append(t);
  setTimeout(() => t.remove(), type === "error" ? 9000 : 3500);
}
export async function api<T>(url: string, opt?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...opt });
  let j = null;
  try {
    j = await r.json();
  } catch {}
  if (!r.ok) throw new Error(j?.detail || `${r.status} ${r.statusText}`);
  return j;
}
