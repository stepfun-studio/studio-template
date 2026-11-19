"""Publish a real 1600×900 browser screenshot through the strict RGB encoder."""
import argparse
import hashlib
from pathlib import Path
from PIL import Image
from cover_png import COVER, WIDTH, HEIGHT, encode_png

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("screenshot", type=Path)
args = parser.parse_args()
with Image.open(args.screenshot) as image:
    image.load()
    if image.size != (WIDTH, HEIGHT):
        raise ValueError(f"Expected {(WIDTH, HEIGHT)}, got {image.size}")
    rgb = image.convert("RGB").tobytes()
data = encode_png(rgb, WIDTH, HEIGHT, 3)
COVER.write_bytes(data)
print(f"{COVER}: {len(data)} bytes")
print(f"PNG SHA256: {hashlib.sha256(data).hexdigest()}")
print(f"RGB SHA256: {hashlib.sha256(rgb).hexdigest()}")
