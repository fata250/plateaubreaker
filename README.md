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

## v2 (2026-12-18)
- Premium UI: score ring, gradient hero, prescription panel.
- **Routine write-back**: "Send routine to Hevy" → `api/routine.js` POSTs the prescribed next session to `POST /v1/routines` with the user's OAuth token (needs `modify-routine` scope enabled on the Hevy app + reconnect; graceful 403 message otherwise). Always-available fallbacks: routine JSON download + copy prescription.
- **Shareable progress card**: 1200×630 canvas card, PNG download + Web Share.
- **4-week deload calendar**: Rebuild/Build/Deload/Test (or Build/Push/Deload/Test) with dates, % loads, .ics export.
- Screenshots in `screenshots/` for the Labs submission.

## v3 features (2026-12-19, Groq-built `js/features.js`)
- **Adaptive prescription controls** — goal (strength/balanced/hypertrophy), readiness (fresh/normal/tired), and load step (1.25/2.5/5kg) instantly re-prescribe loads/sets/reps; settings persist in localStorage and flow into the Hevy routine write-back, routine JSON, and copy export.
- **Consistency & readiness** — sessions/week (last 4 vs prior 4), weekly streak, days since last workout, weekly tonnage trend, average RPE + fatigue risk + RPE trend.
- **PR board** — top 5 lifts by best e1RM with heaviest set and best-volume session.
- **Weekly sets per muscle** — working sets/week over the last 4 weeks with Low/Optimal/High flags.
- **Plate loading** — per-side plates for the top prescribed lift on a 20kg bar.
- **Diagnosis CSV export** — every lift's e1RM, slope, plateau, gain, forecast, and prescription.

## v4 (2026-12-19, DeepSeek V4 Flash via OmniRoute free-combo)
- **Broadsheet redesign** — cream paper, ink rules, safety-orange signal, Georgia display + mono figures; no gradients/glass/emoji.
- **Coach briefing** — blunt weekly summary with real numbers (score, plateau count, frequency change, RPE/fatigue, push:pull).
- **Plateau autopsy** — per-lift cause diagnosis (fatigue / volume / intensity ceiling / inconsistency / adaptation) with evidence, fix protocol, timeline (`js/coach.js`).
- **Test-day attempt ladder + warm-up ramp** — opener/second/third/stretch from e1RM (third capped at 100% when plateaued), full warm-up ramp to opener.
- **3-day split builder** — Push/Pull/Legs distribution of top lifts.

- **Exercise photography** — generated newspaper-style image for each of the 12 demo lifts, shown in prescriptions, PR board, plateau autopsy, alerts and lift table; keyword mapping + fallback for real Hevy exercise names (`js/exercise-images.js`).

## v5 pre-submission fixes (2026-12-20)
- Privacy (`privacy.html`) and Terms (`terms.html`) pages, linked from hero data box and footer.
- Pre-connect data explanation box: what is read, httpOnly server-side tokens, write only on explicit click.
- Prescription contradiction fixed: one adjusted prescription source (`adjustPrescription` with current goal/readiness/load-step) now feeds prescription panel, plateau alerts, lift table, routine write-back/JSON/copy, and diagnosis CSV; detail text load/reps match the adjusted numbers.
- Demo generator rotates all 12 lifts (was 8 shown): 64 workouts, 12 lifts, coach score 52, 5 plateaus, 960 working sets.
