# Performance and correctness audit

**Legend click re-render: no listener leak.** `renderChart` binds only to the new `<svg>`; it adds no document/window listeners. The old SVG's handlers die with the node, and the module `ResizeObserver` observes the persistent `.desk-chart`, so it is not duplicated. Real bug: focus. `hadFocus` checks only the SVG, so a legend click destroys the focused button and focus falls to `<body>`. Capture `document.activeElement` before `innerHTML` and refocus the matching `[data-series]` after.

**pointermove does not re-render the SVG.** It only updates the cursor, dots and tip. But `move()` reads `getBoundingClientRect()` right after the previous event's writes, and `show()` reads `tip.offsetWidth` right after writing `tip.innerHTML` - forced layout per event. Fix: cache the SVG rect per pointer sequence (invalidate on resize/scroll) and position the tip with `transform`, not `left`. Add `{ passive: true }`. Also `#deskReadout` is `aria-live` and rewritten on every hovered column; announce on keyboard only.

**Backdrop.** Card 22px plus chart 28px is two chained blurs; acceptable because the backdrop is static. The tip adds a third over an already-blurred pane: drop it. Never `will-change: backdrop-filter`; during the entrance use `will-change: transform, opacity` on `.desk-candles` only.

**Candle entrance replays** on every render - legend click, range change, and each ResizeObserver render while dragging the window. Gate it on the series key (module flag toggling an `is-entering` class) and never on resize.

**ResizeObserver is loop-safe:** rAF-deferred and width-gated (±4px). Integer `clientWidth` vs fractional SVG width may leave a sub-pixel gap at the right scale; harmless.

**Tabular figures** cover axis, tag, OHLC and tip values; the 7.2px/char width estimate for `R` is generous for tabular Inter, so the tag does not overflow.
