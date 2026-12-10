"""Low-cost visual-activity highlight ranking for locally accessible gameplay videos.

This is a measurable motion/scene-change heuristic, not a trained viral predictor.
Sampling is capped to keep CPU and memory bounded on free/self-hosted processors.
"""
from __future__ import annotations

import math
import subprocess
from pathlib import Path

SAMPLE_FPS = 2
FRAME_WIDTH = 80
FRAME_HEIGHT = 46
FRAME_BYTES = FRAME_WIDTH * FRAME_HEIGHT
MAX_ANALYSIS_SECONDS = 2 * 60 * 60


def motion_series(source: Path, duration: float) -> list[float]:
    """Return per-sample mean absolute grayscale difference, scaled 0–100."""
    sampled = min(duration, MAX_ANALYSIS_SECONDS)
    if sampled <= 0:
        return []
    command = [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin",
        "-i", str(source), "-t", f"{sampled:.3f}", "-an",
        "-vf", f"fps={SAMPLE_FPS},scale={FRAME_WIDTH}:{FRAME_HEIGHT},format=gray",
        "-f", "rawvideo", "-pix_fmt", "gray", "pipe:1"
    ]
    try:
        result = subprocess.run(command, capture_output=True, timeout=180)
    except (FileNotFoundError, subprocess.TimeoutExpired) as exc:
        raise RuntimeError("Visual activity sampling unavailable") from exc
    if result.returncode != 0:
        raise RuntimeError(result.stderr.decode("utf-8", "replace")[-400:])
    data = result.stdout
    count = len(data) // FRAME_BYTES
    if count < 2:
        return []
    diffs = [0.0]
    previous = data[:FRAME_BYTES]
    # Strided difference is sufficient to rank windows without ML or numpy.
    for i in range(1, count):
        current = data[i * FRAME_BYTES:(i + 1) * FRAME_BYTES]
        step = 8
        mean_diff = sum(abs(current[j] - previous[j]) for j in range(0, FRAME_BYTES, step)) / math.ceil(FRAME_BYTES / step)
        diffs.append(round(100.0 * mean_diff / 255.0, 3))
        previous = current
    return diffs


def rank_highlights(activity: list[float], duration: float, length: float, count: int) -> list[dict]:
    """Choose high-activity intervals, preferentially avoiding overlapping clips.

    For clips longer than the analyzed window we use a deterministic fallback.
    Rankings describe measured image activity; they do not promise views or virality.
    """
    if not (5 <= length <= 60 and 1 <= count <= 20 and duration >= length):
        raise ValueError("Invalid clip length, count or video duration")
    last_start = max(0.0, duration - length)
    analysis_duration = min(duration, len(activity) / SAMPLE_FPS)
    # Candidate starts at 2-second intervals plus the exact last valid start.
    starts = [float(i) for i in range(0, int(last_start) + 1, 2)]
    if not starts:
        starts = [0.0]
    if starts[-1] != last_start:
        starts.append(last_start)
    prefix = [0.0]
    for value in activity:
        prefix.append(prefix[-1] + max(0.0, value))
    scored: list[dict] = []
    for start in starts:
        lo = max(0, min(len(activity), int(start * SAMPLE_FPS)))
        hi = max(lo, min(len(activity), int((start + length) * SAMPLE_FPS)))
        value = (prefix[hi] - prefix[lo]) / max(1, hi - lo) if start < analysis_duration else 0.0
        scored.append({"start": round(start, 2), "activity": round(value, 3), "method": "motion"})
    scored.sort(key=lambda row: (-row["activity"], row["start"]))
    selected: list[dict] = []
    for candidate in scored:
        if all(abs(candidate["start"] - item["start"]) >= length for item in selected):
            selected.append(candidate)
            if len(selected) == count:
                break
    # If spacing is impossible, still produce up to count distinct candidates.
    if len(selected) < count:
        for candidate in scored:
            if all(candidate["start"] != item["start"] for item in selected):
                selected.append(candidate)
                if len(selected) == count:
                    break
    return sorted(selected, key=lambda x: x["start"])


def highlight_candidates(source: Path, duration: float, length: float, count: int) -> list[dict]:
    if duration < length or count < 1 or count > 20:
        raise ValueError("Invalid clip request")
    measured = motion_series(source, duration)
    selected = rank_highlights(measured, duration, length, count)
    if len(selected) != count:
        raise ValueError("Video does not have enough distinct clip positions")
    return selected
