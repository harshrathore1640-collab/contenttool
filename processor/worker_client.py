"""Poll Cloudflare controller for render jobs and run the FFmpeg pipelines on this machine.

The controller's token is loaded from environment variables; no source credentials are stored.
This runner does NOT upload the exported MP4; job completion means local render only.
"""
from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from tempfile import TemporaryDirectory

from engine import ProcessingError, process_video, retrieve


class ApiError(RuntimeError):
    pass


def api(base: str, token: str, path: str, data: dict) -> dict:
    body = json.dumps(data).encode()
    req = urllib.request.Request(base.rstrip("/") + path, data=body,
                                 headers={"Authorization": "Bearer " + token,
                                          "Content-Type": "application/json"},
                                 method="POST")
    try:
        with urllib.request.urlopen(req, timeout=45) as response:
            return json.load(response)
    except urllib.error.HTTPError as exc:
        raise ApiError(f"API HTTP {exc.code}") from exc


def process_job(job: dict, output_root: Path, allow_remote: bool) -> dict:
    mode = job["mode"]
    count = int(job.get("clipCount") or 1)
    seconds = float(job.get("seconds") or 30)
    job_id = job["id"]
    output_dir = output_root / job_id
    media_url = job.get("referenceUrl", "")
    if not allow_remote:
        raise ProcessingError("Runner not enabled for remote source retrieval")
    with TemporaryDirectory(prefix="gta-job-") as tmp:
        source = retrieve(media_url, Path(tmp))
        return process_video(source, output_dir, mode, count, seconds, selection="motion",
                             captions=os.environ.get("CONTENTTOOL_CAPTIONS", "auto"),
                             hook=os.environ.get("CONTENTTOOL_HOOK", "auto"),
                             model_size=os.environ.get("CONTENTTOOL_WHISPER_MODEL", "tiny"),
                             language=os.environ.get("CONTENTTOOL_LANGUAGE") or None)


def main() -> int:
    base = os.environ.get("CONTENTTOOL_URL", "").strip()
    token = os.environ.get("CONTENTTOOL_ADMIN_TOKEN", "").strip()
    if not base.startswith("https://") or not token:
        print("Set CONTENTTOOL_URL (https) and CONTENTTOOL_ADMIN_TOKEN", file=sys.stderr)
        return 2
    root = Path(os.environ.get("CONTENTTOOL_OUTPUT", "./exports")).resolve()
    allow_remote = os.environ.get("CONTENTTOOL_ALLOW_REMOTE", "false").lower() == "true"
    one_shot = "--once" in sys.argv
    while True:
        try:
            claimed = api(base, token, "/api/process/claim", {})
            job = claimed.get("job")
            if job:
                try:
                    result = process_job(job, root, allow_remote)
                    api(base, token, "/api/process/finish", {"id": job["id"], "lease": job["lease"],
                                                               "ok": True, "detail": str(len(result["clips"])) + " MP4 files rendered locally"})
                    print(f"Finished {job['id']}: {len(result['clips'])} locally rendered MP4s")
                except Exception as exc:
                    api(base, token, "/api/process/finish", {"id": job["id"], "lease": job["lease"],
                                                               "ok": False, "detail": str(exc)[:300]})
                    print("Job failed: " + str(exc), file=sys.stderr)
        except (ApiError, OSError) as exc:
            print("Poll error: " + str(exc), file=sys.stderr)
        if one_shot:
            return 0
        time.sleep(30)


if __name__ == "__main__":
    raise SystemExit(main())
