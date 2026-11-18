"""Rebuild revised merchandise bitmaps from the PR #26 baseline cutouts.

Requires Pillow, numpy and opencv-python-headless. The input is an external
directory containing the original 12 WebP cutouts; originals are not copied into
the revised public directory. Coordinates are in original image pixels.
This image processing does not grant rights to the underlying photographs.
"""

import argparse
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw


# Each clone specifies (target rectangle, source rectangle) in the same image.
# Each heal rectangle is a small mark surrounded by usable neighboring material.
RECIPES = [
    dict(old='shell-blue', new='shell-mint', color='#68b399',
         heal=[(350, 289, 430, 310)]),
    dict(old='shell-pink', new='shell-lilac', color='#a681c2',
         heal=[(359, 301, 440, 322)]),
    dict(old='shell-white', new='shell-peach', color='#d6aa8b',
         heal=[(389, 216, 481, 241)]),
    dict(old='fleece', new='fleece-sage', color='#809a85',
         clone=[((368, 170, 436, 190), (368, 206, 436, 226))],
         heal=[(276, 57, 329, 72)]),
    dict(old='puffer', new='puffer-olive', color='#828955',
         heal=[(312, 212, 375, 232)], exterior_gray_floor=105),
    dict(old='cap-blue', new='cap-mint', color='#68b399',
         patch=[((217, 216, 331, 386), (340, 214, 430, 382))]),
    dict(old='cap-pink', new='cap-lilac', color='#a681c2',
         patch=[((217, 216, 331, 386), (340, 214, 430, 382))]),
    dict(old='cap-white', new='cap-peach', color='#d6aa8b',
         patch=[((220, 192, 335, 363), (348, 202, 438, 373))]),
    dict(old='pack-blue', new='pack-mint', color='#68b399',
         clone=[((75, 238, 183, 397), (188, 250, 296, 409))],
         heal_polygons=[[(304, 685), (379, 624), (397, 648), (315, 718)]]),
    dict(old='pack-pink', new='pack-lilac', color='#a681c2',
         clone=[((75, 215, 163, 351), (171, 223, 259, 359))],
         heal_polygons=[[(275, 590), (330, 531), (349, 548), (288, 614)]]),
    dict(old='boot-blue', new='boot-plum', color='#816283',
         patch=[((78, 145, 156, 220), (100, 233, 178, 308))], exterior_gray_floor=140),
    dict(old='boot-brown', new='boot-moss', color='#73895a',
         patch=[((43, 132, 98, 182), (97, 190, 152, 240))], exterior_gray_floor=120,
         heal_polygons=[[(224, 48), (246, 31), (270, 37), (287, 81), (243, 96)],
                        [(202, 301), (213, 296), (244, 325), (231, 341)]]),
]


def remove_marks(rgb, recipe):
    result = rgb.copy()
    for target, donor in recipe.get('patch', []):
        x1, y1, x2, y2 = target
        sx1, sy1, sx2, sy2 = donor
        patch = cv2.resize(result[sy1:sy2, sx1:sx2], (x2-x1, y2-y1)).astype(float)
        # Match surrounding fabric, excluding the label's dark fill. Unlike
        # Poisson cloning this removes the low-frequency rectangular silhouette.
        ring = np.concatenate([result[y1-3:y1, x1:x2].reshape(-1, 3),
                               result[y2:y2+3, x1:x2].reshape(-1, 3),
                               result[y1:y2, x1-3:x1].reshape(-1, 3),
                               result[y1:y2, x2:x2+3].reshape(-1, 3)])
        patch += np.median(ring, axis=0) - np.median(patch.reshape(-1, 3), axis=0)
        mask = np.zeros((y2-y1, x2-x1), dtype=np.float32)
        mask[4:-4, 4:-4] = 1
        mask = cv2.GaussianBlur(mask, (9, 9), 2)[:, :, None]
        region = result[y1:y2, x1:x2].astype(float)
        result[y1:y2, x1:x2] = np.clip(patch*mask + region*(1-mask), 0, 255).astype(np.uint8)
    for target, donor in recipe.get('clone', []):
        x1, y1, x2, y2 = target
        sx1, sy1, sx2, sy2 = donor
        patch = cv2.resize(result[sy1:sy2, sx1:sx2], (x2-x1, y2-y1))
        mask = np.full(patch.shape[:2], 255, dtype=np.uint8)
        result = cv2.seamlessClone(patch, result, mask,
                                   ((x1+x2)//2, (y1+y2)//2), cv2.NORMAL_CLONE)
    mask = np.zeros(rgb.shape[:2], dtype=np.uint8)
    for x1, y1, x2, y2 in recipe.get('heal', []):
        mask[y1:y2, x1:x2] = 255
    for polygon in recipe.get('heal_polygons', []):
        cv2.fillPoly(mask, [np.array(polygon, dtype=np.int32)], 255)
    if mask.any():
        result = cv2.inpaint(result, mask, 5, cv2.INPAINT_TELEA)
    return result


def recolor(rgb, alpha, color):
    # Replace chroma, preserve local lightness contrast and material texture.
    # LAB avoids hue-rotation leaving gray/white garments in their old colors.
    lab = cv2.cvtColor(rgb.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
    target_rgb = np.array([int(color[i:i+2], 16) for i in (1, 3, 5)], np.float32) / 255
    target = cv2.cvtColor(target_rgb.reshape(1, 1, 3), cv2.COLOR_RGB2LAB)[0, 0]
    body = (alpha > 240) & (lab[:, :, 0] > 15)
    median = np.median(lab[:, :, 0][body])
    # A soft highlight shoulder prevents dark nylon turning into clipped chrome.
    exposure = -np.log(1 - target[0] / 100)
    lightness = 100 * (1 - np.exp(-lab[:, :, 0] / median * exposure))
    lab[:, :, 0] = lightness
    chroma_strength = np.clip(lightness / 24, 0, 1) * np.clip((105-lightness)/20, 0, 1)
    lab[:, :, 1] = target[1] * chroma_strength
    lab[:, :, 2] = target[2] * chroma_strength
    result = np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB) * 255, 0, 255).astype(np.uint8)
    # Retained semitransparent studio shadows must not acquire a fabric tint.
    neutral_shadow = (alpha < 240) & (np.ptp(rgb.astype(float), axis=2) < 18)
    result[neutral_shadow] = rgb[neutral_shadow]
    return result


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def clean_exterior(original, recipe):
    alpha = original[:, :, 3].copy()
    if 'exterior_gray_floor' not in recipe:
        return alpha
    rgb = original[:, :, :3].astype(float)
    background = ((np.ptp(rgb, axis=2) < 20) &
                  (rgb.min(axis=2) > recipe['exterior_gray_floor'])) | (alpha == 0)
    # Remove only neutral studio-background remnants connected to transparency;
    # isolated garment highlights and stitching are not background components.
    _, labels = cv2.connectedComponents(background.astype(np.uint8), connectivity=8)
    exterior_labels = np.unique(labels[alpha == 0])
    exterior_labels = exterior_labels[exterior_labels != 0]
    alpha[np.isin(labels, exterior_labels)] = 0
    return alpha


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('originals', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'public/assets')
    parser.add_argument('--contact', type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    for recipe in RECIPES:
        if not (args.originals / f"{recipe['old']}.webp").is_file():
            raise FileNotFoundError(recipe['old'])
    sheet = Image.new('RGB', (1200, 1080), '#e9eeec')
    draw = ImageDraw.Draw(sheet)
    report = []
    for index, recipe in enumerate(RECIPES):
        original_path = args.originals / f"{recipe['old']}.webp"
        original = np.array(Image.open(original_path).convert('RGBA'))
        rgb = remove_marks(original[:, :, :3], recipe)
        rgb = recolor(rgb, original[:, :, 3], recipe['color'])
        alpha = clean_exterior(original, recipe)
        rgba = np.dstack([rgb, alpha])
        # Discard hidden source RGB; it is not needed for transparent cutouts.
        rgba[rgba[:, :, 3] == 0, :3] = 0
        image = Image.fromarray(rgba)
        output = args.output / f"{recipe['new']}.webp"
        image.save(output, 'WEBP', quality=95, method=6)
        check = np.array(Image.open(output).convert('RGBA'))
        assert np.array_equal(check[:, :, 3], alpha), 'Encoded alpha changed'
        assert np.count_nonzero(alpha) > np.count_nonzero(original[:, :, 3]) * .9, 'Excessive silhouette loss'
        foreground = alpha > 240
        delta = np.abs(check[:, :, :3].astype(float) - original[:, :, :3])
        assert delta[foreground].mean() > 15, 'Recolor is not sufficiently distinct'
        report.append(dict(file=output.name, replaces=original_path.name,
                           source_sha256=digest(original_path), sha256=digest(output),
                           color=recipe['color'], mean_rgb_change=round(float(delta[foreground].mean()), 2),
                           alpha_preserved=bool(np.array_equal(alpha, original[:, :, 3])),
                           exterior_pixels_cleaned=int(np.count_nonzero(alpha != original[:, :, 3])),
                           **{k: v for k, v in recipe.items() if k in ('heal', 'clone', 'patch', 'heal_polygons')}))
        thumb = image.copy()
        thumb.thumbnail((260, 302))
        x, y = (index % 4) * 300, (index // 4) * 360
        sheet.paste(thumb, (x+(300-thumb.width)//2, y+12+(302-thumb.height)//2), thumb)
        draw.text((x+16, y+326), output.name, fill='#243c34')
        print(f'{original_path.name} -> {output.name} ({output.stat().st_size:,} bytes)')
    sheet.save(args.contact)
    (args.output / 'REVISION.json').write_text(json.dumps(dict(
        baseline='c685cb97d72fb1c792e7933313a5afc4c4a8d408',
        rights='Modified third-party photographs; no commercial-use or open-redistribution license established.',
        images=report), indent=2) + '\n')
    # Remove only the known replaced merchandise files, never fonts or notices.
    for recipe in RECIPES:
        (args.output / f"{recipe['old']}.webp").unlink(missing_ok=True)


if __name__ == '__main__':
    main()
