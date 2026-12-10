import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from engine import ProcessingError, positions, process_video, retrieve


class ProcessingTests(unittest.TestCase):
    def test_short_positions(self):
        self.assertEqual(positions(65, 30, 2), [0, 35])
        with self.assertRaises(ProcessingError):
            positions(10, 30, 1)
        with self.assertRaises(ProcessingError):
            positions(200, 90, 1)

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg not installed")
    def test_both_pipelines_export_playable_vertical_mp4(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            source = root / "sample.mp4"
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                            "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=15",
                            "-t", "8", "-c:v", "mpeg4", str(source)], check=True)
            first = process_video(source, root / "short", "short", seconds=6)
            second = process_video(source, root / "long", "long", count=2, seconds=5)
            self.assertEqual(len(first["clips"]), 1)
            self.assertEqual(len(second["clips"]), 2)
            for manifest in [first, second]:
                for clip in manifest["clips"]:
                    f = Path(clip["file"])
                    self.assertGreater(f.stat().st_size, 5000)
                    stream = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
                                                      "-show_entries", "stream=width,height,codec_name",
                                                      "-of", "json", str(f)], text=True)
                    parsed = json.loads(stream)["streams"][0]
                    self.assertEqual((parsed["width"], parsed["height"]), (1080, 1920))
                    self.assertEqual(parsed["codec_name"], "h264")


if __name__ == "__main__":
    unittest.main()
