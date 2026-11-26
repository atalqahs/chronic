# CHRONOS

**Strategic Timeline Management System** — a personal, local-first 3D world for moving through
your past, present and future, planning scenarios before committing to them.

> Status: **pre-release prototype (v0.1.0)** — awaiting owner testing and approval.

- iPhone-first web app (Safari, portrait); desktop supported.
- Arabic (RTL) interface; the name CHRONOS stays in English.
- All data stays in your browser (IndexedDB). No server, no login, no analytics, no network calls.

## Run locally
```bash
npm ci
npm run dev        # http://localhost:5173
npm run check      # typecheck + lint + layer rules + unit/integration tests
npm run e2e        # Playwright, iPhone 15 Pro viewport, against a production build
npm run build      # production build in dist/ (base path /chronic/ for GitHub Pages)
```

## Controls
| iPhone | Desktop | Action |
|---|---|---|
| drag up/down | wheel / drag / ↑ ↓ / W S | travel through time (with inertia) |
| pinch | ⌘/Ctrl + wheel, + / − | temporal zoom: day → week → month → year → decade |
| drag sideways | drag sideways | slight tilt (parallax), springs back |
| tap | click | select an event / open a cluster |
| double tap | double click | zoom in |
| «اليوم» button | T / Home | fly back to TODAY |

## Documentation
- `CLAUDE.md` — engineering constitution (layers, rules, commands).
- `planning/` — brainstorm, specification, architecture, data model, module map, graphics,
  design & motion systems, implementation plan, test strategy, risks, ADRs, skills usage.
- `docs/TEST_RESULTS.md`, `docs/KNOWN_ISSUES.md`, `docs/DEPLOYMENT.md`.

## Architecture at a glance
`domain` (pure rules) ← `application` (use cases, ports) ← `infrastructure` (IndexedDB) ·
`graphics` (three.js engine behind `graphics/contract.ts`) · `presentation` (React) ·
`design-system` / `motion` (tokens) · `app` (composition root). Layer rules are enforced by
dependency-cruiser and ESLint.
