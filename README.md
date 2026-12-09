# ContentTool — GTA 6 Creator Research Agent

Cloudflare-first starter project for discovering GTA 6 video research, ranking candidates, saving ideas and preparing schedules. **No video downloading, editing, Instagram posting, copyright clearance, or AI generation is implemented yet.** No fabricated analytics.

## Included
- Cloudflare Agents SDK Durable Object with persistent SQLite tables for research, ideas and run history.
- Real YouTube Data API search and video statistics (3 queries, max 10 recent videos per query; about 300 search quota units per run, plus low-cost statistics lookup).
- Transparent research scoring from views/hour and engagement. This is not a prediction of virality.
- Add ideas, draft captions, and save future publication times (planning does not post).
- Cron-driven research twice daily, conditional on YouTube credentials.
- Password-protected API via an ADMIN_TOKEN secret and zero auto-publishing.
- Responsive dark dashboard served by the Worker.

## Run locally
1. Install Node.js 20+, then `npm install`.
2. Copy `.dev.vars.example` to `.dev.vars` and fill in `ADMIN_TOKEN` and `YOUTUBE_API_KEY`.
3. `npm run dev`, open the local Worker URL, enter your admin token.
4. `npm run check` validates types.

## Deploy (free services only)
1. Set an appropriate `ADMIN_TOKEN` and `YOUTUBE_API_KEY` using Cloudflare **Worker secrets**. Never commit actual tokens.
2. Run `npm run deploy` only after confirming the account remains on **Workers Free**, and that no paid add-ons are enabled.
3. Visit your resulting workers.dev endpoint and `/health`.
4. Run one manual discovery, confirm real results, add an idea, and create a planned item.

Nothing automatically deploys from GitHub with this repository yet; connecting a Cloudflare account to GitHub or running a local deploy command is required.

## API endpoints
- `GET /health` — availability, never returns secrets.
- `GET /api/dashboard` — protected state and integration readiness.
- `POST /api/discover` — protected live YouTube research.
- `POST /api/ideas` — JSON `{"researchId":"VIDEO_ID"}`.
- `POST /api/plan` — JSON `{"id":"IDEA_ID","plannedAt":"2027-01-01T10:00:00+05:30","caption":"..."}`.

API endpoints require `Authorization: Bearer <ADMIN_TOKEN>`.

## Free-tier and safety boundaries
Agent scheduling uses Cloudflare Cron Triggers. Trending Instagram Reels are not accessible via unrestricted public official search; this integration is not implemented. Heavy FFmpeg rendering and Whisper cannot run as conventional free Cloudflare Workers workloads. A separate suitable processor will be required before enabling an editing pipeline. Instagram publishing requires account authorization, permissions, eligible media, and the Instagram API. The 10-reels/day figure is a target rather than a demonstrated delivery rate.

YouTube discovery uses official metadata only. Import/render/publishing should require a supported media source and rights/usage rules.

## Next phases
Media source library; FFmpeg processing benchmark on a free or user-owned processor; compliant Instagram OAuth and test publishing; reliable queue, backoff and quota-safe progress reporting; automated performance insights.
