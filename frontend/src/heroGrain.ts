import { cssVar } from "./dom";

// Layered silk of flowing, billowing particles behind the hero content.
// A canvas interpretation of the React Bits "Grain Mass" idea for PineTwin:
// green threads with warm gold glints, drifting through a slow curl field.

type Grain = {
  x: number;
  y: number;
  drift: number;
  size: number;
  tone: 0 | 1 | 2;
  trail: Float32Array; // head first, then lagging x/y pairs
};

type Layer = {
  grains: Grain[];
  alpha: number;
  width: number;
  speed: number;
  follow: number; // how quickly trail points catch up to the head
};

type LayerSpec = {
  count: number;
  speed: number;
  alpha: number;
  width: number;
  follow: number;
  size: [number, number];
};

const TRAIL = 7; // points per thread

const BASE: LayerSpec[] = [
  { count: 190, speed: 16, alpha: 0.1, width: 0.55, follow: 14, size: [0.35, 0.9] },
  { count: 130, speed: 30, alpha: 0.14, width: 0.95, follow: 22, size: [0.55, 1.4] },
  { count: 58, speed: 52, alpha: 0.12, width: 1.6, follow: 32, size: [0.9, 2.1] },
];

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function parseHex(value: string): [number, number, number] | null {
  const match = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(value.trim());
  if (!match) return null;
  const hex = match[1].length === 3 ? match[1].replace(/./g, (c) => c + c) : match[1];
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

function mix(from: string, to: string, amount: number) {
  const a = parseHex(from) ?? [31, 107, 58];
  const b = parseHex(to) ?? [242, 183, 5];
  const [r, g, bl] = a.map((v, i) => Math.round(v + (b[i] - v) * amount));
  return `rgb(${r} ${g} ${bl})`;
}

// Cheap 3D value noise, used to shape one slow curl field.
function hash(x: number, y: number, z: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function noise(x: number, y: number, z: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = x - xi;
  const yf = y - yi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);
  return lerp(
    lerp(
      lerp(hash(xi, yi, zi), hash(xi + 1, yi, zi), u),
      lerp(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u),
      v,
    ),
    lerp(
      lerp(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u),
      lerp(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u),
      v,
    ),
    w,
  );
}

function fbm(x: number, y: number, z: number) {
  return noise(x, y, z) * 0.62 + noise(x * 2.03 + 17.3, y * 2.03 - 9.1, z * 1.87 + 4.7) * 0.38;
}

const SCALE = 0.0026;

// Direction of the silk at a point, in radians.
function flowAngle(x: number, y: number, t: number) {
  return (fbm(x * SCALE, y * SCALE, t * 0.05) - 0.5) * Math.PI * 3.2 + 0.35;
}

// How strongly the silk billows at a point, 0..1.
function billow(x: number, y: number, t: number) {
  return fbm(x * SCALE * 0.6 + 40, y * SCALE * 0.6 - 20, t * 0.035 + 9);
}

export function initHeroGrain() {
  const heroEl = document.querySelector<HTMLElement>(".hero");
  if (!heroEl) return;
  const hero = heroEl;

  const canvas = document.createElement("canvas");
  canvas.className = "hero-grain";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);

  const context2d = canvas.getContext("2d");
  if (!context2d) return;
  const ctx = context2d;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let layers: Layer[] = [];
  let palette = ["", "", ""];
  let inView = true;
  let running = false;
  let raf = 0;
  let last = 0;
  let elapsed = 0;

  function readPalette() {
    const accent = cssVar("--accent", "#1f6b3a");
    const gold = cssVar("--gold", "#f2b705");
    palette = [mix(accent, gold, 0), mix(accent, gold, 0.42), mix(accent, gold, 0.88)];
  }

  function wrap(grain: Grain) {
    const margin = 24;
    const spanX = width + margin * 2;
    const spanY = height + margin * 2;
    let moved = false;
    if (grain.x < -margin) {
      grain.x += spanX;
      moved = true;
    } else if (grain.x > width + margin) {
      grain.x -= spanX;
      moved = true;
    }
    if (grain.y < -margin) {
      grain.y += spanY;
      moved = true;
    } else if (grain.y > height + margin) {
      grain.y -= spanY;
      moved = true;
    }
    if (moved) seedTrail(grain, flowAngle(grain.x, grain.y, elapsed) + Math.PI);
  }

  function seedTrail(grain: Grain, backAngle: number) {
    const dx = Math.cos(backAngle);
    const dy = Math.sin(backAngle);
    for (let i = 0; i < TRAIL; i++) {
      grain.trail[i * 2] = grain.x + dx * i * 7;
      grain.trail[i * 2 + 1] = grain.y + dy * i * 7;
    }
    grain.trail[0] = grain.x;
    grain.trail[1] = grain.y;
  }

  function build() {
    const scale = Math.min(1.35, Math.max(0.45, width / 1440));
    layers = BASE.map((spec) => ({
      alpha: spec.alpha,
      width: spec.width,
      speed: spec.speed,
      follow: spec.follow,
      grains: Array.from({ length: Math.round(spec.count * scale) }, () => {
        const roll = Math.random();
        const grain: Grain = {
          x: Math.random() * width,
          y: Math.random() * height,
          drift: rand(0.6, 1.45),
          size: rand(spec.size[0], spec.size[1]),
          tone: (roll < 0.08 ? 2 : roll < 0.34 ? 1 : 0) as Grain["tone"],
          trail: new Float32Array(TRAIL * 2),
        };
        seedTrail(grain, flowAngle(grain.x, grain.y, elapsed) + Math.PI);
        return grain;
      }),
    }));
  }

  function step(dt: number) {
    const t = elapsed;
    for (const layer of layers) {
      const stiffness = 1 - Math.exp(-dt * layer.follow);
      for (const grain of layer.grains) {
        const angle = flowAngle(grain.x, grain.y, t);
        const swell = billow(grain.x, grain.y, t);
        const speed = layer.speed * grain.drift * (0.35 + swell * 1.3);
        grain.x += Math.cos(angle) * speed * dt;
        grain.y += Math.sin(angle) * speed * dt * 0.65 + (0.5 - swell) * 10 * dt;
        wrap(grain);

        const trail = grain.trail;
        trail[0] = grain.x;
        trail[1] = grain.y;
        for (let i = 1; i < TRAIL; i++) {
          const k = stiffness / (1 + i * 0.5);
          const idx = i * 2;
          trail[idx] += (trail[idx - 2] - trail[idx]) * k;
          trail[idx + 1] += (trail[idx - 1] - trail[idx + 1]) * k;
        }
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = "round";
    const segments = TRAIL - 1;

    for (const layer of layers) {
      // Far, faint segments first so the bright head sits on top.
      for (let seg = segments - 1; seg >= 0; seg--) {
        const fade = 1 - seg / segments;
        ctx.globalAlpha = layer.alpha * Math.pow(fade, 1.5);
        ctx.lineWidth = Math.max(0.3, layer.width * Math.pow(fade, 0.9));
        for (let tone = 0; tone < 3; tone++) {
          ctx.strokeStyle = palette[tone];
          ctx.beginPath();
          for (const grain of layer.grains) {
            if (grain.tone !== tone) continue;
            const a = seg * 2;
            ctx.moveTo(grain.trail[a], grain.trail[a + 1]);
            ctx.lineTo(grain.trail[a + 2], grain.trail[a + 3]);
          }
          ctx.stroke();
        }
      }

      // A speck of grain at each thread head.
      ctx.globalAlpha = layer.alpha * 0.9;
      for (let tone = 0; tone < 3; tone++) {
        ctx.fillStyle = palette[tone];
        for (const grain of layer.grains) {
          if (grain.tone !== tone) continue;
          ctx.fillRect(grain.x, grain.y, grain.size, grain.size);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function tick(now: number) {
    if (!last) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    step(dt);
    draw();
    if (running) raf = requestAnimationFrame(tick);
  }

  function start() {
    if (running || reduce.matches || !layers.length) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function sync() {
    if (inView && document.visibilityState === "visible") start();
    else stop();
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
    if (reduce.matches || !running) draw();
  }

  elapsed = Math.random() * 100;
  readPalette();
  resize();
  sync();

  let resizeFrame = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(resize);
  }).observe(hero);

  new IntersectionObserver((entries) => {
    inView = entries[0]?.isIntersecting ?? true;
    sync();
  }).observe(hero);

  document.addEventListener("visibilitychange", sync);

  reduce.addEventListener("change", () => {
    if (reduce.matches) {
      stop();
      draw();
    } else {
      sync();
    }
  });

  new MutationObserver(() => {
    readPalette();
    if (!running) draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}
