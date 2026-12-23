---
title: Breakpoint overrides must come after the base rules they override
date: 2026-12-24
category: ui-bugs
module: frontend
problem_type: ui_bug
component: frontend
symptoms:
  - "A phone-only rule for the How it works step badge had no visual effect even though its media query matched"
  - "At 390px the badge kept its desktop 2.45rem size instead of the smaller size the breakpoint block declared"
root_cause: cascade_source_order
resolution_type: code_fix
severity: medium
tags:
  - css-cascade
  - media-query
  - source-order
  - specificity
  - accordion
---

# Breakpoint overrides must come after the base rules they override

## Problem

On phones, the number badge in the home page "How it works" accordion kept its desktop size. The breakpoint block that was supposed to shrink it had been written earlier in `frontend/src/styles.css` than the base rule for the same element, so the base rule won. Nothing in the source looked wrong: the media query was present, matched at 390px, and named the right selector. The inverted order existed only in the working tree during the fix; no committed state ever had it.

## Symptoms

- At 390px the badge's computed `::before` width was `2.45rem`, not the `2.2rem` the `@media (max-width: 60rem)` block declared.
- The badge crowded the row and sat low against the title, which read as an alignment problem rather than a cascade problem.

## What Didn't Work

- Judging the fix from the source alone: the override looked correct in the file, and the media query genuinely applied to the viewport.
- Restyling the badge inside the same early media block, which would not have changed anything while the base rule came later.
- Assuming the rendered screenshot was current. The real state only came from re-rendering and reading `getComputedStyle(li, "::before").width` in the browser at the target width.

## Solution

Keep base rules together, then responsive overrides in one block after them.

```css
/* Before - the override comes first, the base rule later wins */
@media (max-width: 60rem) {
  #how li::before {
    width: 2.2rem;
    height: 2.2rem;
  }
}
#how li::before {
  width: 2.45rem;
  height: 2.45rem;
}

/* After - base first, override last */
#how li::before {
  width: 2.45rem;
  height: 2.45rem;
}
@media (max-width: 60rem) {
  #how li::before {
    width: 2.2rem;
    height: 2.2rem;
  }
}
```

The same pass also made each accordion row a full tap target and aligned the badge and chevron with the title's first line, but those are separate fixes; the cascade one is the lesson here.

## Why This Works

A media query does not add specificity. When two rules have the same specificity, the later declaration in source order wins, and the media query's condition only decides whether its declarations are eligible at all. Ordering the override after the base rule makes the intended value the last one declared at phone widths, while desktop widths simply never match the media query.

## Prevention

- Keep all breakpoint overrides for a component in one block placed after that component's base rules; do not interleave them.
- When a media-query rule "does nothing", check source order before reaching for `!important` or extra specificity. Adding specificity hides the ordering problem instead of fixing it.
- Verify responsive styling by reading computed styles at the actual breakpoint (Playwright `getComputedStyle` or DevTools) rather than trusting a screenshot or the source.
