# PineTwin interface

The homepage introduces a field through an illustrated model and three example readings. Each reading opens the corresponding tool for the active field. The Market & ROI page also shows regional retail prices and agriculture news without a saved field. The price card separates the DA report date and region from the field’s editable farm-gate projections.

The wide layout uses a shared toolbar with an active page indicator and a field selector in the workspace. Narrow layouts move navigation into a menu and put maps and the viewer before the detail panels. Touch shortcuts lead to layers, exports and projections. Keyboard users can skip to content, dismiss menus with Escape and navigate the health map.

## Design choices

The design uses locally bundled Inter Variable and Lucide icons, with a custom pineapple mark. The palette and illustration are PineTwin choices. The design applies the principles of Apple’s Human Interface Guidelines on the web, including larger text and touch targets (Accessibility, Vision and Mobility), translucent overlays confined to controls (Materials, Liquid Glass), system color scheme (Dark Mode, Best practices), and reduced motion (Motion, Best practices).

The table gives computed sRGB contrast ratios for the CSS foreground variables on each solid background. The columns correspond to `--ink`, `--muted`, `--accent`, `--danger` and `--warning`.

| Background | Text | Secondary | Accent | Error | Warning |
| --- | ---: | ---: | ---: | ---: | ---: |
| Light surface | 16.31 | 6.60 | 5.90 | 6.48 | 6.32 |
| Light hero | 15.39 | 6.23 | 5.57 | 6.12 | 5.97 |
| Light background | 15.15 | 6.13 | 5.48 | 6.02 | 5.87 |
| Light tint | 14.30 | 5.79 | 5.17 | 5.68 | 5.55 |
| Dark surface | 14.38 | 8.90 | 9.17 | 7.70 | 10.45 |
| Dark hero | 15.93 | 9.86 | 10.15 | 8.53 | 11.58 |
| Dark background | 16.62 | 10.28 | 10.59 | 8.89 | 12.07 |
| Dark tint | 10.66 | 6.60 | 6.79 | 5.70 | 7.74 |

## Illustrations

Created with the built-in Imagegen tool and encoded as local WebP files. These images are illustrative and do not represent observations of either saved plantation.

### [Example field](frontend/public/plantation.webp)

Use case: stylized-concept. Premium photorealistic high resolution 3D miniature terrain model of a pineapple plantation for a digital-twin website, a single beautifully detailed large square diorama, isolated, transparent background, landscape 3:2. Three-quarter aerial isometric view from 30 degrees above the ground with a front corner toward camera, looking diagonally across the square. The ENTIRE plot fits inside the frame without clipping any corners. It fills the width with minimal margins. A thin slab of rich brown exposed cut-away soil only about 6 percent of its width thick with small roots, gently undulating lush grassy terrain on top. The top is covered in dozens of orderly, densely planted long parallel rows of individually recognizable spiky green pineapple plants, bright sunlit yellow-green tips and occasional little golden pineapples visible, rows following the contour of the hillside. A couple of narrow pale tan farm tracks cut between the blocks of crops and meet at a junction. A small charming wooden farm shed with a light grey corrugated roof at the back right edge, a few realistic graceful tall coconut palms grouped by the shed and at the back left, scattered lush shrubs and a few trees along the perimeter. Plantation rows dominate. Natural vivid greens, warm morning light from upper left, crisp delicate shadows, high-end architectural botanical visualization, miniature world, tactile, sophisticated, ultra detailed yet clean, believable, not cartoon, no low-poly surfaces. No sky, no horizon, no base/platform or border, no type, graphics, icons or UI, NO labels.

### [Four feature photographs](frontend/public/crops.webp)

A 2 by 2 photographic contact sheet of four separate impeccable art-directed landscape photographs showing a tropical pineapple farm in the Philippines in warm morning sunlight. Each of the four quadrants must be an equal size rectangle, pictures meet edge to edge absolutely no borders no margins no gutters, no text anywhere. Full image is landscape 3:2 aspect ratio. These are art assets for an agricultural website. TOP LEFT: breathtaking high drone view looking out over a beautiful green pineapple plantation with tidy slanted diagonal green rows winding towards a misty mountain and palms in the distance and soft clear bright sky in the top quarter, lush greens. TOP RIGHT: macro fine art botanical photograph of a young reddish pink pineapple flower with violet blooms, beautiful spiky fresh lime and dark green leaves, precise botanical photograph of juvenile pineapple flowering stage, soft green bokeh behind. BOTTOM LEFT: dramatic aerial photograph looking directly vertically down on a green pineapple plantation in rectangular patches of green and chartreuse, striking diagonal rows separated by narrow sandy roads with the occasional palm and tree shadow, bright warm sun. BOTTOM RIGHT: rustic wooden harvest crate packed full with ripe golden pineapple fruit, some at angles, a tight composition of beautiful yellow orange fruits with spiky green crowns, wooden texture, lovely sunlit details. No people. All images must be natural realistic editorial photography, warm gentle directional lighting and crisp contrast, lush fresh colors, high-end, not illustrations.
