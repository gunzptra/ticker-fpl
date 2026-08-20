# Ticker

Fantasy Premier League analytics — expected points, fixture difficulty, player
comparison, price change tracking and a constraint-respecting squad optimiser.

Built with Vite + React. Deploys to Vercel as a static site plus one serverless
function.

---

## Run it locally

```bash
npm install
npm run dev          # http://localhost:5173
```

Production build:

```bash
npm run build        # outputs to dist/
npm run preview
```

---

## Deploy to Vercel

### Option A — Git (recommended)

1. Push this folder to a GitHub repo.
2. In Vercel: **Add New → Project → Import** the repo.
3. Vercel auto-detects Vite. Leave the defaults:
   - Framework preset: **Vite**
   - Build command: `npm run build`
   - Output directory: `dist`
   - Install command: `npm install`
4. **Deploy.** Every push to `main` redeploys; branches get preview URLs.

### Option B — CLI

```bash
npm i -g vercel
vercel          # preview deploy
vercel --prod   # production
```

No environment variables are needed. The FPL API requires no key.

---

## The `/api/fpl` proxy

`api/fpl.js` is a Vercel Function. Anything in a root-level `api/` directory
becomes a serverless endpoint automatically — this works alongside Vite, you do
not need Next.js for it.

It exists because the official FPL endpoints send no CORS headers, so calling
them from the browser is blocked. Running the request server side sidesteps that
and lets you normalise the payload in one place.

After deploying, check it:

```bash
curl https://YOUR-PROJECT.vercel.app/api/fpl | head -c 400
```

It returns:

```jsonc
{
  "season": "2026/27",
  "currentEvent": 1,
  "teams":    [{ "id": 0, "name": "...", "short": "ARS", "att": 1.31, "def": 0.68 }],
  "players":  [{ "name": "...", "team": 0, "pos": 3, "price": 143, "xG90": 0.62, ... }],
  "fixtures": [ [ { "home": 0, "away": 13 } ], ... ]   // one array per gameweek
}
```

Responses are cached at the edge for 10 minutes
(`s-maxage=600, stale-while-revalidate=1800`).

### Wiring it into the app

The app currently reads the bundled `SAMPLE_PLAYERS` constant and a generated
fixture calendar. To switch to live data, three things change in
`src/Ticker.jsx`:

1. `TEAMS` and `TEAM_FIXTURES` become state fed from `/api/fpl` rather than
   module constants.
2. `TEAM_FIXTURES[team][gw]` becomes an **array** of fixtures instead of a single
   object — that is what makes blank and double gameweeks work. `playerXP` then
   sums over the array, and a blank correctly returns zero.
3. `playerXP` should scale by `chance_of_playing_next_round` when it is not
   null, so flagged players stop showing up in the optimiser's first XI.

Until then the app is honest about it: the **Data source** button in the header
states plainly that rosters are a sample.

---

## What the model does

See the **Method** tab in the app. Short version:

- Fixture goals: `1.42 × attack × opponent defence × venue` (1.10 home, 0.92 away)
- Clean sheets: Poisson `P(0)`; concession points use `E[floor(GA / 2)]` over the
  full distribution rather than a rounded mean
- FDR is derived from that same goal model, not hand-assigned
- The optimiser enforces the real constraints — 15 players, 2/5/5/3, £100.0m,
  max 3 per club — and maximises the best legal XI plus 12% of the bench

Not modelled: rotation risk, injuries, cards, chip timing, and the market's
reaction to price changes.

---

## Cost

Everything here fits comfortably in Vercel's Hobby tier. The static site is
free to serve; the one function runs only when the app asks for data, and the
10-minute edge cache means a busy gameweek still amounts to a handful of
invocations per hour.
