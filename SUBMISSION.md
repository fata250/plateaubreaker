# Hevy Labs submission draft — PlateauBreaker

**Name:** PlateauBreaker — AI Coach for Hevy
**One-liner:** Connect Hevy, and PlateauBreaker tells you exactly why each lift stalled and what to do next session.
**Demo:** open the deployed URL — a synthetic 16-week athlete auto-loads, no signup needed. Click "Connect Hevy" for real OAuth data.
**How it works:** OAuth → paginated workout history → e1RM regression plateau detection, RPE fatigue model, push:pull balance, PR forecast, per-lift prescription → **routine write-back into Hevy** (POST /v1/routines, modify-routine scope; JSON/copy export fallback), **4-week deload calendar** with .ics export, **shareable 1200×630 progress card**, **adaptive prescription controls** (goal/readiness/load-step, persisted, flow into write-back), **consistency & readiness analytics** (sessions/week, streak, tonnage trend, RPE fatigue risk), **PR board**, **weekly sets-per-muscle flags**, **plate-loading calculator**, and **diagnosis CSV export**. Webhook re-analyzes on every saved workout.
**Stack:** static frontend + serverless API (Vercel/Cloudflare-ready), tokens httpOnly server-side.
**Live:** https://plateaubreaker.vercel.app · **Repo:** https://github.com/fata250/plateaubreaker · **Screenshots:** screenshots/
**Next steps before submitting:** 1) DONE modify-routine write-back verified live (routine created in Hevy), privacy/terms + pre-connect data box added, prescription unified; 2) register webhook URL, 3) record 60s demo video, 4) submit before 16 Jan 2027 23:59 PST.
