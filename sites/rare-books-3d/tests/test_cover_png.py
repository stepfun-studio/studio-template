"""Run with Python + Pillow: python3 -B -m unittest discover -s tests -v."""
from io import BytesIO
from pathlib import Path
import struct
import subprocess
import sys
import unittest
import zlib

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from cover_png import COVER, WIDTH, HEIGHT, SIGNATURE, chunk, encode_png, validate_png


def replace_chunk(data, target, transform):
    result, pos = SIGNATURE, 8
    while pos < len(data):
        length = struct.unpack_from(">I", data, pos)[0]
        kind = data[pos + 4:pos + 8]
        payload = data[pos + 8:pos + 8 + length]
        result += chunk(kind, transform(payload) if kind == target else payload)
        pos += length + 12
    return result


class CoverPngTests(unittest.TestCase):
    def test_preview_video_faststart(self):
        data = COVER.with_name("video.mp4").read_bytes()
        atoms, offset = [], 0
        while offset < len(data):
            size, kind = struct.unpack_from(">I4s", data, offset)
            header = 8
            if size == 1:
                size = struct.unpack_from(">Q", data, offset + 8)[0]
                header = 16
            elif size == 0:
                size = len(data) - offset
            self.assertGreaterEqual(size, header)
            self.assertLessEqual(offset + size, len(data))
            atoms.append(kind)
            offset += size
        self.assertLess(atoms.index(b"moov"), atoms.index(b"mdat"))

    def test_rgb_and_rgba_roundtrip(self):
        for channels, mode, color_type in ((3, "RGB", 2), (4, "RGBA", 6)):
            with self.subTest(mode=mode):
                pixels = bytes(range(2 * 3 * channels))
                png = encode_png(pixels, 2, 3, channels)
                info = validate_png(png, (2, 3))
                self.assertEqual(info["color_type"], color_type)
                self.assertEqual(info["inflated_bytes"], (1 + 2 * channels) * 3)
                with Image.open(BytesIO(png)) as image:
                    image.load()  # Full decode, not merely reading IHDR.
                    self.assertEqual(image.mode, mode)
                    self.assertEqual(image.tobytes(), pixels)

    def test_reject_inconsistent_input(self):
        for channels, pixels in ((4, bytes(18)), (3, bytes(24)),
                                 (3, bytes(17)), (3, bytes(19)), (2, bytes(12))):
            with self.subTest(channels=channels, length=len(pixels)):
                with self.assertRaises(ValueError):
                    encode_png(pixels, 2, 3, channels)
        with self.assertRaises(ValueError):
            encode_png(b"", 0, 3, 3)

    def test_original_bug_with_correct_crc_is_rejected(self):
        png = encode_png(bytes(18), 2, 3, 3)
        malformed = replace_chunk(png, b"IHDR", lambda p: p[:9] + b"\x06" + p[10:])
        with self.assertRaisesRegex(ValueError, "expected 27"):
            validate_png(malformed)
        with Image.open(BytesIO(malformed)) as image:
            with self.assertRaises(OSError):
                image.load()

    def test_corrupt_crc_truncation_and_trailing_bytes(self):
        png = encode_png(bytes(18), 2, 3, 3)
        bad_crc = bytearray(png)
        bad_crc[29] ^= 1
        for broken in (bytes(bad_crc), png[:-1], png + b"extra", png[:33]):
            with self.subTest(length=len(broken)):
                with self.assertRaises(ValueError):
                    validate_png(broken)

    def test_invalid_stream_and_filter_with_correct_crc(self):
        png = encode_png(bytes(18), 2, 3, 3)
        rows = b"\0" * 21
        for compressed in (zlib.compress(rows[:-1]), zlib.compress(rows + b"\0"),
                           zlib.compress(rows) + b"extra", zlib.compress(rows)[:-1],
                           zlib.compress(b"\x05" + rows[1:])):
            with self.subTest(compressed=compressed):
                with self.assertRaises(ValueError):
                    validate_png(replace_chunk(png, b"IDAT", lambda _: compressed))

    def test_cli_rejects_mismatch_before_writing(self):
        before = COVER.read_bytes()
        result = subprocess.run([sys.executable, "-B", str(COVER.parents[1] / "tools/cover_png.py"),
                                 "--pixels", str(COVER), "--channels", "4"],
                                capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(b"pixel length", result.stderr)
        self.assertEqual(COVER.read_bytes(), before)

    def test_checked_in_cover_decodes(self):
        data = COVER.read_bytes()
        self.assertEqual(validate_png(data, (WIDTH, HEIGHT))["inflated_bytes"], (WIDTH * 3 + 1) * HEIGHT)
        with Image.open(BytesIO(data)) as image:
            image.verify()
        with Image.open(BytesIO(data)) as image:
            image.load()
            self.assertEqual(image.mode, "RGB")
            self.assertEqual(len(image.tobytes()), WIDTH * HEIGHT * 3)


if __name__ == "__main__":
    unittest.main()
