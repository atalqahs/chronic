# Deployment — GitHub Pages

The workflow `.github/workflows/deploy.yml` runs on every push; it deploys only from the repository's **default branch**:
`npm ci` → `npm run check` → timezone tests → Playwright e2e → `npm run build` → deploy `dist/` to Pages.

## One-time setup (repository owner)
1. **Visibility:** GitHub Pages on a free plan requires a **public** repository. Making the repo
   public exposes the *source code* only — user data never leaves the browser and is never committed.
   (Private Pages requires a paid GitHub plan.)
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Push to the default branch (or run the workflow manually on it).

## Expected URL
`https://<owner>.github.io/chronic/` — the Vite base path is fixed to `/chronic/`.
Keep this URL stable: browser storage belongs to the origin+path, so moving the app to another
address would show an empty CHRONOS (the old data stays at the old address).

## Verify after deploy
Open the URL on iPhone Safari → the scene and TODAY orb appear → add an event → close Safari →
reopen → the event is still there. Then: Share → Add to Home Screen (protects data from Safari's
7-day storage eviction for non-installed sites).
