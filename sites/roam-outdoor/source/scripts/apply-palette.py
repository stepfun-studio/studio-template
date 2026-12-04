"""Apply the ROAM palette to immutable, already-debranded material masters.

Run with Pillow, numpy and OpenCV. Original alpha is preserved losslessly.
The first run archives the 12 pre-palette assets; later runs reuse those masters.
"""

import json
import shutil
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

from importlib.util import spec_from_file_location, module_from_spec

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public/assets'
MASTERS = ROOT / 'material-masters'
PALETTE = json.loads((ROOT / 'src/palette.json').read_text())
SPEC = spec_from_file_location('previous_revision', ROOT / 'scripts/recolor-assets.py')
PREVIOUS = module_from_spec(SPEC)
SPEC.loader.exec_module(PREVIOUS)

RECIPES = [
    ('shell-mint', 'shell-alpine', ['glacier', 'teal', 'chalk']),
    ('shell-lilac', 'shell-ridge', ['glacier', 'teal', 'chalk']),
    ('shell-peach', 'shell-wind', ['glacier', 'teal', 'chalk']),
    ('fleece-sage', 'fleece', ['limestone']),
    ('puffer-olive', 'puffer', ['ink']),
    ('cap-mint', 'cap', ['glacier']),
    ('cap-lilac', 'cap', ['teal']),
    ('cap-peach', 'cap', ['chalk']),
    ('pack-mint', 'pack', ['glacier', 'slate']),
    ('pack-lilac', 'pack', ['teal']),
    ('boot-plum', 'boot-trail', ['slate', 'chalk']),
    ('boot-moss', 'boot-ridge', ['ink', 'slate']),
]


def recolor(original, hex_color):
    rgb, alpha = original[:, :, :3], original[:, :, 3]
    lab = cv2.cvtColor(rgb.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
    source_l = lab[:, :, 0].copy()
    foreground = alpha > 240
    # Ignore dark pockets, linings and zippers when identifying fabric midtone.
    median = np.median(source_l[foreground])
    fabric = foreground & (source_l > median * .65)
    median = np.median(source_l[fabric])
    target_rgb = np.array([int(hex_color[i:i+2], 16) for i in (1, 3, 5)], np.float32) / 255
    target = cv2.cvtColor(target_rgb.reshape(1, 1, 3), cv2.COLOR_RGB2LAB)[0, 0]
    delta = source_l - median
    # Keep crease contrast; compress only the brightest shoulder on light fabrics.
    lightness = target[0] + delta
    positive = delta > 0
    headroom = 99 - target[0]
    lightness[positive] = target[0] + headroom * (1 - np.exp(-delta[positive] / headroom))
    # Dark trim remains dark even when the body becomes chalk white.
    trim = np.clip((source_l / median - .30) / .32, 0, 1)
    lightness = lightness * trim + source_l * (1 - trim)
    lab[:, :, 0] = np.clip(lightness, 1, 99)
    chroma = np.clip(lightness / 22, 0, 1) * np.clip((104-lightness) / 16, 0, 1)
    lab[:, :, 1] = target[1] * chroma
    lab[:, :, 2] = target[2] * chroma
    result = np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB) * 255, 0, 255).astype(np.uint8)
    neutral_shadow = (alpha < 240) & (np.ptp(rgb.astype(float), axis=2) < 18)
    result[neutral_shadow] = rgb[neutral_shadow]
    result[alpha == 0] = 0
    return np.dstack([result, alpha])


def main():
    MASTERS.mkdir(exist_ok=True)
    revision_path = MASTERS / 'REVISION.json'
    if not revision_path.exists():
        shutil.copy2(PUBLIC / 'REVISION.json', revision_path)
    previous_report = json.loads(revision_path.read_text())
    # Archive every input before touching any public image.
    for old, _, _ in RECIPES:
        master = MASTERS / f'{old}.webp'
        if not master.exists():
            shutil.copy2(PUBLIC / master.name, master)
        record = next(r for r in previous_report['images'] if r['file'] == master.name)
        assert PREVIOUS.digest(master) == record['sha256'], f'Modified master: {master.name}'

    report, thumbnails = [], []
    for old, family, tones in RECIPES:
        path = MASTERS / f'{old}.webp'
        original = np.array(Image.open(path).convert('RGBA'))
        for tone in tones:
            name = f'{family}-{tone}.webp'
            color = PALETTE[tone]
            image = Image.fromarray(recolor(original, color['hex']))
            output = PUBLIC / name
            image.save(output, 'WEBP', quality=97, method=6)
            check = np.array(Image.open(output).convert('RGBA'))
            assert np.array_equal(check[:, :, 3], original[:, :, 3]), name
            record = next(r for r in previous_report['images'] if r['file'] == path.name)
            report.append(dict(file=name, replaces=old+'.webp', color=color['hex'],
                               label=color['label'], sha256=PREVIOUS.digest(output),
                               source_sha256=PREVIOUS.digest(path), alpha_preserved=True,
                               prior_revision=record))
            thumbnails.append((name, image))
            print(f'{name}: alpha preserved, {output.stat().st_size:,} bytes')

    sheet = Image.new('RGB', (1500, ((len(thumbnails)+4)//5)*340), '#e9eff1')
    draw = ImageDraw.Draw(sheet)
    for i, (name, image) in enumerate(thumbnails):
        image.thumbnail((270, 285))
        x, y = i % 5 * 300, i // 5 * 340
        sheet.paste(image, (x+(300-image.width)//2, y+10+(285-image.height)//2), image)
        draw.text((x+14, y+310), name, fill='#17262b')
    sheet.save(ROOT.parent / 'verification/palette-contact.png')
    (PUBLIC / 'REVISION.json').write_text(json.dumps(dict(
        revision='2026-11-17-glacier-teal',
        baseline=previous_report['baseline'],
        rights=previous_report['rights'], images=report), indent=2, ensure_ascii=False)+'\n')
    # Remove only successfully archived, superseded colourways from runtime.
    for old, _, _ in RECIPES:
        (PUBLIC / f'{old}.webp').unlink(missing_ok=True)


if __name__ == '__main__':
    main()
