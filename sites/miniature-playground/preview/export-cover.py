"""Normalize a real 1600x900 browser screenshot; requires Pillow."""
import argparse
from pathlib import Path
from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('screenshot', type=Path)
args = parser.parse_args()
with Image.open(args.screenshot) as image:
    image.load()
    if image.size != (1600, 900):
        raise SystemExit('Capture the page at 1600x900, DPR 1; do not stretch it.')
    rgb = image.convert('RGB')
    clean = Image.frombytes('RGB', rgb.size, rgb.tobytes())
    output = Path(__file__).with_name('cover.png')
    clean.save(output, optimize=True)
    print(f'{output.name}: {output.stat().st_size} bytes, {clean.size}, RGB')
