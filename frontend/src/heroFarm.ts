export function mountHeroFarm() {
  const host = document.querySelector<HTMLElement>("#heroFarm");
  const home = document.querySelector<HTMLElement>("#home");
  if (!host || !home) return;
  const figure = host.closest<HTMLElement>("figure");
  const visibilityTarget = figure ?? host;
  let heroVisible = false;
  let started = false;
  let finishIntro: (() => void) | undefined;
  let resumeAmbient: (() => void) | undefined;
  let pauseAmbient: (() => void) | undefined;

  const isInViewport = () => {
    if (home.hidden) return false;
    const { top, right, bottom, left, width, height } = visibilityTarget.getBoundingClientRect();
    return width > 0 && height > 0 && top < innerHeight && right > 0 && bottom > 0 && left < innerWidth;
  };
  heroVisible = isInViewport();
  const visibility = "IntersectionObserver" in window
    ? new IntersectionObserver(([entry]) => {
        heroVisible = entry.isIntersecting;
        if (heroVisible && !home.hidden) resumeAmbient?.();
        else pauseAmbient?.();
      })
    : undefined;
  visibility?.observe(visibilityTarget);

  async function load() {
    if (started || home!.hidden) return;
    started = true;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let playIntro = !reduced;
    try { playIntro &&= !sessionStorage.getItem("pinetwin-intro"); } catch { /* private browsing */ }
    let overlay: HTMLElement | undefined;
    let readyToDock: (() => void) | undefined;
    let loadDeadline = 0;
    let frame = 0;
    const previousOverflow = document.body.style.overflow;
    const listeners = new AbortController();
    const finish = () => {
      cancelAnimationFrame(frame);
      clearTimeout(loadDeadline);
      overlay?.remove();
      overlay = undefined;
      document.body.style.overflow = previousOverflow;
      listeners.abort();
      finishIntro = undefined;
      readyToDock?.();
    };
    if (playIntro) {
      try { sessionStorage.setItem("pinetwin-intro", "1"); } catch { /* private browsing */ }
      overlay = document.createElement("div");
      overlay.className = "farm-intro";
      overlay.innerHTML = '<div class="farm-intro-copy">PineTwin<small>From field to digital twin</small></div><button class="farm-intro-skip" type="button">Skip intro</button>';
      document.body.append(overlay);
      document.body.style.overflow = "hidden";
      finishIntro = finish;
      overlay.querySelector("button")!.addEventListener("click", finish);
      addEventListener("resize", finish, { signal: listeners.signal });
      addEventListener("keydown", (event) => { if (event.key === "Escape") finish(); }, { signal: listeners.signal });
      // A slow model download must not hold the homepage hostage.
      loadDeadline = window.setTimeout(finish, 3500);
    }
    try {
      const [THREE, { GLTFLoader }] = await Promise.all([
        import("three"), import("three/addons/loaders/GLTFLoader.js"),
      ]);
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      renderer.setClearColor(0, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const { scene, cameras } = await new GLTFLoader().loadAsync("/pineapple-farm.glb");
      const camera = cameras[0] as import("three").OrthographicCamera;
      if (!camera?.isOrthographicCamera) throw new Error("Missing farm reference camera");
      camera.updateMatrixWorld();
      const originalPosition = camera.position.clone();
      const originalQuaternion = camera.quaternion.clone();
      const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(originalQuaternion);
      const focus = originalPosition.clone().addScaledVector(direction, 60);
      const referenceAspect = Math.abs((camera.right - camera.left) / (camera.top - camera.bottom));
      // The source camera frames the unrotated terrain edge-to-edge. Leave a
      // small breathing room so the sway never clips a corner.
      const swaySafety = 0.95;
      let fittedZoom = 1;
      const sprouts: Array<{ influences: number[]; index: number }> = [];
      const fruits: Array<{ influences: number[]; index: number }> = [];
      scene.traverse((object) => {
        const mesh = object as import("three").Mesh;
        if (mesh.isMesh && mesh.morphTargetInfluences?.length) {
          const dictionary = mesh.morphTargetDictionary ?? {};
          if (dictionary.Sprout !== undefined) {
            sprouts.push({ influences: mesh.morphTargetInfluences, index: dictionary.Sprout });
          }
          if (dictionary.FruitGrow !== undefined) {
            fruits.push({ influences: mesh.morphTargetInfluences, index: dictionary.FruitGrow });
          }
        }
      });
      const setMorph = (targets: Array<{ influences: number[]; index: number }>, amount: number) => {
        targets.forEach(({ influences, index }) => { influences[index] = amount; });
      };
      const setSprouts = (amount: number) => setMorph(sprouts, amount);
      const setFruits = (amount: number) => setMorph(fruits, amount);
      const canvas = renderer.domElement;
      canvas.setAttribute("aria-label", "Three-dimensional pineapple farm with crop rows, palms and a shed");
      canvas.setAttribute("role", "img");
      const render = () => renderer.render(scene, camera);
      const baseSceneRotation = scene.rotation.z;
      const swayPeriod = 5000;
      const swayAmplitude = 0.035;
      const easeSway = (value: number) => value * value * (3 - 2 * value);
      const readings = figure ? Array.from(figure.querySelectorAll<HTMLElement>(".reading")) : [];
      let readingAnchors: Array<{ reading: HTMLElement; x: number; y: number; centerX: number; centerY: number }> = [];
      const refreshReadingAnchors = () => {
        if (!figure) return;
        const centerX = host!.offsetLeft + host!.offsetWidth / 2;
        const centerY = host!.offsetTop + host!.offsetHeight / 2;
        readingAnchors = readings.map((reading) => {
          return {
            reading,
            x: reading.offsetLeft + reading.offsetWidth / 2,
            y: reading.offsetTop + reading.offsetHeight / 2,
            centerX,
            centerY,
          };
        });
      };
      const setReadingSway = (sway: number) => {
        const angle = -sway;
        const sin = Math.sin(angle);
        const cos = Math.cos(angle);
        readingAnchors.forEach(({ reading, x, y, centerX, centerY }) => {
          const relativeX = x - centerX;
          const relativeY = y - centerY;
          const rotatedX = relativeX * cos - relativeY * sin + centerX;
          const rotatedY = relativeX * sin + relativeY * cos + centerY;
          reading.style.setProperty("translate", `${rotatedX - x}px ${rotatedY - y}px`);
        });
      };
      let ambientFrame = 0;
      let ambientRunning = false;
      let ambientElapsed = 0;
      let ambientStarted = 0;
      pauseAmbient = () => {
        if (ambientRunning) ambientElapsed = (ambientElapsed + performance.now() - ambientStarted) % swayPeriod;
        ambientRunning = false;
        cancelAnimationFrame(ambientFrame);
      };
      resumeAmbient = () => {
        if (reduced || ambientRunning || home!.hidden || !heroVisible) return;
        ambientRunning = true;
        ambientStarted = performance.now();
        const turn = (now: number) => {
          if (!ambientRunning || home!.hidden || !heroVisible) {
            pauseAmbient?.();
            return;
          }
          // One five-second cycle starts at neutral, eases left, travels all
          // the way right, and settles back at the original rotation.
          const phase = ((ambientElapsed + now - ambientStarted) % swayPeriod) / swayPeriod;
          const sway = phase < 0.25
            ? -swayAmplitude * easeSway(phase / 0.25)
            : phase < 0.75
              ? -swayAmplitude + swayAmplitude * 2 * easeSway((phase - 0.25) / 0.5)
              : swayAmplitude * (1 - easeSway((phase - 0.75) / 0.25));
          scene.rotation.z = baseSceneRotation + sway;
          setReadingSway(sway);
          render();
          ambientFrame = requestAnimationFrame(turn);
        };
        ambientFrame = requestAnimationFrame(turn);
      };
      function pose(offset: number, zoom: number) {
        camera.position.copy(originalPosition).add(new THREE.Vector3(offset, 0, 0));
        if (Math.abs(offset) > 0.0001) camera.lookAt(focus);
        else camera.quaternion.copy(originalQuaternion);
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
        render();
      }
      function fit() {
        const { width, height } = host!.getBoundingClientRect();
        if (width && height) {
          renderer.setSize(width, height, false);
          // The GLB camera is 3:2. Reduce zoom in narrow/square hosts so the
          // full plantation remains visible instead of cropping its sides.
          fittedZoom = Math.min(1, (width / height) / referenceAspect) * swaySafety;
          pose(0, fittedZoom);
        }
      }
      function dock() {
        setSprouts(0);
        setFruits(0);
        canvas.classList.remove("farm-intro-canvas");
        canvas.removeAttribute("style");
        host!.append(canvas);
        host!.classList.add("model-ready");
        host!.closest("figure")?.classList.add("readings-live");
        fit();
        refreshReadingAnchors();
        setReadingSway(0);
        const resizeObserver = new ResizeObserver(() => {
          fit();
          refreshReadingAnchors();
        });
        resizeObserver.observe(host!);
        // The plantation sway is deliberately independent of pointer hover.
        // Keeping the camera fixed lets the five-second cycle remain visible
        // even when the pointer is over the model or moving across the page.
        resumeAmbient?.();
      }
      if (!overlay || home!.hidden) { dock(); return; }
      clearTimeout(loadDeadline);
      readyToDock = dock;
      const introOverlay = overlay;
      document.body.append(canvas);
      const width = Math.min(innerWidth * 0.88, innerHeight * 1.05, 1160);
      const height = width * 2 / 3;
      const left = (innerWidth - width) / 2;
      const top = (innerHeight - height) / 2;
      canvas.className = "farm-intro-canvas";
      Object.assign(canvas.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
      renderer.setSize(width, height, false);
      const begin = performance.now();
      const ease = (t: number) => t * t * (3 - 2 * t);
      function tick(now: number) {
        const elapsed = now - begin;
        const opening = ease(Math.min(1, elapsed / 3400));
        setSprouts(1 - ease(Math.min(1, elapsed / 2200)));
        setFruits(1 - ease(Math.min(1, Math.max(0, elapsed - 650) / 2200)));
        pose(-1.4 * (1 - opening), 0.82 + 0.18 * opening);
        if (elapsed >= 3400) {
          introOverlay.classList.add("morphing");
          const t = ease(Math.min(1, (elapsed - 3400) / 1600));
          const target = host!.getBoundingClientRect();
          canvas.style.transform = `translate(${(target.left - left) * t}px, ${(target.top - top) * t}px) scale(${1 + (target.width / width - 1) * t})`;
        }
        if (elapsed >= 5000) finish();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    } catch {
      // The hero stays model-only. Keep a quiet placeholder instead of restoring the old illustration.
      host!.classList.add("model-unavailable");
      host!.closest("figure")?.classList.add("readings-live");
      finishIntro?.();
    }
  }
  addEventListener("pagechange", () => {
    if (home.hidden) {
      finishIntro?.();
      pauseAmbient?.();
    } else {
      heroVisible = isInViewport();
      void load();
      resumeAmbient?.();
    }
  });
  void load();
}
