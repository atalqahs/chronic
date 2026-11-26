# CHRONOS — Engineering Constitution

Permanent instructions for anyone (human or agent) working on this repository.
Planning and decisions live in `planning/` — read `SYSTEM_ARCHITECTURE.md`, `MODULE_MAP.md` and
`ARCHITECTURE_DECISIONS.md` before changing structure. **Document a decision (new ADR) before
implementing any architectural change.**

## Product guardrails
- CHRONOS is a strategic personal timeline (past — present — future) in a real-time 3D world.
  It is **not** a calendar or a task manager.
- Primary target: **iPhone Safari, portrait**. Desktop is supported secondarily.
- Excluded in this phase: parallel timelines, attachments, notifications, countdowns, recurring
  events, backup, integrations (TMA, ORBITAL MIND). Do not add features outside the spec.
- Local-first. No backend, no login, no analytics/telemetry, no network calls with user data,
  no CDN at runtime. Never commit real personal data or secrets; tests use fake data only.

## Layers (enforced by `npm run depcheck` and ESLint)
| Layer | Path | May import |
|---|---|---|
| Shared utils | `src/shared` | nothing |
| Domain core | `src/domain` | shared |
| Application (use cases, ports) | `src/application` | domain, shared |
| Infrastructure (IndexedDB, clock) | `src/infrastructure` | application ports, domain, shared |
| Graphics engine (three.js) | `src/graphics` | design-system, motion, shared, three, gsap |
| Motion system | `src/motion` | shared, design-system, gsap |
| Design system | `src/design-system` | shared |
| Localization | `src/localization` | domain (types), shared |
| Presentation (React) | `src/presentation` | application, domain, `graphics/contract` only, design-system, motion, localization, shared |
| Composition root | `src/app` | everything |

## Rules
1. **Single mutation path:** every data change is a domain-produced `ChangeSet` committed through
   `ChronosService` → `DocumentRepository.commit` (one atomic IndexedDB transaction that also writes
   history). Never write to storage or mutate the document anywhere else.
2. **Dates** are `CalendarDate` (`YYYY-MM-DD`) / `DayNumber`. Never use `Date` for event dates.
   Only `infrastructure/clock` reads the device's local date.
3. **No business rules in React components.** Components call use cases and render.
4. **Graphics** receives a `SceneModel`; it must not know domain types. No React state updates per frame.
   Every graphics module returns `{ update?, dispose }`; dispose geometries, materials, targets,
   listeners and GSAP contexts.
5. **Tokens are the single source** for colors, typography, spacing, glow (`design-system/tokens.ts`)
   and durations/easing (`motion/tokens.ts`). No literal colors or durations elsewhere.
6. **All user-facing text** lives in `src/localization`. Arabic (RTL) is primary; use logical CSS properties.
7. **TypeScript strict**, no `any` (if truly unavoidable: `// eslint-disable-next-line` + reason).
   Prefer discriminated unions, branded ids, `Result` for expected failures.
8. **No fake functionality**: every visible button works or is not shown.
9. **Tests first** for domain and `graphics/layout` logic (TDD). Domain tests run without DOM/WebGL.
10. **Evidence before claims**: run `npm run check` (typecheck + lint + depcheck + unit/integration)
    and the relevant e2e before saying something works.

## Commands
```
npm run dev          # local dev server
npm run check        # typecheck + lint + dependency rules + tests
npm run e2e          # Playwright (iPhone viewport) against a production build
npm run build        # production build (base /chronic/ for GitHub Pages)
```
