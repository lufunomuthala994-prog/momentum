# Momentum — Project Handoff

## 1. Repository & Hosting

- **GitHub repo**: Not yet on GitHub — push this folder as a new repo (see Setup below)
- **Default branch**: `main`
- **Live URL**: https://momentum-six-topaz.vercel.app
- **Vercel project name**: `momentum`

## 2. Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 (CDN, no build step) — all UI in a single `index.html` using `React.createElement` |
| Styling | Inline CSS-in-JS + embedded `<style>` block, CSS custom properties |
| Auth | Firebase Auth (Google sign-in via `signInWithPopup`) — compat SDK v10.14.1 |
| Database | Cloud Firestore — one doc per user at `users/{uid}` |
| AI/API | Vercel Serverless Function (`api/parse.js`) calling Google Gemini for task generation |
| Hosting | Vercel (static + serverless) |
| Fonts | Google Fonts — JetBrains Mono + Playfair Display |

**No build step.** No Node modules. No bundler. The HTML file is served directly.

## 3. Run Locally

```bash
# Install Vercel CLI if you don't have it
npm i -g vercel

# Clone/download the project, then:
cd momentum
vercel dev
# Opens at http://localhost:3000
```

Note: `vercel dev` is required (not a plain file server) because the `/api/parse` serverless function needs the Vercel runtime. For frontend-only testing, you can open `public/index.html` directly in a browser — Firebase auth and Firestore will still work, but the AI task generation endpoint won't.

## 4. Environment Variables

Create a `.env` file (or set in Vercel dashboard under Settings → Environment Variables):

```env
# .env.example — keys only, no secrets
GEMINI_API_KEY=
```

Firebase config is **hardcoded** in `public/index.html` (lines 103-110). This is fine for client-side Firebase — the security comes from Firestore rules, not from hiding the config.

**Firebase project**: `momentum-app-700e5` (Spark/free plan)
**Firestore rules**: Users can only read/write their own `users/{uid}` document.

## 5. Deployment Flow

- **No CI/CD pipeline** — deploys are manual via `npx vercel --prod` from the project directory
- **No GitHub integration** set up yet
- To set up auto-deploy: push to GitHub, then link the repo in Vercel dashboard → it will auto-deploy on push to `main`

### Recommended safe workflow

```bash
# 1. Create a feature branch
git checkout -b feature/my-new-feature

# 2. Make changes, test locally with `vercel dev`

# 3. Preview deploy (non-production)
npx vercel

# 4. Push and create PR
git push -u origin feature/my-new-feature
gh pr create --title "Add my feature"

# 5. After review, merge to main and deploy
git checkout main && git pull
npx vercel --prod
```

## 6. Build & Special Steps

There is **no build step**. The `vercel.json` config tells Vercel:

```json
{
  "outputDirectory": "public",
  "cleanUrls": true,
  "rewrites": [
    { "source": "/((?!api/).*)", "destination": "/index.html" }
  ]
}
```

- `outputDirectory: "public"` — serves files from `public/`
- The rewrite sends all non-API routes to `index.html` (SPA behavior)
- Serverless functions live in `api/` (auto-detected by Vercel)

## 7. Top Files to Understand

| File | What it does |
|------|-------------|
| `public/index.html` | **The entire app.** ~950 lines. Contains all CSS, React components, Firebase config, and UI logic in a single file. |
| `api/parse.js` | Vercel serverless function. Takes text input, calls Gemini API, returns parsed task list as JSON. Used for voice-to-tasks and (formerly) project description parsing. |
| `vercel.json` | Vercel deployment config — output directory, rewrites, cache headers. |
| `.gitignore` | Just ignores `.vercel/` directory. |
| `HANDOFF.md` | This file. |

### Key sections in `index.html`

- **Lines 13-102**: CSS — variables, animations, layout, responsive rules
- **Lines 114-117**: Firebase initialization
- **Lines 203-235**: Icon component (inline SVG icons)
- **Lines 288-321**: `ListTypePicker` — modal for choosing "To Do List" or "Grocery List"
- **Lines 447-937**: `App` component — the main app with all state, sidebar, task list, drag & drop
- **Lines 939-955**: `AppRoot` — auth wrapper (loading → login → app)

### Data model

Each user has one Firestore document at `users/{uid}`:

```json
{
  "projects": "[JSON string of projects array]",
  "activeId": "project_id_string",
  "updatedAt": "server_timestamp"
}
```

Each project object:

```json
{
  "id": "_101_1707123456789",
  "name": "Grocery List",
  "type": "todo | grocery",
  "stars": 0,
  "tasks": [
    { "id": "_102_1707123456790", "text": "Buy milk", "done": false, "locked": false }
  ]
}
```

## 8. Feature Implementation Template

Use this template when asking another assistant to implement a feature:

---

**Project**: Momentum task manager
**Repo**: [your GitHub URL]
**Stack**: Single-file React 18 app (no build step), Firebase Auth + Firestore, Vercel hosting
**Main file**: `public/index.html` (~950 lines, everything is here)
**API**: `api/parse.js` (Gemini-powered task parsing)

**Important conventions**:
- All React is written with `h()` (alias for `React.createElement`) — no JSX
- CSS uses custom properties defined in `:root` (lines 15-26)
- State management is plain `useState`/`useCallback` hooks
- Data persists to both `localStorage` (offline) and Firestore (cloud sync, debounced 500ms)
- Icons are inline SVG via the `Icon` component (add new cases to the switch statement)
- Drag & drop uses HTML5 drag events + touch events for mobile

**Task**: [Describe the feature you want]

**Testing**: Run `vercel dev` locally. Preview deploy with `npx vercel`. Production deploy with `npx vercel --prod`.

---

## 9. Pushing to GitHub (First Time)

```bash
cd momentum
git init
git add -A
git commit -m "Initial commit — Momentum task manager"
gh repo create momentum --public --source=. --push
```

Then link to Vercel for auto-deploy:
1. Go to vercel.com → your project → Settings → Git
2. Connect the GitHub repo
3. Set production branch to `main`
