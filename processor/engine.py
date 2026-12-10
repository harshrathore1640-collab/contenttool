"""Two GTA video pipelines: remix an existing short or cut highlights from a long video.

Only processes a local file or a source that can be legitimately fetched with the
operator's configured access. No Cloudflare paid compute is used.
"""
from __future__ import annotations

import json
import math
import shutil
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlsplit
from highlights import highlight_candidates
from editor import decorate_clip, EditingError


class ProcessingError(RuntimeError):
    pass


def run(command: list[str], timeout: int = 900) -> str:
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=timeout)
    except FileNotFoundError as exc:
        raise ProcessingError(f"Missing executable: {command[0]}") from exc
    except subprocess.TimeoutExpired as exc:
        raise ProcessingError(f"Command timed out: {command[0]}") from exc
    if result.returncode != 0:
        raise ProcessingError((result.stderr or result.stdout or "Command failed")[-1600:])
    return result.stdout


def probe(path: Path) -> dict:
    if not path.is_file():
        raise ProcessingError(f"Input video missing: {path}")
    data = json.loads(run([
        "ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height",
        "-of", "json", str(path)
    ], timeout=60))
    duration = float(data.get("format", {}).get("duration") or 0)
    if not math.isfinite(duration) or duration <= 0:
        raise ProcessingError("Invalid video duration")
    if not any(s.get("codec_type") == "video" for s in data.get("streams", [])):
        raise ProcessingError("No video stream")
    return {"duration": duration, "has_audio": any(s.get("codec_type") == "audio" for s in data.get("streams", []))}


def retrieve(url: str, destination: Path, maximum_mb: int = 600) -> Path:
    """Best-effort platform fetch with yt-dlp, without private login or bypassing protections."""
    u = urlsplit(url)
    allowed = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be",
               "www.youtu.be", "instagram.com", "www.instagram.com"}
    if u.scheme != "https" or u.hostname not in allowed or u.username or u.password:
        raise ProcessingError("Only supported public HTTPS video pages are accepted")
    destination.mkdir(parents=True, exist_ok=True)
    template = str(destination / "source.%(ext)s")
    run([
        "yt-dlp", "--no-playlist", "--no-progress", "--no-warnings", "--no-config",
        "--max-filesize", f"{maximum_mb}M", "-f", "bv*+ba/b",
        "--merge-output-format", "mp4", "-o", template, url
    ], timeout=1200)
    candidates = [p for p in destination.glob("source.*") if p.suffix.lower() in {".mp4", ".mkv", ".webm", ".mov"}]
    if len(candidates) != 1:
        raise ProcessingError("Could not obtain one playable video; source may restrict downloads")
    return candidates[0]


def positions(duration: float, seconds: float, count: int) -> list[float]:
    if seconds < 5 or seconds > 60:
        raise ProcessingError("Clip length must be 5–60 seconds")
    if count < 1 or count > 20:
        raise ProcessingError("Clip count must be 1–20")
    if duration < seconds:
        raise ProcessingError("Source is shorter than requested clip")
    # Deterministic spread across the video: candidate extraction, not claimed virality detection.
    usable = duration - seconds
    if count == 1:
        return [round(usable / 2, 2)]
    return [round(usable * i / (count - 1), 2) for i in range(count)]


def render(source: Path, output: Path, start: float, length: float, has_audio: bool,
           label: str = "", music: Path | None = None) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    video_filter = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,format=yuv420p"
    args = ["ffmpeg", "-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-ss", str(start), "-i", str(source)]
    if music:
        if not music.is_file():
            raise ProcessingError("Music file missing")
        args += ["-stream_loop", "-1", "-i", str(music)]
    args += ["-t", str(length), "-vf", video_filter]
    if music and has_audio:
        args += ["-filter_complex", "[0:a]volume=1.0[a];[1:a]volume=0.14[b];[a][b]amix=inputs=2:duration=first[m]", "-map", "0:v:0", "-map", "[m]"]
    elif music:
        args += ["-map", "0:v:0", "-map", "1:a:0", "-af", "volume=0.14"]
    else:
        args += ["-map", "0:v:0"]
        if has_audio:
            args += ["-map", "0:a:0"]
    args += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p",
             "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-movflags", "+faststart", "-shortest", str(output)]
    run(args, timeout=1200)
    if not output.exists() or output.stat().st_size == 0:
        raise ProcessingError("FFmpeg did not produce an MP4")


def process_video(source: Path, output_dir: Path, mode: str, count: int = 1,
                  seconds: float = 30.0, music: Path | None = None,
                  selection: str = "motion", captions: str = "off",
                  hook: str = "", model_size: str = "tiny",
                  language: str | None = None) -> dict:
    if mode not in {"short", "long"}:
        raise ProcessingError("Pipeline mode must be short or long")
    metadata = probe(source)
    if mode == "short":
        if metadata["duration"] > 180:
            raise ProcessingError("Short-form pipeline only accepts videos up to 180 seconds")
        start_times = [0.0]
        effective_length = min(metadata["duration"], 60.0, seconds)
    else:
        if selection not in {"motion", "spread"}:
            raise ProcessingError("Selection must be motion or spread")
        if selection == "motion":
            try:
                ranked = highlight_candidates(source, metadata["duration"], seconds, count)
            except (RuntimeError, ValueError) as exc:
                raise ProcessingError("Highlight detection failed: " + str(exc)) from exc
            start_times = [candidate["start"] for candidate in ranked]
        else:
            start_times = positions(metadata["duration"], seconds, count)
        effective_length = seconds
    output_dir.mkdir(parents=True, exist_ok=True)
    if captions not in {"auto", "off"}:
        raise ProcessingError("Captions must be auto or off")
    files: list[str] = []
    edits: list[dict] = []
    for index, start in enumerate(start_times, 1):
        output = output_dir / f"{mode}_{index:02d}.mp4"
        if hook or captions == "auto":
            base = output_dir / f".{mode}_{index:02d}_raw.mp4"
            try:
                render(source, base, start, effective_length, metadata["has_audio"], music=music)
                edit = decorate_clip(base, output, mode, index, captions=captions,
                                     hook=hook, model_size=model_size, language=language)
                edits.append(edit)
            except EditingError as exc:
                raise ProcessingError("Caption/hook rendering failed: " + str(exc)) from exc
            finally:
                base.unlink(missing_ok=True)
        else:
            render(source, output, start, effective_length, metadata["has_audio"], music=music)
            edits.append({"file": str(output.resolve()), "captions": 0, "hook": ""})
        files.append(str(output.resolve()))
    manifest = {
        "selection": selection if mode == "long" else "short-edit",
        "candidate_activity": ranked if mode == "long" and selection == "motion" else [],
        "mode": mode, "source": str(source.resolve()),
        "caption_mode": captions, "overlays": edits,
        "duration_seconds": round(metadata["duration"], 2),
        "clips": [{"file": p, "start_seconds": start, "length_seconds": round(effective_length, 2)}
                  for p, start in zip(files, start_times)],
        "status": "rendered-local",
        "note": "Video exported locally; no Instagram publishing or cloud upload performed."
    }
    (output_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest
