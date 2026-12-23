# Tooltip audit

1. **High – covers the OHLC header.** `.desk-tip{top:.5rem}` (marketDesk.css:254) starts 8px from the pane edge; `.desk-ohlc` starts at 16px and wraps to two rows at 320. Fix: `tip.style.top = svg.offsetTop + 8 + "px"`.

2. **High – covers the candle and price capsule.** The tip is centred on the cursor (`translateX(-50%)`), up to 22rem wide, so at the right edge it sits over the capsule; on touch the finger covers the candle. Fix after `tip.hidden=false`:
```js
const w=tip.offsetWidth,h=tip.offsetHeight,box=tip.parentElement.clientWidth;
const cx=px/W*box, cy=svg.offsetTop+y(price)/H*svg.clientHeight;
const t=svg.offsetTop,b=t+svg.clientHeight;
tip.style.transform="none";
tip.style.left=Math.max(0,Math.min(cx+12+w<=box?cx+12:cx-w-12,box-w))+"px";
tip.style.top=Math.max(t+4,Math.min(cy+12+h<=b?cy+12:cy-h-12,b-h-4))+"px";
```
This stays inside the pane at 320/375 and at first/last date.

3. **High – touch never dismisses.** `pointerleave` skips touch (255-257) and `pointerup` does nothing, so the tip sticks. Fix: on touch `pointerup` arm `setTimeout(()=>show(null),4000)`; clear it on `pointerdown`; abort a document `pointerdown` listener (target outside `.desk-chart` → `show(null)`) each render with a module `AbortController`.

4. **Medium – misleading rows.** Candle mode lists every series, but swatches match lines hidden by `.is-candles .desk-line{opacity:0}`. Keep the rows (tests), add `.is-active` to the active series, draw a candle glyph instead of its line swatch, and set the rest to `color:var(--muted)`.

5. **Low – many series.** Add `.desk-tip{max-height:calc(100% - 2rem);overflow:hidden}` so it cannot reach the legend.

6. **Rows are sound:** `white-space:nowrap`, `.name{min-width:0;overflow:hidden;text-overflow:ellipsis}`, value `margin-left:auto` + `tabular-nums`. Add `min-width:4.5ch;text-align:right` to the value.
