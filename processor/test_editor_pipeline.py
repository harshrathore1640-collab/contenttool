"""Integration regression: both pathways render with generated subtitle/intro overlays."""
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from engine import process_video


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg missing")
class BothPipelineEditorTests(unittest.TestCase):
    def test_short_and_long_pipeline_with_local_transcript_overlay(self):
        with tempfile.TemporaryDirectory() as td:
            home = Path(td)
            source = home / "source.mp4"
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                            "-f", "lavfi", "-i", "testsrc2=size=180x320:rate=12",
                            "-t", "7.5", "-c:v", "mpeg4", str(source)], check=True)
            words = [{"start": .2, "end": .8, "text": "Hello"},
                     {"start": .9, "end": 1.3, "text": "gamers"}]
            for mode in ("short", "long"):
                with self.subTest(mode=mode), patch("editor.transcribe_words", return_value=words):
                    manifest = process_video(source, home / mode, mode, count=1,
                                             seconds=5, selection="spread",
                                             captions="auto", hook="auto")
                self.assertEqual(len(manifest["clips"]), 1)
                self.assertEqual(manifest["caption_mode"], "auto")
                overlay = manifest["overlays"][0]
                self.assertEqual(overlay["captions"], 1)
                self.assertTrue(overlay["hook"])
                self.assertGreater(Path(manifest["clips"][0]["file"]).stat().st_size, 5000)


if __name__ == "__main__":
    unittest.main()
