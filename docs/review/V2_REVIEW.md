# Visual V2 (A+) — review build on `design/visual-concepts`

Not merged into `main`; the published site is unchanged until the owner approves.

## What changed (graphics engine + tokens only)
- Path: obsidian ribbon (capsule section, clearcoat, real shadow) floating over a charcoal floor with time-graded light beneath; wide S meander (ADR-016).
- Camera: elevated (~46°), long lens (FOV 29° portrait), TODAY in the lower third; opening crane-down.
- Lighting (ADR-017): IBL reflections, key light with tight shadow frustum, faint lamp pool over TODAY, fixed pool of coloured point lights re-assigned to the nearest stops, soft colour pools on the floor.
- TODAY: glossy sphere with its inner core visible through a translucent shell; **3 hairline radar rings** (ADR-018).
- Stops: hairline stems with base dots and metal rings facing the camera; real shadows.
- Removed: stars, dust, starfield sky.
- Domain, application, storage, the 19 features and the engine contract: unchanged.

## Verification
- `npm run check`: typecheck, lint, 0 layer violations, 63/63 unit + integration tests.
- `npm run e2e`: 7/7 (iPhone 15 Pro viewport, Chromium).

## Performance — same benchmark for both builds
Software-rendered Chromium (no GPU in this container), iPhone 15 Pro viewport, demo data, quality fixed:

| Quality | Published (main) | V2 (A+) | Δ |
|---|---|---|---|
| low | 55 ms | 72 ms | +31% |
| medium | 132 ms | 175 ms | +32% |
| high | 238 ms | 303 ms | +27% |

Draw calls 33–37 (mobile budget < 100). Absolute numbers are CPU-rasterizer figures and do not predict iPhone fps; the relative cost (~+30%) is the meaningful signal. Adaptive quality still steps down automatically. Real-device check by the owner is required.
