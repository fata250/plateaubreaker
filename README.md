# PlateauBreaker — AI Coach for Hevy (Hevy Labs entry)

Your Hevy log knows why you stalled. PlateauBreaker connects via Hevy OAuth
(`read-workout`), pulls full workout history, and diagnoses every lift.

## Features
- **Plateau detection** — e1RM (Epley) linear regression over last 6 sessions per lift; flat slope = plateau alert with a concrete break protocol (back-off sets, pause reps, deload timing).
- **Coach score** — composite of progressing vs plateaued lifts and RPE fatigue creep.
- **Push:pull balance + muscle volume** — tonnage per muscle group, imbalance warnings.
- **PR forecast** — projected e1RM 8 sessions out from regression slope.
- **Next-session prescription** — push / build / break-plateau with exact loads.
- **e1RM trajectory charts**, tonnage, set counts.
- **Demo mode** — synthetic 16-week athlete (12 lifts, engineered plateaus) in exact Hevy API shape, auto-runs so judges see full value with zero signup.
- **Webhook-ready** — HMAC-verified Hevy app webhook for instant re-analysis on workout save.

## Architecture
- Static frontend (`index.html`, `css/`, `js/`) — no build step, deploy anywhere.
- Serverless API (`api/`, Vercel-style; portable to Cloudflare Pages Functions):
  - `api/oauth/start.js` — authorize redirect + CSRF state cookie
  - `api/oauth/callback.js` — code→token exchange, httpOnly cookies, secret server-side only
  - `api/hevy.js` — paginated workout proxy (pageSize 10 cap handled)
  - `api/webhook.js` — `Hevy-Signature` HMAC-SHA256 verification
- Analytics engine (`js/analytics.js`) is pure functions over the Hevy workout shape — same code runs demo and real data, unit-testable.

## Run locally
`npx serve .` then open the page — demo auto-runs.
For real OAuth set env `HEVY_CLIENT_ID` / `HEVY_CLIENT_SECRET` (create app at developers.hevy.com, scope `read-workout`, redirect URI `https://<host>/api/oauth/callback`) and deploy to Vercel/Cloudflare.

## Roadmap
Routine write-back (`modify-routine`) to push prescribed sessions into Hevy, deload auto-scheduling, body-measurement correlation, shareable progress cards.
