"""Local subtitle and opening-hook editor for both GTA video pipelines.

Auto-transcription is optional and requires faster-whisper CPU models. This module
never invents a transcript: failed transcription raises an explicit error.
ASS subtitles are rendered by FFmpeg/libass; no paid APIs are required.
"""
from __future__ import annotations

import json
import re
import subprocess
import tempfile
from pathlib import Path


class EditingError(RuntimeError):
    pass


def _time(seconds: float) -> str:
    centis = max(0, round(seconds * 100))
    hours, left = divmod(centis, 360000)
    minutes, left = divmod(left, 6000)
    whole, fraction = divmod(left, 100)
    return f"{hours}:{minutes:02}:{whole:02}.{fraction:02}"


def sanitize_ass(value: str) -> str:
    """Escape subtitle control syntax, limit text and remove control characters."""
    safe = "".join(ch if ch >= " " else " " for ch in value[:200])
    return safe.replace("\\", "＼").replace("{", "｛").replace("}", "｝").strip()


def group_words(words: list[dict], max_words: int = 4, max_seconds: float = 2.2) -> list[dict]:
    """Group genuine word timestamps for readable short animated captions."""
    output: list[dict] = []
    current: list[dict] = []
    for word in words:
        if not str(word.get("text", "")).strip():
            continue
        start = float(word["start"])
        end = float(word["end"])
        if start < 0 or end <= start:
            continue
        if current and (len(current) >= max_words or end - float(current[0]["start"]) > max_seconds):
            output.append({"start": current[0]["start"], "end": current[-1]["end"],
                           "text": " ".join(str(w["text"]).strip() for w in current)})
            current = []
        current.append({"start": start, "end": end, "text": str(word["text"]).strip()})
    if current:
        output.append({"start": current[0]["start"], "end": current[-1]["end"],
                       "text": " ".join(str(w["text"]).strip() for w in current)})
    return output


def transcribe_words(video: Path, model_size: str = "tiny", language: str | None = None) -> list[dict]:
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise EditingError("Install processor/requirements-captions.txt to enable automatic subtitles") from exc
    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    segments, _ = model.transcribe(str(video), language=language, word_timestamps=True, vad_filter=True)
    words: list[dict] = []
    for segment in segments:
        for word in segment.words or []:
            if word.start is not None and word.end is not None:
                words.append({"start": float(word.start), "end": float(word.end), "text": word.word})
    return words


def make_ass(events: list[dict], hook: str = "", length: float = 30.0) -> str:
    header = """[Script Info]
Title: ContentTool automated overlays
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Captions,DejaVu Sans,74,&H0000FFFF,&H0000FFFF,&H00000000,&HAA000000,1,0,0,0,100,100,0,0,1,5,2,2,65,65,270,1
Style: Hook,DejaVu Sans,72,&H00FFFFFF,&H00FFFFFF,&H00382222,&HAA000000,1,0,0,0,100,100,0,0,1,5,2,8,80,80,190,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    if hook.strip():
        lines.append(f"Dialogue: 1,{_time(0)},{_time(min(2.8,length))},Hook,,0,0,0,,{{\\fad(170,180)}}{sanitize_ass(hook)}")
    for event in events:
        begin = max(0.0, float(event["start"]))
        end = min(length, float(event["end"]))
        if end <= begin:
            continue
        text = sanitize_ass(str(event["text"]))
        if text:
            lines.append(f"Dialogue: 0,{_time(begin)},{_time(end)},Captions,,0,0,0,,{{\\fad(90,90)}}{text}")
    return "\n".join(lines) + "\n"


def _filter_path(path: Path) -> str:
    # ASS filter syntax is parsed multiple times by FFmpeg. Reject unsupported
    # characters rather than expanding a user-controlled filter expression.
    resolved = path.resolve().as_posix()
    if any(ch in resolved for ch in ("'", '"', ",", ";", "[", "]", "\\", "\n")):
        raise EditingError("Overlay output directory contains unsafe FFmpeg filter characters")
    return resolved.replace(":", "\\:")


def overlay_video(video: Path, output: Path, ass_content: str) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="gta-editor-", dir=str(output.parent)) as temp_dir:
        ass = Path(temp_dir) / "captions.ass"
        ass.write_text(ass_content, encoding="utf-8")
        command = ["ffmpeg", "-hide_banner", "-nostdin", "-loglevel", "error", "-y",
                   "-i", str(video), "-vf", "ass=" + _filter_path(ass),
                   "-map", "0:v:0", "-map", "0:a?",
                   "-c:v", "libx264", "-preset", "veryfast", "-crf", "24",
                   "-c:a", "copy", "-pix_fmt", "yuv420p",
                   "-movflags", "+faststart", str(output)]
        try:
            result = subprocess.run(command, text=True, capture_output=True, timeout=1200)
        except (FileNotFoundError, subprocess.TimeoutExpired) as exc:
            raise EditingError("FFmpeg overlay rendering unavailable or timed out") from exc
        if result.returncode != 0:
            raise EditingError("FFmpeg/libass subtitle rendering failed: " + result.stderr[-800:])
        if not output.is_file() or output.stat().st_size == 0:
            raise EditingError("Subtitle pass did not produce an MP4")


def automatic_hook(mode: str, clip_index: int) -> str:
    # Original generic editorial hooks; no claims about real GTA news or gameplay events.
    return "GTA GAMING HIGHLIGHT" if mode == "short" else f"GAMEPLAY MOMENT #{clip_index}"


def decorate_clip(video: Path, output: Path, mode: str, clip_index: int,
                  captions: str = "off", hook: str = "auto",
                  model_size: str = "tiny", language: str | None = None) -> dict:
    if captions not in {"off", "auto"}:
        raise EditingError("Captions must be off or auto")
    if captions == "auto":
        words = transcribe_words(video, model_size, language)
        chunks = group_words(words)
    else:
        chunks = []
    actual_hook = automatic_hook(mode, clip_index) if hook == "auto" else hook
    if len(actual_hook) > 100:
        raise EditingError("Hook is too long (maximum 100 characters)")
    if not chunks and not actual_hook:
        return {"file": str(video.resolve()), "captions": 0, "hook": ""}
    # Use the original clip's actual duration rather than assuming 30 seconds.
    probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                            "-of", "default=noprint_wrappers=1:nokey=1", str(video)],
                           capture_output=True, text=True)
    if probe.returncode:
        raise EditingError("Cannot determine output clip duration")
    length = float(probe.stdout.strip())
    overlay_video(video, output, make_ass(chunks, actual_hook, length))
    return {"file": str(output.resolve()), "captions": len(chunks),
            "hook": actual_hook, "transcription": "local-faster-whisper" if captions == "auto" else "disabled"}
