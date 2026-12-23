# PineTwin workspace redesign brief

## What this product is

PineTwin turns a pineapple farm in the Philippines into a living 3D digital twin.
Growers and agronomists pin a field, explore the terrain and plants, read plant
health and phenology, and estimate market returns in Philippine pesos.
Stack: FastAPI backend, vanilla TypeScript + Vite frontend, Three.js viewer,
Leaflet maps. No UI framework, no Tailwind. Pages are `<section class="page">`
blocks in `frontend/index.html`; JavaScript fills containers by id.

## Design direction (derive your own detail from it, stay inside it)

- **Product.** A field instrument for pineapple growers: see the field, read its
  state, decide what to do next.
- **Character.** Calm, exact, sunlit. Not playful, not corporate-cold.
- **World.** Plantation rows in morning light, agronomy instruments, a field
  notebook, market boards in Manila.
- **Moments.** The 3D twin and the crop-health map are the rich moments (real
  product visuals). The price chart is the second. Chrome stays quiet around them.
- **Signature.** The pineapple-leaf green / pineapple-gold pair already in the
  brand, used sparingly, plus hairline glass edges.

Keep the existing Inter Variable type, Lucide icons, green and gold accents and
neutral surfaces. Do not invent a new brand.

## Skills to invoke (in this order, all of them)

Use the `skill` tool before designing:
`brainstorming`, `apple-bento-grid`, `apple-design`, `unslop`, `impeccable`,
`frontend-design`.

Follow them, adapted to an application UI rather than a poster:

- Bento principles for an app: a 12-column bed, cards of unequal weight, one
  dominant tile per screen, tight related groups, no decorative filler cards, no
  empty cells, stretch rows. Do **not** force the poster's 6px gap or fixed
  aspect ratios; use the app's `var(--gap)` rhythm (16px / 12.8px small).
- Apple HIG craft: instant press feedback, hierarchy through materials,
  translucency only where it adds structure, size-specific tracking, reduced
  motion / transparency / contrast support, touch targets >= 44px.
- Unslop: quiet chrome, one accent, no hue gradients, gradient text, glows,
  colored shadows, emoji, bouncy motion, uppercase tracked labels, greeting
  headlines or trailing periods on short strings.
- Impeccable: this is **Operate** mode. Scanability, consistency and the real
  usage scene outrank expression; brand lives in precise details.

## Frosted glass

The shared layer `frontend/src/bento.css` already gives every `.card` and
`dialog` on the workspace pages a frosted-glass surface (translucent, blurred,
hairline border, inner highlight) plus the ambient backdrop and fallbacks.
Use it. Do not redefine the glass recipe in your page file. You may add page
scoped refinements (e.g. a denser inner tile, a stronger material on one hero
tile) as long as they stay within the same palette and never stack a light
translucent surface on another.

## Hard constraints

1. **No content changes.** Do not add, remove, rename or rewrite any card,
   heading, label, button, control, option, table column, icon or paragraph in
   the page. Rearranging, regrouping, reordering and restyling only. Wrapper
   elements and new CSS classes for layout are allowed. Keep every existing
   text string.
2. **Keep every id.** JavaScript reaches these elements by id
   (`frontend/src/app.ts`, `health.ts`, `market.ts`, `marketDesk.ts`,
   `marketBrief.ts`, `viewer.ts`). Keep every `id`, `data-jump`, `data-view`,
   `data-lucide`, `name`, `value` and JS-relevant class (`mobile-jump`, `list`,
   `seg`, `mkk`, `num2`, `sev-*`, `desk-*`, ...). Never duplicate an id.
3. **Do not edit shared files.** Not `index.html`, `styles.css`,
   `workspace.css`, `bento.css`, `main.ts`, any `.ts`. Your only outputs are the
   two files below.
4. **Scope all CSS under the page id.** e.g. `#dashboard .kpis { ... }`,
   `#twin .side { ... }`. Import order is guaranteed after `workspace.css` and
   `bento.css`, but old rules still exist, so win by specificity, not `!important`
   (except where genuinely needed).
5. Responsive: design at >= 1280, degrade through 1024, 768 and 375. No
   horizontal scroll. Dark theme must work (`:root[data-theme="dark"]`).
6. Accessibility: keep focus order sensible, visible focus, labels, canvas
   `aria-label`s, dialog semantics, `aria-live` regions. Touch targets >= 44px.
7. Performance: no animated layout properties, no looping decoration, no
   `hover:scale` on cards. One easing family, short durations.

## Deliverables

- `.redesign/<page>.section.html` - the complete replacement
  `<section class="page" id="<page>" hidden>...</section>` with the same
  indentation style as the original.
- `.redesign/<page>.css` - page-scoped CSS (may also include a short comment
  header explaining the layout).
- A short report (final message): layout before/after, what you changed and why,
  which skills shaped which decision, and any risk you spotted.

## Verification (must pass before you report)

```powershell
node .redesign/check.mjs <page>
```

It compares your section with `.redesign/orig/<page>.html` and fails on any
changed id, icon, control, card or word, duplicate ids or unbalanced tags.
It must print PASS. Also re-read your CSS for stray global selectors.

## Files you may read

`frontend/index.html`, `.redesign/orig/<page>.html`, `frontend/src/bento.css`,
`styles.css`, `workspace.css`, the page's TS modules, `docs`/`DESIGN.md`,
`README.md`.
