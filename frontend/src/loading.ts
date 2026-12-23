import "./loading.css";

/**
 * A quiet, reassuring status for pending work.
 *
 * It waits a beat before appearing (so fast responses never flash), announces
 * itself politely to screen readers, stays up long enough to read, and can
 * cycle through gentler messages when loading runs long.
 *
 * @example
 * const loader = mountLoader(card, {
 *   message: "Gathering the latest prices…",
 *   messages: ["Still fetching the newest reports…", "Almost there…"],
 * });
 * loader.wrap(api<Price[]>("/api/prices"));
 */
export type LoaderVariant = "block" | "inline" | "overlay" | "button";
export type LoaderSize = "sm" | "md" | "lg";

export interface LoaderOptions {
  /** First status line. */
  message?: string;
  /** Follow-up lines, cycled while loading runs long. */
  messages?: string[];
  /** Milliseconds to wait before showing, so fast responses never flash. Default 200. */
  delay?: number;
  /** Milliseconds each message stays before the next. 0 disables cycling. Default 4000. */
  rotateAfter?: number;
  /** Milliseconds the loader stays on screen once shown. Default 400. */
  minVisible?: number;
  variant?: LoaderVariant;
  size?: LoaderSize;
  /** Reserved height for the block variant, so the layout never shifts. */
  minHeight?: string;
  /** Element marked `aria-busy` while the loader is visible. */
  busyOn?: HTMLElement;
}

export interface Loader {
  readonly element: HTMLElement;
  readonly visible: boolean;
  show(message?: string): void;
  hide(): void;
  setMessage(message: string): void;
  /** Shows while the task runs, hides when it settles, and passes the result through. */
  wrap<T>(task: Promise<T> | (() => Promise<T>)): Promise<T>;
  destroy(): void;
}

const DEFAULT_MESSAGE = "Just a moment while we get things ready…";
const FADE_MS = 180;

type State = "idle" | "pending" | "shown" | "hiding";

export function createLoader(options: LoaderOptions = {}): Loader {
  const {
    message = DEFAULT_MESSAGE,
    messages = [],
    delay = 200,
    rotateAfter = 4000,
    minVisible = 400,
    variant = "block",
    size = "md",
    minHeight,
    busyOn,
  } = options;

  const element = document.createElement("div");
  element.className = "ldr";
  element.dataset.variant = variant;
  element.dataset.size = size;
  element.hidden = true;
  element.setAttribute("role", "status");
  element.setAttribute("aria-live", "polite");
  element.setAttribute("aria-atomic", "true");
  if (minHeight) element.style.setProperty("--ldr-min-height", minHeight);

  const spinner = document.createElement("span");
  spinner.className = "ldr-spinner";
  spinner.setAttribute("aria-hidden", "true");

  const msg = document.createElement("p");
  msg.className = "ldr-msg";
  msg.textContent = message;

  element.append(spinner, msg);

  let state: State = "idle";
  let index = 0;
  let queue: string[] = [message, ...messages];
  let shownAt = 0;
  let showTimer = 0;
  let hideTimer = 0;
  let rotateTimer = 0;
  let destroyed = false;

  function setMessage(text: string) {
    if (msg.textContent !== text) msg.textContent = text;
  }

  function stopRotation() {
    if (rotateTimer) window.clearInterval(rotateTimer);
    rotateTimer = 0;
  }

  function startRotation() {
    stopRotation();
    if (rotateAfter <= 0 || queue.length < 2) return;
    rotateTimer = window.setInterval(() => {
      index = (index + 1) % queue.length;
      setMessage(queue[index]);
    }, rotateAfter);
  }

  function reveal() {
    if (destroyed || state !== "pending") return;
    state = "shown";
    shownAt = performance.now();
    element.hidden = false;
    // Force a layout read so the fade-in transition actually runs.
    void element.offsetWidth;
    element.classList.add("is-on");
    busyOn?.setAttribute("aria-busy", "true");
    startRotation();
  }

  function show(next?: string) {
    if (destroyed) return;
    if (next !== undefined) {
      queue = [next, ...messages];
      index = 0;
      setMessage(next);
    }
    if (state === "shown" || state === "pending") return;
    if (state === "hiding") {
      window.clearTimeout(hideTimer);
      state = "shown";
      element.hidden = false;
      element.classList.add("is-on");
      startRotation();
      return;
    }
    state = "pending";
    showTimer = window.setTimeout(reveal, delay);
  }

  function hide() {
    if (destroyed) return;
    if (state === "pending") {
      window.clearTimeout(showTimer);
      state = "idle";
      return;
    }
    if (state !== "shown") return;
    stopRotation();
    state = "hiding";
    const wait = Math.max(0, minVisible - (performance.now() - shownAt));
    hideTimer = window.setTimeout(() => {
      element.classList.remove("is-on");
      hideTimer = window.setTimeout(() => {
        if (state !== "hiding") return;
        state = "idle";
        element.hidden = true;
        busyOn?.removeAttribute("aria-busy");
      }, FADE_MS);
    }, wait);
  }

  async function wrap<T>(task: Promise<T> | (() => Promise<T>)): Promise<T> {
    show();
    try {
      return await (typeof task === "function" ? task() : task);
    } finally {
      hide();
    }
  }

  function destroy() {
    destroyed = true;
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    stopRotation();
    busyOn?.removeAttribute("aria-busy");
    element.remove();
  }

  return {
    element,
    get visible() {
      return state === "shown";
    },
    show,
    hide,
    setMessage,
    wrap,
    destroy,
  };
}

/** Creates a loader and appends it to `host`, ready to show and hide. */
export function mountLoader(host: HTMLElement, options: LoaderOptions = {}): Loader {
  const loader = createLoader(options);
  if ((options.variant ?? "block") === "overlay") host.classList.add("ldr-host");
  host.append(loader.element);
  return loader;
}
