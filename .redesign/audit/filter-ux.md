# Filter UX audit

Three markets cross as lines; the legend becomes the filter.

1. **Keep the comparison.** Hide only the active series' line; draw the other two as faint context polylines (~35% opacity, no dots). Stay single-select: dodged candles would collide on one shared date axis and a global price scale, and each market reports on different dates, so dodging adds noise, not comparison. If the "hide all lines" contract must hold, put every series' value in the tooltip and a "vs others" delta in the header.

2. **Make the legend look pressable.** Active: filled swatch, ink text, chip background. Inactive: hollow swatch, muted. Add pointer cursor, hover, focus-visible ring, and `aria-label="Show candles for …"`. No chevron; the pressed state is the cue.

3. **Reconcile the two filters.** `#deskMarket` narrows by region across quotes, board and chart; the legend picks one series (region + variety). They don't map 1:1 ("NCR" is both Hawaiian and Queen). Keep both, but let the select filter the set and the legend choose the candle series within it; never write back to the select.

4. **Header and tooltip.** Header follows the active series and the hovered candle's O/H/L/C, not only the latest. Tooltip keeps all series, active first, bold name, filled swatch, plus a muted delta.

5. **Mobile.** At 375px the legend wraps below the plot, often off-screen. Stack it as 44px rows or a scrollable strip, and keep the choice across range changes.
