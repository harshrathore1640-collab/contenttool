# Phase 9 — Controlled Cloudflare Worker Deployment

Status: deployment workflow is prepared and tested in CI. It is NOT an actual live deployment.

Cloudflare account: 95f6c026d8ce3c03f9044ad45ba4a4c9; workers.dev subdomain: harshrathore1640.
Target URL after successful deployment: https://gta-contenttool.harshrathore1640.workers.dev

## Free-only safeguard

The connected Cloudflare API reports the standard Workers usage model, which does not prove Free billing status. Before running the manual deployment confirm Workers Free in the Cloudflare Dashboard. The GitHub workflow requires an explicit YES confirmation, builds only the existing Worker with SQLite Durable Object, cron and static assets, and never provisions R2, Containers, Stream or paid AI.

## Needed GitHub Actions secrets

Open the existing repo > Settings > Secrets and variables > Actions > New repository secret.

- CLOUDFLARE_API_TOKEN: restricted Cloudflare API token for Workers deployments on this account. Keep out of chat and commits.
- CONTENTTOOL_ADMIN_TOKEN: at least 32 cryptographically random characters; this is your dashboard credential.
- CONTENTTOOL_YOUTUBE_API_KEY: optional YouTube Data API v3 key.

These are GitHub Actions credentials, not reconnection of the already linked ChatGPT Cloudflare account.

## One-time live deployment

1. Confirm account plan Free and no paid features.
2. GitHub > Actions > Deploy ContentTool to Cloudflare (manual, Free-only gate) > Run workflow from main.
3. Set the manual Free plan confirmation input to YES only after verifying the plan.
4. The workflow builds, tests, deploys via Wrangler, installs admin token, and runs live smoke checks.
5. Open the URL above and enter CONTENTTOOL_ADMIN_TOKEN in the protected dashboard.

This is intentionally not triggered automatically on GitHub push. Instagram publishing remains disabled and media storage remains unconfigured.

## Next phase

Test encoding in a real browser against a permitted GTA gameplay video and resolve runtime issues. For fully unattended ten reels per day, an actual always-running FFmpeg runner remains necessary; a Cloudflare Worker and browser editor cannot provide native always-on processing at zero cost.

## Phase 12: live deployment preflight (read-only)
The manual GitHub deployment workflow runs `node scripts/cloudflare-preflight.mjs` after building and before deployment. It verifies Cloudflare API credentials can read Workers account settings, account-specific workers.dev subdomain and current script list; it does not change or pay for anything. The result explicitly reports `freeSubscriptionVerified: false`: Cloudflare's standard/default usage model **does not prove Workers Free billing**. The operator's Free-plan confirmation is required independently. The current ChatGPT Cloudflare connection has Workers permissions but NOT Cloudflare Billing Read permission, so it cannot verify the subscription. No reconnection of ChatGPT is required. The next deployment requires privately setting GitHub Actions secrets and verifying Workers Free through the dashboard. Never paste API keys into chat.

## Phase 13 — Private, read-only launch checklist
On GitHub, open **Actions → ContentTool Launch Readiness (read-only) → Run workflow** on main. Set the Workers Free confirmation according to what your Cloudflare Dashboard actually says; default **NO** is safe. The workflow reports only whether `CLOUDFLARE_API_TOKEN` and `CONTENTTOOL_ADMIN_TOKEN` secrets exist and the latter meets the minimum length; it never prints their values. With a Cloudflare token it also verifies the workers.dev account via read-only API calls. No deployment or paid changes are possible from this workflow. Review the job's **Summary** for precise blockers. If the summary reports `READY_FOR_MANUAL_DEPLOY`, use the separate **Deploy ContentTool to Cloudflare** workflow; the readiness workflow never initiates deployment itself.
