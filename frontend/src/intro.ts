// Home intro: the dawn opening, hero parallax, the ground-to-map transition
// and the one-time reveals. Everything here is progressive: without this file
// the page is fully readable, and with reduced motion it is fully static.

const INTRO_KEY = "pt_intro_seen";

function motionAllowed(): boolean {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function introSeen(): boolean {
  try {
    return sessionStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroSeen(): void {
  try {
    sessionStorage.setItem(INTRO_KEY, "1");
  } catch {
    /* private mode: the intro simply plays again */
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function initIntro(): void {
  document.documentElement.classList.add("js");
  initDawn();
  initParallax();
  initAerial();
  initReveals();
}

/* ------------------------------------------------------------------ dawn */

function initDawn(): void {
  const hero = document.querySelector<HTMLElement>("#home .hero");
  if (!hero) return;
  if (!motionAllowed() || introSeen()) {
    hero.classList.add("hero-in");
    return;
  }

  markIntroSeen();
  hero.classList.add("hero-pre");

  const overlay = document.createElement("div");
  overlay.className = "dawn";
  overlay.innerHTML = `
    <div class="dawn-scene" aria-hidden="true">
      <span class="dawn-sky"></span>
      <span class="dawn-sun"></span>
      <svg class="dawn-ridge far" viewBox="0 0 1440 400" preserveAspectRatio="none" focusable="false">
        <path d="M0 300 C180 230 320 270 460 210 C620 140 760 220 900 190 C1050 155 1180 90 1440 150 L1440 400 L0 400 Z"></path>
      </svg>
      <svg class="dawn-ridge near" viewBox="0 0 1440 300" preserveAspectRatio="none" focusable="false">
        <path d="M0 250 C200 200 340 235 520 190 C700 145 820 205 980 170 C1160 130 1300 165 1440 130 L1440 300 L0 300 Z"></path>
      </svg>
      <span class="dawn-mist m1"></span>
      <span class="dawn-mist m2"></span>
    </div>
    <p class="dawn-mark" aria-hidden="true"><span>Pine</span><span>Twin</span></p>
    <button class="dawn-skip" type="button">Skip intro</button>`;

  document.body.append(overlay);
  const skip = overlay.querySelector<HTMLButtonElement>(".dawn-skip");
  const abort = new AbortController();
  let done = false;
  let timer = 0;

  const finish = (early: boolean): void => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    abort.abort();
    hero.classList.remove("hero-pre");
    hero.classList.add("hero-in");
    overlay.classList.add("is-leaving");
    window.setTimeout(() => overlay.remove(), early ? 180 : 460);
  };

  skip?.addEventListener("click", () => finish(true), { signal: abort.signal });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" || /^(Arrow|Page|Home|End| |Spacebar)/.test(event.key)) {
      finish(true);
    }
  }, { signal: abort.signal });
  window.addEventListener("wheel", () => finish(true), { passive: true, signal: abort.signal });
  window.addEventListener("touchmove", () => finish(true), { passive: true, signal: abort.signal });

  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("is-playing")));
  timer = window.setTimeout(() => finish(false), 2400);
}

/* -------------------------------------------------------------- parallax */

function initParallax(): void {
  const hero = document.querySelector<HTMLElement>("#home .hero");
  if (!hero) return;

  new IntersectionObserver(([entry]) => {
    hero.classList.toggle("is-visible", !!entry?.isIntersecting);
  }).observe(hero);

  if (!motionAllowed()) return;
  const layers = Array.from(hero.querySelectorAll<HTMLElement>("[data-depth]"));
  if (layers.length === 0) return;

  let frame = 0;
  let visible = true;

  const render = (): void => {
    frame = 0;
    if (!visible) return;
    const y = window.scrollY;
    if (y > window.innerHeight * 1.4) return;
    for (const layer of layers) {
      const depth = Number(layer.dataset.depth) || 0;
      layer.style.transform = `translate3d(0, ${(y * depth).toFixed(2)}px, 0)`;
    }
  };

  const onScroll = (): void => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (visible) onScroll();
  }).observe(hero);

  window.addEventListener("scroll", onScroll, { passive: true });
  render();
}

/* ---------------------------------------------------------------- aerial */

function plantBed(): void {
  const bed = document.querySelector<HTMLElement>("#aerial .plant-bed");
  if (!bed || bed.childElementCount > 0) return;

  // A fixed, illustrative field: weighted classes and a little jitter, in the
  // same A-D colours the health map uses. Deterministic, so it never reshuffles.
  const weights = ["a", "a", "a", "a", "b", "b", "c", "d"];
  let seed = 11;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      const dot = document.createElement("i");
      const cls = weights[Math.floor(random() * weights.length)] ?? "a";
      dot.className = `pd pd-${cls}`;
      dot.style.left = `${(8 + col * 10.4 + (random() - 0.5) * 2).toFixed(2)}%`;
      dot.style.top = `${(18 + row * 10.5 + (random() - 0.5) * 2).toFixed(2)}%`;
      dot.style.setProperty("--t", (random() * 0.5).toFixed(2));
      bed.append(dot);
    }
  }
}

function initAerial(): void {
  plantBed();
  const story = document.querySelector<HTMLElement>("#aerial");
  const stage = story?.querySelector<HTMLElement>(".aerial-stage");
  if (!story || !stage || !motionAllowed()) return;

  story.classList.add("is-enhanced");
  let frame = 0;

  const render = (): void => {
    frame = 0;
    const rect = story.getBoundingClientRect();
    const span = story.offsetHeight - window.innerHeight;
    if (span <= 0) return;
    const p = clamp01(-rect.top / span);
    stage.style.setProperty("--p", p.toFixed(4));
    stage.dataset.phase = p < 0.34 ? "ground" : p < 0.68 ? "lift" : "map";
  };

  const onScroll = (): void => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) onScroll();
  }).observe(story);

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  render();
}

/* --------------------------------------------------------------- reveals */

function initReveals(): void {
  const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
  if (targets.length === 0) return;

  if (!motionAllowed() || !("IntersectionObserver" in window)) {
    for (const target of targets) target.classList.add("is-in");
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );

  for (const target of targets) observer.observe(target);
}
