# RCA — Black 3D scene on iPhone Safari (A+ test build)

**Symptom (owner, real iPhone, Safari):** the whole WebGL canvas is black — path, TODAY orb, radar rings
and lighting all missing — while HTML text and controls work.

## Investigation (Superpowers systematic-debugging, Phase 1–3)
1. **Scope of the failure.** The backdrop gradient (drawn in the same RenderPass) also disappeared, so this
   is not one failing material (three.js skips only that object) but a *pipeline-level* failure:
   render target / post-processing / invalid values propagated through the frame.
2. **Engine still alive.** HTML labels are positioned by the engine each frame from the scene layout, so the
   render loop, scene model and camera were running; only the presented image was black.
3. **Static audit of every custom shader** for constructs that GLSL ES 3.00 and Metal leave *undefined*
   (Apple GPUs return NaN; Chromium/SwiftShader used in CI happens to return usable values — hence CI was green).

## Root cause
| # | Location | Construct | Effect on Apple GPU |
|---|---|---|---|
| **1** | `today/todayOrb.ts` radar rings | `exp(-pow((r - R) / 0.02, 2.0))` — `r - R < 0` for every pixel inside each ring | `pow(negative, y)` → **NaN** over a large screen area |
| **2** | `postprocessing/composer.ts` grade (every pixel) | `smoothstep(1.05, 0.2, …)` (edge0 > edge1) | undefined result over the **whole frame** |
| 3 | `shaders/common.ts` sprites, `markers/periodRibbons.ts` | reversed `smoothstep` edges | undefined (local) |
| 4 | 11 other `pow()` calls | bases that are non-negative only by reasoning, not by construction | latent risk |

**Mechanism:** NaN pixels from the radar → `UnrealBloomPass` blurs neighbourhoods across its mip chain, so
NaN contaminates every pixel → ACES tone mapping of NaN → black. Any undefined grade output does the same.
The identical radar `pow` pattern also existed in V1, so V1 was very likely black on iPhone too.

## Fix (no visual downgrade, no return to the old design)
- `SAFE_MATH` GLSL chunk (`sq`, `spow`) used by every custom shader; all 13 raw `pow()` calls rewritten;
  all reversed `smoothstep` rewritten as `1.0 - smoothstep(lo, hi, x)`.
- **Static enforcement:** `tests/unit/graphics/shaderPortability.test.ts` fails the build on any raw `pow(`
  or reversed literal `smoothstep` in `src/graphics` (written first; seen failing on the old code).
- **Defence in depth:** NaN/Inf guard pass before bloom (one invalid pixel can no longer spread).
- **Render target capability check:** HDR half-float targets only when `EXT_color_buffer_float`/`_half_float`
  is available; otherwise an 8-bit chain (no bloom) instead of an incomplete framebuffer.
- **Start-up frame health check** (`performance/renderHealth.ts`): samples 5 pixels a few times in the first
  seconds; a fully black frame steps the pipeline full → safe (8-bit, no MSAA/bloom) → direct, and logs the
  GPU name and diagnostics with `console.warn`. Stops sampling after a verdict (no ongoing GPU sync).

## Other areas reviewed (requested checklist)
| Area | Finding |
|---|---|
| Materials / lighting / shadows | Stock PBR (`MeshPhysical/Standard`), PCF shadows, IBL via PMREM — supported on WebGL2/iOS. No change needed. |
| Post-processing order | Render → guard → bloom → grade (HDR) → Output (tone map once). Correct. |
| Render targets | Half-float MSAA now capability-gated (above). |
| Colour / tone mapping | ACES applied once in OutputPass; sRGB output. Correct; NaN was the issue, not tone mapping. |
| Shader compilation | Custom `ShaderMaterial`s compile as GLSL ES 3.00 via three.js; no WebGL1-only built-ins. |
| Quality levels / auto downgrade | Unaffected; they cannot fix NaN (all levels used the same shaders). |

## Verification status
- CI/Chromium: 68 unit/integration (incl. portability + health tests), e2e, visual unchanged, no false health alarm.
- **Not verifiable here:** a real Apple GPU. The owner's iPhone test is the confirming step.
