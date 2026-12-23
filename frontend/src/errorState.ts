/* Warm, reassuring error states (see errorState.css for the styling).

   The copy takes responsibility without blaming the person using the app,
   the art is a sleepy cloud rather than an alarm triangle, and the retry
   button owns its own loading state. The message region is a polite live
   region so assistive tech announces it once, gently, when it appears.

   Usage:
     host.append(createErrorState({ onRetry: () => load() }));

   mountAsyncView() in asyncView.ts wires this together with the skeleton for
   the full loading → error → loaded cycle. */

import "./errorState.css";

const ART = `<svg viewBox="0 0 96 72" fill="none" aria-hidden="true" focusable="false">
  <path d="M31 47.5a10.5 10.5 0 0 1 2.2-20.7A14 14 0 0 1 60 23.6a9 9 0 0 1 3.4 17.3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M40.5 38.5c1.3 1.2 2.7 1.2 4 0M52 38.5c1.3 1.2 2.7 1.2 4 0" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M44.5 44c2 1.5 5 1.5 7 0" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M68 20h6l-6 7h6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>
</svg>`;

const REFRESH = `<svg class="es-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
  <path d="M20 11a8 8 0 1 0-.6 4M20 5v6h-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

let seq = 0;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

export type ErrorStateSecondary = {
  label: string;
  href?: string;
  onClick?: () => void;
};

export type ErrorStateOptions = {
  /** Short, human heading. */
  title?: string;
  /** One or two gentle sentences. */
  message?: string;
  retryLabel?: string;
  /** Reassurance under the actions; pass false to hide it. */
  note?: string | false;
  /** Optional technical string, tucked behind a details disclosure. */
  detail?: string;
  variant?: "inline" | "compact" | "page";
  className?: string;
  secondary?: ErrorStateSecondary;
  /** Called by the retry button. A rejected promise restores the button. */
  onRetry?: () => void | Promise<void>;
};

export function createErrorState(options: ErrorStateOptions = {}): HTMLElement {
  const root = h(
    "section",
    `es es--${options.variant ?? "inline"}${options.className ? " " + options.className : ""}`,
  );
  const titleId = `es-title-${++seq}`;
  root.setAttribute("aria-labelledby", titleId);

  const art = h("div", "es-art");
  art.setAttribute("aria-hidden", "true");
  art.innerHTML = ART;

  const copy = h("div", "es-copy");
  copy.setAttribute("role", "status");
  copy.setAttribute("aria-live", "polite");
  copy.setAttribute("aria-atomic", "true");

  const title = h("h3", "es-title");
  title.id = titleId;
  title.textContent = options.title ?? "We hit a small bump loading this";

  const message = h("p", "es-msg");
  message.textContent =
    options.message ??
    "Take a deep breath — something didn't quite connect on our end. Nothing you did caused it, and we're already looking into it.";

  copy.append(title, message);
  root.append(art, copy);

  const actions = h("div", "es-actions");

  if (options.onRetry) {
    const onRetry = options.onRetry;
    const button = h("button", "es-retry");
    button.type = "button";
    button.innerHTML =
      REFRESH + '<span class="es-spinner" aria-hidden="true"></span>';
    const label = h("span", "es-retry-label");
    label.textContent = options.retryLabel ?? "Give it another try";
    button.append(label);

    let busy = false;
    button.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      button.setAttribute("aria-disabled", "true");
      button.setAttribute("aria-busy", "true");
      label.textContent = "Trying again…";
      try {
        await onRetry();
      } catch {
        message.textContent =
          "That attempt didn't connect either. No rush — we can try once more whenever you're ready.";
      } finally {
        busy = false;
        // On success the caller usually swaps this view out; only reset when
        // the error state is still on screen.
        if (root.isConnected) {
          button.removeAttribute("aria-disabled");
          button.removeAttribute("aria-busy");
          label.textContent = options.retryLabel ?? "Give it another try";
        }
      }
    });
    actions.append(button);
  }

  if (options.secondary) {
    const { label, href, onClick } = options.secondary;
    if (href) {
      const link = h("a", "es-secondary");
      link.href = href;
      link.textContent = label;
      if (onClick) link.addEventListener("click", onClick);
      actions.append(link);
    } else {
      const button = h("button", "es-secondary");
      button.type = "button";
      button.textContent = label;
      if (onClick) button.addEventListener("click", onClick);
      actions.append(button);
    }
  }

  if (actions.childElementCount) root.append(actions);

  if (options.note !== false) {
    const note = h("p", "es-note");
    note.textContent = options.note ?? "Your work is safe — nothing was lost.";
    root.append(note);
  }

  if (options.detail) {
    const detail = h("details", "es-detail");
    const summary = h("summary");
    summary.textContent = "Technical details";
    const code = h("code");
    code.textContent = options.detail;
    detail.append(summary, code);
    root.append(detail);
  }

  return root;
}
