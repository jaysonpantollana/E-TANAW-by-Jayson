// The how-it-works steps are plain open cards on wide screens. On phones they
// collapse into an accordion so the three steps fit without a long scroll.
const phone = matchMedia("(max-width: 60rem)");
const steps = Array.from(document.querySelectorAll<HTMLDetailsElement>("#how details"));

function syncHowSteps() {
  if (phone.matches) {
    for (const step of steps) {
      step.setAttribute("name", "how");
      step.open = false;
    }
  } else {
    for (const step of steps) step.removeAttribute("name");
    for (const step of steps) step.open = true;
  }
}

export function initHowAccordion() {
  if (!steps.length) return;
  syncHowSteps();
  phone.addEventListener("change", syncHowSteps);
}
