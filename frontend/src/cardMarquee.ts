/**
 * Infinite moving cards for the "Explore PineTwin" gallery.
 *
 * Recreates the Aceternity `infinite-moving-cards` animation without React:
 * the gallery cards are cloned once and the track scrolls by exactly one set
 * width, so the loop is seamless. Cards keep their frosted-glass styling.
 */
export function initCardMarquee() {
  const list = document.querySelector<HTMLDivElement>("#features .gallery");
  const wrap = list?.closest<HTMLElement>(".gallery-marquee");
  if (!list || !wrap || list.children.length === 0) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const clones = Array.from(list.children, (card) => {
    const clone = card.cloneNode(true) as HTMLElement;
    clone.setAttribute("aria-hidden", "true");
    clone.querySelectorAll<HTMLElement>("a, button, [tabindex]").forEach((el) => {
      el.setAttribute("tabindex", "-1");
    });
    if (clone.matches("a, button, [tabindex]")) clone.setAttribute("tabindex", "-1");
    return clone;
  });

  list.append(...clones);
  list.classList.add("is-marquee");
  wrap.classList.add("is-animated");
}
