import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from highlights import rank_highlights, motion_series, highlight_candidates, SAMPLE_FPS


class HighlightsTests(unittest.TestCase):
    def test_prefers_active_portion(self):
        # Thirty seconds: second half has far more frame-to-frame movement.
        series = [0.0] * (15 * SAMPLE_FPS) + [25.0] * (15 * SAMPLE_FPS)
        result = rank_highlights(series, duration=30, length=6, count=2)
        self.assertEqual(len(result), 2)
        self.assertTrue(any(x["start"] >= 15 for x in result))
        self.assertTrue(all(x["method"] == "motion" for x in result))
        self.assertEqual(len(set(x["start"] for x in result)), 2)

    def test_nonoverlap_when_possible(self):
        series = [float(i % 8) for i in range(120)]
        clips = rank_highlights(series, duration=60, length=10, count=4)
        for left, right in zip(clips, clips[1:]):
            self.assertGreaterEqual(right["start"] - left["start"], 10)

    def test_deterministic_and_bounded(self):
        scores = [5.0] * 30
        a = rank_highlights(scores, duration=15, length=5, count=2)
        b = rank_highlights(scores, duration=15, length=5, count=2)
        self.assertEqual(a, b)
        with self.assertRaises(ValueError):
            rank_highlights(scores, duration=10, length=60, count=1)

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg missing")
    def test_real_video_highlight_sampling(self):
        with tempfile.TemporaryDirectory() as temp:
            video = Path(temp) / "dynamic.mp4"
            # Two moving patterned segments separated by a still source.
            subprocess.run([
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "testsrc2=size=160x90:rate=12",
                "-t", "12", "-c:v", "mpeg4", str(video)
            ], check=True)
            scores = motion_series(video, 12)
            self.assertGreater(len(scores), 10)
            self.assertGreater(max(scores), 0)
            clips = highlight_candidates(video, 12, 5, 2)
            self.assertEqual(len(clips), 2)
            self.assertTrue(all(0 <= c["start"] <= 7 for c in clips))


if __name__ == "__main__":
    unittest.main()
