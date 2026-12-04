"""Publish a 1600×900 browser capture as the gallery's optimized RGB PNG.

Usage: python3 -B preview/export-cover.py /path/to/browser-capture.png
Requires Pillow. Capture preview/cover.html at 1600×900, DPR 1, after
html[data-cover-ready=true] appears. This does not synthesize or resize artwork.
"""
import argparse
import hashlib
from pathlib import Path

from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("capture", type=Path)
args = parser.parse_args()
output = Path(__file__).with_name("cover.png")
with Image.open(args.capture) as capture:
    capture.load()
    if capture.size != (1600, 900):
        raise ValueError(f"Expected 1600×900, got {capture.size}")
    rgb = capture.convert("RGB")
    # Publish the captured RGB values without inherited screenshot metadata;
    # stale ICC/chromaticity metadata must not change browser-decoded pixels.
    image = Image.frombytes("RGB", rgb.size, rgb.tobytes())
    image.save(output, format="PNG", optimize=True)
    rgb_hash = hashlib.sha256(image.tobytes()).hexdigest()
with Image.open(output) as check:
    check.load()
    if check.size != (1600, 900) or check.mode != "RGB":
        raise ValueError("Published cover did not decode as expected")
data = output.read_bytes()
if len(data) > 1024 * 1024:
    raise ValueError("Cover exceeds the recommended 1 MiB limit")
print(f"Published {output}: {len(data)} bytes, 1600×900 RGB PNG")
print(f"PNG SHA-256: {hashlib.sha256(data).hexdigest()}")
print(f"RGB SHA-256: {rgb_hash}")
