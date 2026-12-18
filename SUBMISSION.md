# Hevy Labs submission draft — PlateauBreaker

**Name:** PlateauBreaker — AI Coach for Hevy
**One-liner:** Connect Hevy, and PlateauBreaker tells you exactly why each lift stalled and what to do next session.
**Demo:** open the deployed URL — a synthetic 16-week athlete auto-loads, no signup needed. Click "Connect Hevy" for real OAuth data.
**How it works:** OAuth (read-workout) → paginated workout history → e1RM regression plateau detection, RPE fatigue model, push:pull balance, PR forecast, per-lift prescription. Webhook re-analyzes on every saved workout.
**Stack:** static frontend + serverless API (Vercel/Cloudflare-ready), tokens httpOnly server-side.
**Next steps before submitting:** 1) create OAuth app at developers.hevy.com (scope read-workout), 2) deploy + set HEVY_CLIENT_ID/SECRET, 3) register redirect URI + webhook URL, 4) record 60s demo video.
