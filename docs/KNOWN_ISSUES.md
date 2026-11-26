# Known issues, limits and unfinished items (v0.1.0)

Honest status at hand-off. Nothing below is hidden behind a fake button.

## Not verified on a real iPhone
- The container has **no WebKit and no real GPU**. All browser tests ran in **Chromium with iPhone 15 Pro
  emulation** (viewport, DPR 3, touch) and **software (CPU) WebGL**. Safari-specific behavior
  (WebGL2 MSAA render targets, `backdrop-filter`, native date pickers, pinch handling, safe areas on a
  real notch) needs your manual check on device.
- **Performance numbers are not representative.** With 2000 events the software renderer measured
  ~20 fps / 49 ms per frame at 27 draw calls (the draw-call count is the meaningful, device-independent
  figure: it stays constant as events grow thanks to instancing). 60 fps on iPhone is a goal, **not a
  measured result**. The engine auto-lowers quality if frames exceed 22 ms; Settings shows live fps.

## Deployment not performed yet
- GitHub Pages needs your approval to make the repository public (or a paid plan) and the
  Pages source set to "GitHub Actions". No live URL exists yet — see `docs/DEPLOYMENT.md`.

## Product limits (by design, documented decisions)
- Dependencies only within the same timeline (ADR-013). Sandboxes cannot be based on sandboxes.
- Scenario "drift": if the base timeline changes after a scenario was forked, the diff compares
  against the *current* base (so later base edits can appear as scenario differences).
- Deleting a base item that anchors a sub-timeline is blocked when applying a scenario
  (delete the sub-timeline first).
- Undo history is capped at 500 steps; undo of a change that no longer matches the stored state is
  refused safely ("stale") instead of guessing.
- Safari may evict site data after 7 days without use unless CHRONOS is added to the Home Screen.
  Backup/export is explicitly out of scope for this phase.
- Reference images mentioned in the brief were not attached; visuals follow the written description
  and can be retuned through tokens (`src/design-system/tokens.ts`).

## Engineering notes
- `graphics` and `presentation/scene` layout code has unit tests; the WebGL rendering itself is
  verified by screenshots/e2e, not pixel-diff tests (no GPU in CI).
- The presentation `SceneModel` adapter test was written alongside the implementation, not strictly before it.
- Headless Chromium logs a driver-level "GPU stall due to ReadPixels" warning under software
  rendering (not an application error; e2e console guard only fails on errors).
- WebGPU/TSL path intentionally not shipped (ADR-003).
