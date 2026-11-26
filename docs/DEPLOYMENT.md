# Deployment — GitHub Pages

The workflow `.github/workflows/deploy.yml` runs checks on every push to `main` and to development branches (`claude/**`, `feature/**`, `experiment/**`) and on pull requests; it **deploys only from `main`**:
`npm ci` → `npm run check` → timezone tests → Playwright e2e → `npm run build` → deploy `dist/` to Pages.

## One-time setup (repository owner)
1. **Visibility:** GitHub Pages on a free plan requires a **public** repository. Making the repo
   public exposes the *source code* only — user data never leaves the browser and is never committed.
   (Private Pages requires a paid GitHub plan.)
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Set `main` as the default branch (Settings → General → Default branch).

## Branching model
Development and experiments happen on separate branches; approved changes are merged into `main`, which is the only branch that publishes.

## Expected URL
`https://<owner>.github.io/chronic/` — the Vite base path is fixed to `/chronic/`.
Keep this URL stable: browser storage belongs to the origin+path, so moving the app to another
address would show an empty CHRONOS (the old data stays at the old address).

## Verify after deploy
Open the URL on iPhone Safari → the scene and TODAY orb appear → add an event → close Safari →
reopen → the event is still there. Then: Share → Add to Home Screen (protects data from Safari's
7-day storage eviction for non-installed sites).
