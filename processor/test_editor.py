import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from editor import sanitize_ass, group_words, make_ass, automatic_hook, decorate_clip, EditingError


class EditingTests(unittest.TestCase):
    def test_escapes_user_controlled_subtitle_markup(self):
        text = sanitize_ass(r"head {\pos(200,200)} \N world")
        self.assertNotIn(r"\pos", text)
        self.assertNotIn(r"\N", text)
        self.assertNotIn("{", text)
        self.assertEqual(sanitize_ass(""), "")

    def test_word_grouping_and_animation(self):
        words = [{"start": i * .3, "end": i * .3 + .2, "text": f"w{i}"} for i in range(9)]
        grouped = group_words(words)
        self.assertEqual(len(grouped), 3)
        text = make_ass(grouped, "WOW", 4)
        self.assertIn(r"\fad(90,90)", text)
        self.assertIn("WOW", text)
        self.assertIn("w0 w1 w2 w3", text)

    def test_empty_transcript_is_not_faked(self):
        with patch("editor.transcribe_words", return_value=[]):
            self.assertEqual(group_words([]), [])
        self.assertEqual(automatic_hook("long", 2), "GAMEPLAY MOMENT #2")

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg unavailable")
    def test_real_video_hook_overlay_and_mock_transcript(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            src = root / "clip.mp4"
            subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                            "-f", "lavfi", "-i", "testsrc2=size=270x480:rate=12",
                            "-t", "1.6", "-c:v", "mpeg4", str(src)], check=True)
            dest = root / "decorated.mp4"
            with patch("editor.transcribe_words", return_value=[
                    {"start": .1, "end": .7, "text": "Welcome"},
                    {"start": .7, "end": 1.4, "text": "back"}]):
                result = decorate_clip(src, dest, "short", 1, captions="auto", hook="auto")
            self.assertEqual(result["captions"], 1)
            self.assertEqual(result["hook"], "GTA GAMING HIGHLIGHT")
            self.assertGreater(dest.stat().st_size, 5000)

    def test_unavailable_model_fails_explicitly(self):
        with patch("editor.transcribe_words", side_effect=EditingError("Model missing")):
            with self.assertRaisesRegex(EditingError, "Model missing"):
                decorate_clip(Path("no-video.mp4"), Path("out.mp4"), "long", 1, captions="auto")


if __name__ == "__main__":
    unittest.main()
