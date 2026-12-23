/**
 * Infinite moving cards for the "How it works" steps.
 *
 * Recreates the Aceternity `infinite-moving-cards` animation without React:
 * the step cards are cloned once and the track scrolls by exactly one set
 * width, so the loop is seamless. Cards keep their frosted-glass styling.
 */
export function initHowMarquee() {
  const list = document.querySelector<HTMLOListElement>("#how ol");
  const wrap = list?.closest<HTMLElement>(".how-marquee");
  if (!list || !wrap || list.children.length === 0) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const clones = Array.from(list.children, (card) => {
    const clone = card.cloneNode(true) as HTMLElement;
    clone.setAttribute("aria-hidden", "true");
    return clone;
  });

  list.append(...clones);
  list.classList.add("is-marquee");
  wrap.classList.add("is-animated");
}
