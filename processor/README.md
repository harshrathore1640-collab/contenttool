# Free local video processor: TWO pipelines

Cloudflare Workers are the controller. This FFmpeg program runs on your own Linux/Windows PC or another no-fee computer; Cloudflare Workers Free does **not** execute native FFmpeg.

Install Python 3.11+, FFmpeg and FFprobe, then optionally pip install -r processor/requirements.txt for supported public-page retrieval.

### Pipeline A — download an existing Short/Reel and edit to 9:16

Local file:
```bash
python processor/cli.py --mode short --file ./my-short.mp4 --out ./exports/short --seconds 30
```

Public YouTube Short or Instagram Reel page, when publicly accessible and downloadable under applicable rights/terms:
```bash
python processor/cli.py --mode short --url "https://www.youtube.com/shorts/VIDEO_ID" --allow-remote --out ./exports/short --seconds 30
```

### Pipeline B — download a long gameplay video and create multiple clips

Local file:
```bash
python processor/cli.py --mode long --file ./gameplay.mp4 --out ./exports/highlights --clips 5 --seconds 30
```

Public video page:
```bash
python processor/cli.py --mode long --url "https://www.youtube.com/watch?v=VIDEO_ID" --allow-remote --out ./exports/highlights --clips 5 --seconds 30
```

Both pipelines output playable 1080x1920 H.264 MP4s, audio if available, and a JSON manifest of clip start times. Optional: `--music licensed.mp3`.

The long-video pipeline now selects **activity-ranked highlight candidates** using FFmpeg: grayscale samples at 2 frames/second are compared for scene movement, and high-activity, mostly non-overlapping 30-second windows are preferred. This is a free algorithmic signal, **not a trained model or guaranteed viral-moment predictor**. You can choose `--selection motion` (default) or `--selection spread` (previous evenly spaced behavior). No automatic trend-audio library, subtitles, effects or Instagram publishing is implemented. Future scoring will replace the candidate selection. Platform retrieval can fail due to restrictions, changing sites, unavailable media, or rights. Do not use credentials or evasion to access private/restricted content.

### Automated Cloudflare job coordination

The Worker stores pending render jobs, and the processor runner can poll claimable jobs using the existing ADMIN_TOKEN. Jobs are not actually rendered on Cloudflare. This CLI processes one task directly on your own computer; the separate `worker_client.py` runner connects the Cloudflare job queue to local processing and reports the result.

For example, `python processor/cli.py --mode long --file gameplay.mp4 --out exports --clips 5 --seconds 30 --selection motion`. The manifest includes selected timestamps and measured visual activity. Motion scoring does not yet understand voice, punchlines, HUD state or game objectives; these require future multimodal/transcript evaluation.

### Phase 5 — automatic speech subtitles and animated opening hooks

Both video modes support **local CPU speech transcription**, timed caption groups and a short on-screen hook. No paid AI API is used. Install the optional local model dependency:

```bash
pip install -r processor/requirements-captions.txt
```

The model is downloaded and cached on first use. Requires FFmpeg built with **libass** for hard-burned overlays.

```bash
python processor/cli.py --mode short --file ./short.mp4 --out ./exports/short --seconds 30 --captions auto --hook auto
python processor/cli.py --mode long --file ./gameplay.mp4 --out ./exports/long --clips 5 --seconds 30 --captions auto --hook auto --selection motion
```

Use `--language en` or `--language hi` when known, or `--whisper-model base` for a larger CPU model. `--captions off --hook ""` produces an uncaptioned video with no hook; it is the backward-compatible engine default. The CLI defaults to captions and hooks **on**.

The polling runner also defaults to captions and hooks on. Set `CONTENTTOOL_CAPTIONS=off` to disable model downloads. Subtitle transcription depends on actual speech; silence produces no fabricated captions. Transcription errors fail the render visibly rather than claiming success. Hook text is original generic text, not a factual claim about game footage. Background music remains an optional locally provided file; automated trending-music discovery is not implemented.
