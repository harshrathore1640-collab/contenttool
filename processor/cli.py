"""CLI: python processor/cli.py --mode short|long --file foo.mp4 --out exports/"""
from __future__ import annotations

import argparse
import json
import sys
import tempfile
from pathlib import Path

from engine import ProcessingError, process_video, retrieve


def main() -> int:
    parser = argparse.ArgumentParser(description="GTA content: short remix or long video to clips")
    parser.add_argument("--mode", choices=("short", "long"), required=True)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--file", type=Path, help="Local MP4/video file")
    source.add_argument("--url", help="Public video page supported by yt-dlp")
    parser.add_argument("--allow-remote", action="store_true", help="Explicitly enable page downloading")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--clips", type=int, default=3)
    parser.add_argument("--seconds", type=float, default=30.0)
    parser.add_argument("--selection", choices=("motion", "spread"), default="motion",
                        help="Long-video highlights: motion ranking or simple spaced sampling")
    parser.add_argument("--captions", choices=("auto", "off"), default="auto",
                        help="Transcribe speech locally with faster-whisper (requires optional install)")
    parser.add_argument("--hook", default="auto", help="Opening overlay text, auto, or empty string")
    parser.add_argument("--whisper-model", default="tiny", choices=("tiny", "base", "small"),
                        help="Local model size; downloaded once if not cached")
    parser.add_argument("--language", default=None, help="Optional speech language code (e.g. en, hi)")
    parser.add_argument("--music", type=Path, default=None, help="Optional licensed music file")
    args = parser.parse_args()
    try:
        with tempfile.TemporaryDirectory(prefix="gta-source-") as temp:
            if args.url and not args.allow_remote:
                raise ProcessingError("Add --allow-remote to enable video page retrieval")
            video = retrieve(args.url, Path(temp)) if args.url else args.file
            result = process_video(video, args.out, args.mode, args.clips, args.seconds, args.music, args.selection,
                                   args.captions, args.hook, args.whisper_model, args.language)
            print(json.dumps(result, indent=2))
        return 0
    except ProcessingError as exc:
        print(json.dumps({"ok": False, "error": str(exc)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
