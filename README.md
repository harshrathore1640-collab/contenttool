# ContentTool — GTA 6 Creator Research Agent

Cloudflare-first GTA 6 research, draft scheduling, video-processing job control and optional browser-side video editor. Python/FFmpeg runs separately from Workers. Live hosting, storage, and Instagram publishing are not automatically enabled or deployed by these files.

## Included
- Cloudflare Agents SDK Durable Object with persistent SQLite tables for research, ideas and run history.
- Real YouTube Data API search and video statistics (3 queries, max 10 recent videos per query; about 300 search quota units per run, plus low-cost statistics lookup).
- Transparent research scoring from views/hour and engagement. This is not a prediction of virality.
- Add ideas, draft captions, and save future publication times (planning does not post).
- Cron-driven research twice daily and automatic planning of up to 10 reference ideas per India-local day, conditional on YouTube credentials. Evening runs plan tomorrow; morning runs replenish today.
- Admin-token-protected API and zero auto-publishing.
- Responsive dark dashboard served by the Worker.

## Run locally
1. Install Node.js 22+, then `npm install`.
2. Copy `.dev.vars.example` to `.dev.vars` and fill in `ADMIN_TOKEN` and `YOUTUBE_API_KEY`.
3. `npm run dev`, open the local Worker URL and enter your admin token.
4. `npm run test` validates date/slot logic, `npm run check` validates types, and `npx wrangler deploy --dry-run` checks bundling.

## Deploy (free services only)
1. Confirm Cloudflare Workers Free and that no paid add-ons are enabled.
2. Configure `ADMIN_TOKEN` and `YOUTUBE_API_KEY` as Worker secrets; never commit tokens.
3. Run `npm run deploy` from an authenticated Cloudflare CLI.
4. Open the resulting workers.dev endpoint and `/health`.
5. Run one manual discovery, confirm results, add an idea, and create a planned item.

This repository does not automatically deploy from GitHub yet. The GitHub Actions workflow validates date logic, TypeScript, the bundle, and a local Worker/Durable Object smoke test without deploying or creating paid resources.

## API endpoints
- `GET /health` — availability, never returns secrets.
- `GET /api/dashboard` — protected state and integration readiness.
- `POST /api/discover` — protected live YouTube research.
- `POST /api/ideas` — JSON `{"researchId":"VIDEO_ID"}`.
- `POST /api/plan-day` — JSON `{"date":"2027-01-12"}`; fills up to ten free India-time slots from real saved research and existing ideas.\n- `POST /api/plan` — JSON `{"id":"IDEA_ID","plannedAt":"2027-01-01T10:00:00+05:30","caption":"..."}`.

API endpoints require `Authorization: Bearer <ADMIN_TOKEN>`.

## Free-tier and safety boundaries
Agent scheduling uses Cloudflare Cron Triggers. Trending Instagram Reels are not accessible via unrestricted public official search; this integration is not implemented. Heavy FFmpeg rendering and Whisper cannot run as conventional free Cloudflare Workers workloads. A separate suitable processor will be required before enabling an editing pipeline. Instagram publishing requires account authorization, permissions, eligible media, and the Instagram API. The 10-reels/day figure is a target rather than a demonstrated delivery rate.

YouTube discovery uses official metadata only. Import/render/publishing should require a supported media source and rights/usage rules.

## Next phases
Media source library; FFmpeg processing benchmark on a free or user-owned processor; Instagram OAuth and test publishing; reliable queue, backoff and quota-safe progress reporting; automated performance insights.

## Source connectors
- YouTube source discovery now targets **short** and **long** videos separately via the official YouTube Data API. API search responses are metadata, never video bytes.
- `POST /api/sources`: JSON `{"url":"https://www.youtube.com/watch?v=VIDEO_ID","usageBasis":"review-needed","title":""}`. With a YouTube API key this fetches real details including duration and views; without a key it uses YouTube public oEmbed metadata (title/channel/thumbnail only); for Instagram Reels this records a user-supplied reference and title, without unofficial scraping.
- `POST /api/sources/media`: JSON `{"sourceId":"youtube:VIDEO_ID","mediaUrl":"https://your-media-host.example/video.mp4"}`. This registers an externally hosted file location only if the exact hostname is included in the comma-separated `MEDIA_HOSTS` Worker secret.
- The file is marked **linked-unverified** until a separate video processor verifies the actual file bytes, playable format and eligibility. No source is downloaded, rendered or uploaded by this stage.
- Source usage is logged as owner-supplied metadata (`owned`, `licensed`, `creator-permitted`, `review-needed`); it is not independently validated by the program.
- Unit tests include video URL parsing, YouTube metadata lookup with a mocked API, duration classification and rejection of insecure or unapproved media hosts.
- YouTube `search.list` calls consume API quota; with two searches twice daily, discovery budgets approximately 400 search units daily, plus statistics lookups. Confirm the project's actual quota.

## Dual video processing pipelines (free local rendering)

- **Pipeline A — Shorts/Reels:** retrieve a supported publicly available video (or provide a local file); edit it to a vertical H.264 MP4.
- **Pipeline B — long gameplay:** retrieve or supply a long video; extract multiple spaced 5–60 second vertical MP4 clip candidates.
- Cloudflare stores processing jobs in its existing Durable Object; POST `/api/process/create` with `{"sourceId":"youtube:VIDEO_ID","mode":"long","clipCount":5,"seconds":30}`.
- A self-hosted Python runner uses `/api/process/claim` and `/api/process/finish` to process jobs, with a lease to avoid duplicate claims.
- Outputs stay on the runner and remain **rendered-local**. They are not available for Instagram API publication until a future storage/upload pipeline is built.
- Neither native FFmpeg nor arbitrary media downloads run in Cloudflare Workers Free.
- Usage status must be set on sources before rendering. Public availability/credit is not by itself a reuse license.
- See [processor/README.md](processor/README.md) for both commands and runner setup.

## Phase 4 — motion-assisted gameplay highlights
The long gameplay pipeline can now rank candidate time windows by sampled visual change using FFmpeg on the self-hosted processor (`--selection motion`, default). The output manifest records measured activity scores and clip timestamps. `--selection spread` is a deterministic fallback. This is *not* a learned virality prediction and does not yet perform speech transcription, semantic highlight understanding or Instagram publishing. The existing Shorts/Reels pipeline remains unchanged.

## Phase 5 — AI editing (local only)
Both Shorts/Reels and long gameplay pipelines now have optional automatic **faster-whisper CPU speech transcription**, short timed caption groups, animated ASS/libass burned-in subtitles and opening hooks. The Python CLI and worker runner default to `captions=auto` and `hook=auto`; the low-level engine defaults off for backwards compatibility. Install `processor/requirements-captions.txt` and FFmpeg/libass. Whisper models download to local cache on first use, without paid APIs. Clip manifests record overlays and transcription mode. No claim of virality, automatic music rights, cloud video storage or Instagram posting.

## Phase 6 — Optional cloud media storage and Instagram publishing preparation

- `MEDIA_BUCKET`: optional R2 binding (configure manually only after confirming your Cloudflare account can use it without paid activation). No bucket is provisioned by code. Leave this unset to keep storage disabled.
- `MEDIA_SIGNING_KEY`: a long random Worker secret required for short-lived signed media links.
- The self-hosted runner can PUT finished clips to `/api/media/{jobId}/{clipIndex}` using its job lease. Maximum clip upload size is 60MB.
- Signed `/media/clips/{jobId}/{index}.mp4?expires=...&sig=...` links let Meta fetch media, and expire within 48 hours.
- `POST /api/publish/prepare` returns preview only, `/api/publish/create` creates a Meta container, `/api/publish/check` checks readiness and `/api/publish/confirm` publishes when ready.
- **Real publishing disabled by default**. It requires Worker secrets `IG_USER_ID`, `IG_ACCESS_TOKEN`, `IG_API_VERSION` (for Meta Facebook Login) and explicit `IG_PUBLISH_ENABLED=true` when account authorization and permissions have been verified. The app does not set it for you.
- API callers use the same protected `ADMIN_TOKEN`; do not share it. Instagram calls require a professional account and suitable publishing permissions.
- No paid resource, R2 bucket, Instagram account, or publishing credential was created by this development commit.

### Processor-to-storage upload
Set `CONTENTTOOL_UPLOAD=true` on the self-hosted Python runner **only after** a free/eligible R2 bucket is explicitly configured and bound as `MEDIA_BUCKET`. The runner streams each MP4 with its authenticated short-lived processing lease, then reports completion. By default uploads are OFF and videos remain local. The R2 upload ceiling is 60 MB per clip. Upload is not a public publish action.

## Phase 7 — Production readiness & real-video draft queue
- `GET /api/pipeline/report?date=YYYY-MM-DD` reports configured services, actual uploaded clip inventory, runner activity, eligible clips and daily planning gaps. No secrets are returned.
- `POST /api/pipeline/draft` with `{"date":"2027-02-05"}` assigns up to 10 India-time draft slots from real uploaded MP4 files with permitted usage status. It does not synthesize clips or send Meta API calls. Draft records are persisted and deduplicated.
- The dashboard has readiness and draft queue controls. Live publishing and free-tier cloud infrastructure verification remain separate deployment gates.

## Phase 8 — Cloudflare-hosted browser MP4 editor (no paid rendering service)
- Cloudflare Workers Static Assets serves `/editor/`; the user chooses a **local** permitted video file to avoid CORS and platform-download restrictions.
- **Pipeline A:** an existing Short/Reel file (up to 180 seconds) can be trimmed and vertically reframed.
- **Pipeline B:** a long gameplay file can produce up to 3 manually spread clips in one browser session. This is not motion-based selection; the separate Python processor still supports motion ranking and AI captions.
- FFmpeg.wasm runs **in the user's browser**, outputting local 540×960 H.264 MP4s (up to 250MB input; browsers may run out of memory sooner). It does not run in the Cloudflare Worker and does not upload the footage.
- Install with `npm install`; `npm run build:web` copies the FFmpeg worker and bundles the browser UI; `npm run dev` starts Wrangler. The FFmpeg core is fetched from a third-party CDN on first export, so browser connectivity is required. The code itself never sends selected video files to that CDN.
- This is a practical manual browser-editing alternative, **not unattended 10-reels/day automation**. Running video encoding in an always-on background process would require a permitted external processor or a paid-capable server; Cloudflare Workers Free cannot run native FFmpeg.
- Nothing has been deployed, no account subscription changed and no Instagram post created. Live deployment still requires a verified free-usage account, configuration of an admin secret and testing on the deployed endpoint.

## Phase 9: gated Cloudflare Workers deployment

A manual-only GitHub Actions workflow now prepares deployment to the existing Cloudflare account, with explicit Workers Free confirmation, protected ADMIN_TOKEN and live smoke tests. **The connected Cloudflare API does not expose subscription status, and no live Worker has been deployed as part of this phase.** See [docs/PHASE9-DEPLOY.md](docs/PHASE9-DEPLOY.md) for exact setup and limits.

## Phase 10 — Real browser export test
An end-to-end Playwright test now opens the Cloudflare-hosted editor in Chromium and generates actual H.264 MP4 exports for **both** the Short/Reel and long-video paths. It validates nonempty output blobs. FFmpeg.wasm uses the browser's CPU; the Worker never processes video. This test uses synthetic input clips, not footage obtained from YouTube/Instagram. Real platform downloading and unattended editing remain separate work.

## Phase 11 — Real-media import QA and export provenance

The Cloudflare-hosted browser editor supports both established pathways: an existing Short/Reel file and long gameplay footage. Before exporting, the user records local/YouTube/Instagram origin, an optional canonical original-video URL, and an explicit self-attested reuse basis. This is operator-supplied information, **not independent copyright verification**. Exported MP4s are checked for the basic `ftyp` container signature, and a downloadable JSON report records the source file name/size, usage declaration, clip timestamps/sizes and that media remained local and unpublished. Browser CI covers export reports for both pipelines. Real external media retrieval and live deployment remain separate tasks; no billed Cloudflare product or Instagram posting is enabled.

## Phase 12 — Cloudflare deployment preflight
A new fail-closed, read-only Cloudflare account preflight has been added to the existing manual-only deployment workflow. It checks correct account/subdomain, Worker presence and API read permissions before deployment and never interprets a `standard` usage model as a confirmed free subscription. CI unit tests cover wrong-account/403/Worker already present. Deployment has not been triggered, and no billed resources were provisioned. See `docs/PHASE9-DEPLOY.md`.

## Phase 15 — Production safety hardening
Production health now reflects **actual** Instagram publishing configuration rather than hardcoding `false`, so misconfigured production cannot pass the live safety smoke test unnoticed. `/health` reports safe boolean flags for admin secret presence and optional storage binding without revealing secrets. The dashboard likewise reports publishing enabled only when the full Meta configuration is present. Static dashboard responses disable caching and prevent referrer leakage, including signed media links. Expanded real local-Worker smoke tests require the dashboard/processor to reject anonymous or invalid tokens, Meta publishing to stay disabled, and unsigned media access to fail. The live deploy smoke test also ensures the Worker has its admin secret, storage is not enabled, and all intended publishing actions remain disabled. No live deployment is attempted until explicit Free-plan confirmation and private deployment credentials are provided.

## Video link input (two source methods)
The Cloudflare editor has two explicit inputs: **Upload from Laptop** and **Paste Video Link**. Browser editing can retrieve directly accessible HTTPS MP4 files only when the host permits cross-origin fetching (CORS) and the file is below 250 MB; downloaded files are processed on-device, not in Workers. YouTube and Instagram page links instead use the existing authenticated source-import and processing-job queue. Those jobs **do not produce downloadable clips until the separate Python runner is running, and download-from-cloud requires configured eligible storage**. A public video page is not a raw MP4 asset. No paid services or Instagram publishing are enabled by this change. YouTube trend discovery is a separate metadata feature requiring the `YOUTUBE_API_KEY` Cloudflare secret; manual video reference imports remain possible without it.
