# Keyboard & screen-reader audit

1. **High – legend not operable.** `marketChart.ts:127-132` renders static `<li>`: no tab stop, `aria-pressed`, or name. Fix: `<li><button type="button" class="desk-filter" data-series="${i}" aria-pressed="${i === activeSeries}">…</button></li>`, swatch `aria-hidden`.
2. **High – focus lost on re-render.** `target.innerHTML` (177) destroys the pressed button; only the svg is restored (175). Fix: capture `const f = (document.activeElement as HTMLElement)?.dataset.series` first, then `target.querySelector<HTMLButtonElement>(\`.desk-filter[data-series="${f}"]\`)?.focus({ preventScroll: true })`.
3. **High – OHLC still hidden.** Line 165 keeps `aria-hidden="true"` against spec §110. Remove it and add `<dl aria-label="Open, high, low, close">` so SRs don't hear bare "O/H/L/C".
4. **Medium – no cursor on focus.** Focusing the svg never calls `show(index)`; 229-232 runs only after re-render. Fix: `svg.addEventListener("focus", () => show(index))`; add Home/End/Escape to `aria-label`.
5. **Medium – readout noisy, incomplete.** 221-223 fire on every pointermove and omit candle O/H/L/C. Update only when `document.activeElement === svg`, append O/H/L/C, and don't blank on leave.
6. **Medium – touch tip sticks.** `pointerleave` skips touch (255). Clear on touch `pointerup` or an outside tap.
7. **Low – 44px targets.** `@media (pointer: coarse) { .desk-filter { min-height: 44px; padding: .5rem } }`.
8. **Low – selection feedback.** After re-render write `"${seriesName} selected"` to `#deskReadout`.
