# -*- coding: utf-8 -*-
"""
合成场景图 + 命中遮罩。
输入：tools/cut/*.png（克利夫兰艺术博物馆 CC0 藏品抠图）
输出：assets/<scene>.jpg、assets/scenes.js（含遮罩 RLE 与物件包围盒）
"""
import json, math, os, random
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CUT = os.path.join(HERE, 'cut')
W, H = 2400, 1500
MS = 4  # 遮罩缩放
META = json.load(open(os.path.join(HERE, 'meta.json')))


# ---------------- 纹理 ----------------
def noise(h, w, scale, seed):
    rng = np.random.default_rng(seed)
    small = rng.random((max(2, h // scale), max(2, w // scale))).astype(np.float32)
    im = Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    return np.asarray(im, np.float32) / 255.0


def fbm(h, w, seed, scales=(160, 64, 24, 8), amps=(0.5, 0.25, 0.15, 0.1)):
    out = np.zeros((h, w), np.float32)
    for i, (s, a) in enumerate(zip(scales, amps)):
        out += noise(h, w, s, seed + i) * a
    return out


def wood(h, w, seed, base=(92, 56, 32), vertical=False):
    rng = np.random.default_rng(seed)
    # 沿纹理方向拉伸的噪声 → 木纹
    if vertical:
        small = rng.random((max(2, h // 120), max(2, w // 3))).astype(np.float32)
    else:
        small = rng.random((max(2, h // 3), max(2, w // 120))).astype(np.float32)
    streak = np.asarray(Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    n = fbm(h, w, seed, (300, 120), (0.6, 0.4))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    coord = xx if vertical else yy
    grain = (np.sin(coord * 0.35 + n * 9.0) * 0.5 + 0.5) ** 4
    fine = noise(h, w, 1, seed + 9)
    v = 0.82 + 0.18 * n - 0.12 * grain - 0.18 * streak + 0.04 * fine
    rgb = np.stack([v * base[0], v * base[1], v * base[2]], -1)
    return rgb


def velvet(h, w, seed, base):
    n = fbm(h, w, seed, (300, 120, 40, 3), (0.4, 0.3, 0.15, 0.15))
    v = 0.72 + 0.45 * n
    return np.stack([v * base[0], v * base[1], v * base[2]], -1)


def to_img(arr):
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


# ---------------- 物件 ----------------
_cache = {}


def load(oid):
    if oid not in _cache:
        _cache[oid] = Image.open(os.path.join(CUT, f'{oid}.png')).convert('RGBA')
    return _cache[oid]


def prep(oid, height=None, width=None, rot=0, flip=False, tint=(1.0, 0.97, 0.9), bright=1.0):
    im = load(oid)
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if height:
        s = height / im.height
    else:
        s = width / im.width
    im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
    if rot:
        im = im.rotate(rot, Image.BICUBIC, expand=True)
    # 统一色调：暖光 + 亮度
    r, g, b, a = im.split()
    r = r.point(lambda v: min(255, v * tint[0] * bright))
    g = g.point(lambda v: min(255, v * tint[1] * bright))
    b = b.point(lambda v: min(255, v * tint[2] * bright))
    im = Image.merge('RGBA', (r, g, b, a))
    # 轻微收边，去掉抠图白边
    a = im.getchannel('A').filter(ImageFilter.MinFilter(3))
    im.putalpha(a)
    return im


class Scene:
    def __init__(self, bg):
        self.img = bg.convert('RGBA')
        self.label = np.zeros((H, W), np.uint8)
        self.objs = []  # (oid, bbox)

    def shadow(self, im, x, y, dx, dy, blur, op):
        a = im.getchannel('A')
        pad = blur * 3
        sh = Image.new('L', (im.width + pad * 2, im.height + pad * 2), 0)
        sh.paste(a, (pad, pad))
        sh = sh.filter(ImageFilter.GaussianBlur(blur))
        sh = sh.point(lambda v: int(v * op))
        black = Image.new('RGBA', sh.size, (12, 6, 2, 255))
        black.putalpha(sh)
        self.img.alpha_composite(black, (int(x + dx - pad), int(y + dy - pad))) if x + dx - pad >= 0 and y + dy - pad >= 0 else self._safe(black, x + dx - pad, y + dy - pad)

    def _safe(self, im, x, y):
        x, y = int(x), int(y)
        cx, cy = max(0, -x), max(0, -y)
        im = im.crop((cx, cy, im.width, im.height))
        self.img.alpha_composite(im, (x + cx, y + cy))

    def contact(self, cx, by, w, op=0.6):
        pad = 40
        el = Image.new('L', (int(w) + pad * 2, 60 + pad), 0)
        d = ImageDraw.Draw(el)
        d.ellipse((pad, pad // 2 + 12, pad + w, pad // 2 + 36), fill=int(255 * op))
        el = el.filter(ImageFilter.GaussianBlur(9))
        black = Image.new('RGBA', el.size, (8, 4, 0, 255))
        black.putalpha(el)
        self._safe(black, cx - w / 2 - pad, by - pad // 2 - 24)

    def place(self, oid, cx, by, im, cast=(16, -8, 16, 0.38), contact=True, label=True):
        """cx: 水平中心, by: 底边 y"""
        x = int(cx - im.width / 2)
        y = int(by - im.height)
        if cast:
            self.shadow(im, x, y, *cast)
        if contact:
            self.contact(cx, by, im.width * 0.85)
        self._safe(im, x, y)
        if label:
            idx = len(self.objs) + 1
            a = np.asarray(im.getchannel('A')) > 110
            x0, y0 = max(0, x), max(0, y)
            x1, y1 = min(W, x + im.width), min(H, y + im.height)
            sub = a[y0 - y:y1 - y, x0 - x:x1 - x]
            self.label[y0:y1, x0:x1][sub] = idx
            self.objs.append({'oid': oid, 'idx': idx})
        return x, y

    def export(self, name):
        rgb = self.img.convert('RGB')
        rgb.save(os.path.join(ROOT, 'assets', f'{name}.jpg'), quality=88)
        lab = self.label[MS // 2::MS, MS // 2::MS]
        flat = lab.flatten().tolist()
        rle = []
        cur, cnt = flat[0], 0
        for v in flat:
            if v == cur:
                cnt += 1
            else:
                rle += [cur, cnt]
                cur, cnt = v, 1
        rle += [cur, cnt]
        objs = []
        for o in self.objs:
            ys, xs = np.nonzero(self.label == o['idx'])
            if len(xs) == 0:
                print('  !! 完全被遮挡', o['oid'])
                continue
            objs.append({'oid': o['oid'], 'idx': o['idx'], 'area': int(len(xs)),
                         'bbox': [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]})
        return {'image': f'assets/{name}.jpg', 'w': W, 'h': H, 'maskScale': MS,
                'maskW': lab.shape[1], 'maskH': lab.shape[0], 'rle': rle, 'objects': objs}


# ======================================================
# 场景一：珍奇柜（Wunderkammer）
# ======================================================
def scene_cabinet():
    random.seed(7)
    F = 38  # 立柱
    SH = 46  # 隔板
    cols, rows = 4, 3
    cw = (W - F * (cols + 1)) / cols
    ch = (H - SH * (rows + 1)) / rows
    base = wood(H, W, 3)
    vert = wood(H, W, 4, vertical=True)
    xs = np.arange(W)
    post = np.zeros(W, bool)
    for c in range(cols + 1):
        x = int(c * (cw + F)); post[x:x + F] = True
    base[:, post] = vert[:, post]
    bg = to_img(base)
    backs = [(46, 66, 50), (96, 30, 28), (34, 46, 78), (70, 52, 30)]
    cells = []
    d = ImageDraw.Draw(bg)
    for r in range(rows):
        for c in range(cols):
            x0 = F + c * (cw + F)
            y0 = SH + r * (ch + SH)
            x1, y1 = x0 + cw, y0 + ch
            col = backs[(r * 2 + c) % 4]
            v = velvet(int(ch), int(cw), 100 + r * 10 + c, col)
            # 光照：上方隔板投下阴影，左上来光
            yy, xx = np.mgrid[0:int(ch), 0:int(cw)].astype(np.float32)
            light = 0.55 + 0.55 * np.clip(yy / (ch * 0.55), 0, 1) ** 0.6
            light *= 1.0 - 0.25 * (xx / cw)
            # 两侧立柱投影
            light *= 0.6 + 0.4 * np.clip(xx / 60, 0, 1)
            light *= 0.75 + 0.25 * np.clip((cw - xx) / 50, 0, 1)
            v = v * light[..., None]
            bg.paste(to_img(v), (int(x0), int(y0)))
            cells.append((x0, y0, x1, y1))
    arr = np.asarray(bg, np.float32)
    # 隔板正面高光 + 边线
    for r in range(rows + 1):
        y = int(r * (ch + SH))
        arr[y:y + 6] *= 1.25
        arr[y + SH - 5:y + SH] *= 0.55
    for c in range(cols + 1):
        x = int(c * (cw + F))
        arr[:, x:x + 4] *= 1.2
        arr[:, x + F - 4:x + F] *= 0.6
    bg = to_img(arr)
    S = Scene(bg)

    # 每格：[(oid, height, dx(0-1 格内位置), depth(0-1 越大越靠前), rot, flip)]
    layout = [
        # 第一行
        [('147819', 250, .16, 0, 0, 0), ('98672', 400, .52, .2, -18, 0), ('155856', 170, .86, .5, 0, 0), ('128062', 140, .34, .9, 0, 0)],
        [('104712', 230, .26, 0, 0, 0), ('95331', 390, .62, .1, -28, 0), ('96204', 140, .80, .6, 0, 1), ('95817', 200, .44, .7, 0, 0), ('96180', 300, .10, .3, 22, 0)],
        [('148512', 320, .44, 0, 0, 0), ('155845', 230, .14, .2, 0, 0), ('666994', 250, .72, .4, 0, 0), ('155867', 160, .90, .8, 0, 0), ('126011', 190, .30, .9, 0, 0)],
        [('123167', 260, .22, 0, 0, 0), ('118054', 210, .60, .1, 0, 0), ('105835', 210, .88, .3, 0, 0), ('142029', 200, .42, .9, 0, 0), ('96454', 60, .78, 1, 0, 0)],
        # 第二行
        [('125936', 300, .12, 0, 0, 0), ('157097', 270, .86, 0, 0, 1), ('124987', 250, .36, .5, 0, 0), ('124988', 240, .60, .55, 0, 0), ('140079', 220, .74, .95, 0, 0)],
        [('104758', 300, .30, 0, 0, 0), ('119154', 270, .70, .05, 0, 0), ('142372', 210, .50, .5, 0, 0), ('133336', 160, .14, .9, 0, 0), ('152261', 220, .86, .95, 0, 0)],
        [('132329', 210, .14, 0, 0, 0), ('146210', 190, .52, .1, 0, 0), ('128823', 150, .84, .3, 0, 0), ('111516', 150, .34, .85, 0, 0), ('96606', 120, .66, .95, 8, 0)],
        [('141169', 310, .12, 0, 0, 0), ('129849', 300, .88, 0, 0, 0), ('126277', 260, .66, .3, 0, 0), ('148090', 250, .40, .4, 0, 1), ('147424', 270, .58, .95, 0, 0)],
        # 第三行
        [('130646', 300, .14, 0, 0, 0), ('123728', 260, .82, 0, 0, 0), ('124132', 190, .50, .4, 0, 0), ('146729', 140, .30, .95, 0, 0), ('105608', 130, .70, 1, 0, 1)],
        [('122542', 380, .10, 0, 0, 0), ('95030', 330, .90, 0, 0, 1), ('147944', 230, .34, .3, 0, 0), ('156879', 220, .62, .35, 0, 0), ('147945', 190, .48, .95, 0, 0)],
        [('108540', 200, .20, 0, 0, 0), ('150526', 170, .64, .1, 0, 0), ('137119', 150, .40, .7, 0, 0), ('120925', 90, .86, .8, 0, 0), ('153615', 220, .64, 1, 70, 0), ('95516', 60, .16, 1, 0, 0)],
        [('124200', 320, .28, 0, 0, 0), ('136207', 300, .72, 0, 0, 0), ('154708', 240, .92, .4, 0, 0), ('98666', 300, .52, .6, 12, 0), ('133347', 170, .14, .95, 0, 0)],
    ]
    for i, items in enumerate(layout):
        x0, y0, x1, y1 = cells[i]
        floor = y1 + 4
        items = sorted(items, key=lambda t: t[3])
        for oid, hgt, fx, dep, rot, flip in items:
            im = prep(oid, height=hgt, rot=rot, flip=bool(flip))
            if im.height > (y1 - y0) - 12:
                im = prep(oid, height=hgt * ((y1 - y0) - 12) / im.height, rot=rot, flip=bool(flip))
            cx = x0 + 20 + fx * (x1 - x0 - 40)
            cx = min(max(cx, x0 + im.width * 0.35), x1 - im.width * 0.35)
            by = floor + dep * 30  # 越靠前越低（落在隔板前沿）
            S.place(oid, cx, by, im)
    # 隔板前沿再盖一层薄边，让靠前物件“站”在台面上
    return S.export('cabinet')


# ======================================================
# 场景二：珍宝匣（丝绒平铺）
# ======================================================
def scene_jewels():
    random.seed(11)
    v = velvet(H, W, 501, (88, 22, 30))
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # 丝绒褶皱：低频明暗
    folds = np.sin(xx * 0.004 + fbm(H, W, 7, (500, 200), (0.7, 0.3)) * 6) * 0.12
    vign = 1 - 0.45 * (((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    v = v * (1 + folds)[..., None] * np.clip(vign, 0.35, 1)[..., None]
    bg = to_img(v)
    # 金线刺绣圆环（像参考图里的大圈圈）
    d = ImageDraw.Draw(bg, 'RGBA')
    for (cx, cy, r) in [(560, 520, 430), (1720, 760, 560), (1180, 1260, 300), (260, 1240, 220), (2200, 180, 260)]:
        for k in range(3):
            d.ellipse((cx - r - k * 9, cy - r - k * 9, cx + r + k * 9, cy + r + k * 9), outline=(196, 152, 72, 150 - k * 40), width=4)
    S = Scene(bg)

    # (oid, 大小(长边px), 角度) — 先放大的
    items = [
        ('104759', 420, 0), ('124200', 360, 0), ('152268', 300, 0), ('133347', 260, 0), ('151557', 260, 0),
        ('148710', 250, 0), ('147715', 250, 0), ('151831', 230, 0), ('142224', 230, 0), ('146137', 220, 0),
        ('108540', 240, 15), ('143154', 230, -8), ('96606', 210, 0), ('149404', 170, -10), ('117686', 220, 5),
        ('144447', 210, -12), ('166197', 200, 6), ('170436', 180, -6), ('146024', 200, 10), ('135818', 230, -4),
        ('135819', 220, 8), ('96862', 190, 0), ('96863', 190, -15),
        ('137119', 200, -20), ('96454', 140, 25), ('95516', 150, -10), ('153615', 280, -40), ('122544', 260, 60),
        ('96180', 420, -70), ('95934', 380, 100), ('111516', 190, 12), ('105835', 230, -30), ('133336', 180, 0),
        ('128062', 170, 0), ('142372', 230, 0), ('119154', 250, 0), ('146210', 210, 0), ('132329', 210, -20),
    ]
    fillers = [('117686', 150), ('147715', 170), ('142224', 160), ('146137', 150), ('151557', 170),
               ('148710', 160), ('170436', 130), ('166197', 140), ('95516', 100), ('133347', 170),
               ('122544', 200), ('95934', 260), ('128062', 120), ('105835', 150), ('142372', 170), ('135819', 150)]
    rng = random.Random(5)
    items = [(o, sz * 1.3, r) for o, sz, r in items]
    # 先铺一层填充物（非谜底），营造“满满一桌”的密度
    for oid, size in fillers * 2:
        im0 = load(oid)
        s = size * rng.uniform(0.8, 1.1) / max(im0.width, im0.height)
        im = prep(oid, height=im0.height * s, rot=rng.uniform(-180, 180), bright=0.82)
        S.place(oid, rng.uniform(80, W - 80), rng.uniform(80, H - 80) + im.height / 2, im,
                cast=(8, 10, 8, 0.5), contact=False, label=False)
    placed = []
    for oid, size, rot in items:
        im0 = load(oid)
        s = size / max(im0.width, im0.height)
        im = prep(oid, height=im0.height * s, rot=rot + rng.uniform(-6, 6))
        best = None
        for _ in range(500):
            cx = rng.uniform(im.width * 0.4, W - im.width * 0.4)
            cy = rng.uniform(im.height * 0.4, H - im.height * 0.4)
            r = max(im.width, im.height) * 0.42
            ov = 0
            for (px, py, pr) in placed:
                dd = math.hypot(cx - px, cy - py)
                ov += max(0, (r + pr) - dd)
            if best is None or ov < best[0]:
                best = (ov, cx, cy, r)
            if ov < 40:
                break
        _, cx, cy, r = best
        placed.append((cx, cy, r))
        S.place(oid, cx, cy + im.height / 2, im, cast=(10, 14, 10, 0.55), contact=False)
    return S.export('jewels')



def centered(S, oid, cx, cy, size, rot=0, flip=False, cast=(14, 18, 12, 0.5), label=True, bright=1.0, by_long=True):
    """以中心点放置；size 为未旋转时的长边像素"""
    im0 = load(oid)
    s = size / (max(im0.width, im0.height) if by_long else im0.height)
    im = prep(oid, height=im0.height * s, rot=rot, flip=flip, bright=bright)
    S.place(oid, cx, cy + im.height / 2, im, cast=cast, contact=False, label=label)


def standing(S, oid, cx, by, height=None, width=None, rot=0, flip=False, cast=(18, -10, 14, 0.4), label=True, bright=1.0, contact=True, long=None):
    if long:
        im0 = load(oid)
        height = im0.height * long / max(im0.width, im0.height)
    im = prep(oid, height=height, width=width, rot=rot, flip=flip, bright=bright)
    S.place(oid, cx, by, im, cast=cast, contact=contact, label=label)


def stone_wall(seed=21):
    rng = random.Random(seed)
    n = fbm(H, W, seed, (400, 120, 30, 4), (0.45, 0.25, 0.18, 0.12))
    base = np.stack([n * 0 + 118, n * 0 + 104, n * 0 + 88], -1).astype(np.float32)
    shade = np.ones((H, W), np.float32)
    row_h = 150
    y = 0
    r = 0
    while y < H:
        x = -rng.randint(0, 200) if r % 2 else -rng.randint(150, 300)
        while x < W:
            bw = rng.randint(240, 420)
            x0, x1, y0, y1 = max(0, x), min(W, x + bw), y, min(H, y + row_h)
            tone = rng.uniform(0.74, 1.1)
            blk = shade[y0:y1, x0:x1]
            hh, ww = blk.shape
            by_ = np.linspace(0, 1, hh)[:, None]; bx_ = np.linspace(0, 1, ww)[None, :]
            # 石块微凸：中间亮、边缘暗
            bulge = 1 - 0.22 * ((bx_ - 0.45) ** 2 * 3 + (by_ - 0.4) ** 2 * 3)
            blk *= tone * bulge
            # 灰缝（浅色、略凹）
            shade[y0:y0 + 6, x0:x1] = 0.62
            shade[y0:y1, x0:min(W, x0 + 6)] = 0.62
            shade[y0 + 6:y0 + 10, x0:x1] *= 0.7
            x += bw
        y += row_h
        r += 1
    v = (0.55 + 0.6 * n) * shade
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # 两侧火把暖光 + 暗角
    glow = np.exp(-(((xx - 260) / 700) ** 2 + ((yy - 500) / 600) ** 2)) + np.exp(-(((xx - 2140) / 700) ** 2 + ((yy - 500) / 600) ** 2))
    vign = 1 - 0.5 * (((xx - W / 2) / (W / 2)) ** 2 * 0.7 + ((yy - H / 2) / (H / 2)) ** 2)
    v = v * np.clip(vign, 0.3, 1) * (0.75 + 0.45 * glow)
    rgb = base * v[..., None]
    rgb[..., 0] *= 1.06
    rgb[..., 2] *= 0.86
    return rgb


# ======================================================
# 场景三：兵器库（石墙战利品陈列）
# ======================================================
def scene_armory():
    rng = random.Random(3)
    arr = stone_wall()
    # 顶部搁板
    plank = wood(60, W, 41, base=(88, 54, 30))
    arr[300:360] = plank
    arr[300:306] *= 1.35
    arr[352:360] *= 0.5
    arr[360:400] *= np.linspace(0.45, 1, 40)[:, None, None]  # 搁板投影
    # 下方长桌
    top = wood(H - 1160, W, 43, base=(96, 60, 34))
    yy = np.linspace(0.62, 1.05, H - 1160)[:, None, None]
    arr[1160:] = top * yy
    arr[1160:1168] *= 1.4
    arr[1130:1160] *= np.linspace(1, 0.55, 30)[:, None, None]
    # 搁板托架
    bg = to_img(arr)
    d = ImageDraw.Draw(bg)
    for x in (180, 1200, 2220):
        d.polygon([(x - 14, 360), (x + 14, 360), (x + 14, 470), (x - 14, 400)], fill=(58, 34, 18))
    # 墙上木钉
    S = Scene(bg)

    # 搁板上的头盔
    helmets = [('95883', 170, 140), ('96109', 250, 360), ('95314', 200, 590), ('171077', 225, 800),
               ('96063', 240, 1030), ('95873', 230, 1260), ('96066', 190, 1480), ('95927', 240, 1700),
               ('170210', 220, 1920), ('95313', 230, 2160), ('96071', 170, 2330)]
    for oid, h, x in helmets:
        standing(S, oid, x, 312, height=h, cast=(16, -6, 12, 0.35))

    wall = (16, 22, 12, 0.55)
    # 中央：长柄兵器扇形 + 圆盾
    for oid, rot, dx in [('102589', 36, -60), ('95858', 18, -30), ('96091', 0, 0), ('95876', -18, 30), ('96061', -36, 60)]:
        centered(S, oid, 1200 + dx, 720, 820, rot=rot, cast=wall)
    centered(S, '95818', 1200, 720, 400, cast=wall)
    # 左：交叉长剑 + 锁子甲
    centered(S, '147961', 520, 720, 700, rot=38, cast=wall)
    centered(S, '97052', 520, 720, 700, rot=-38, cast=wall)
    centered(S, '104796', 520, 730, 470, cast=wall)
    # 右：交叉双手剑 + 胸甲
    centered(S, '95907', 1880, 720, 720, rot=36, cast=wall)
    centered(S, '97050', 1880, 720, 700, rot=-36, cast=wall)
    centered(S, '97032', 1880, 740, 380, cast=wall)
    # 间隙填充
    centered(S, '96102', 880, 690, 360, rot=-6, cast=wall)
    centered(S, '95895', 1560, 620, 430, rot=24, cast=wall)
    centered(S, '96042', 1555, 990, 420, rot=-58, cast=wall)
    centered(S, '95899', 860, 1020, 330, rot=-20, cast=wall)
    centered(S, '95906', 2250, 560, 280, cast=wall)
    centered(S, '95920', 160, 560, 230, cast=wall)
    centered(S, '96359', 150, 900, 230, rot=-10, cast=wall)
    centered(S, '95825', 2260, 920, 250, rot=12, flip=True, cast=wall)
    centered(S, '95932', 1150, 1040, 230, rot=4, cast=wall)

    # 长桌（由后往前）
    tbl = (20, -8, 12, 0.45)
    standing(S, '96103', 1960, 1300, height=290, cast=tbl)
    standing(S, '96904', 1560, 1250, height=190, cast=tbl)
    standing(S, '96632', 1330, 1270, height=270, cast=tbl)
    standing(S, '97021', 230, 1280, height=220, cast=tbl)
    standing(S, '99027', 1760, 1300, height=210, cast=tbl)
    standing(S, '96200', 2310, 1290, height=210, cast=tbl)
    standing(S, '95987', 1060, 1310, width=400, cast=tbl)
    standing(S, '95986', 600, 1340, width=640, cast=tbl)
    standing(S, '99933', 2210, 1420, height=190, cast=tbl)
    standing(S, '96023', 870, 1450, long=380, rot=4, cast=tbl, contact=False)
    standing(S, '97025', 1240, 1470, long=420, rot=-4, cast=tbl, contact=False)
    standing(S, '99068', 380, 1480, long=380, rot=6, flip=True, cast=tbl, contact=False)
    standing(S, '96193', 1700, 1470, long=640, rot=-3, cast=tbl, contact=False)
    standing(S, '95311', 90, 1480, long=240, rot=80, cast=tbl, contact=False)
    standing(S, '95956', 2030, 1490, long=300, rot=95, cast=tbl, contact=False)
    standing(S, '96658', 2330, 1490, long=220, cast=tbl, contact=False)
    return S.export('armory')


# ======================================================
# 场景四：盛宴长桌（千花挂毯 + 亚麻桌布）
# ======================================================
def scene_banquet():
    tap = Image.open(os.path.join(HERE, 'tapestry_122570.jpg')).convert('RGB')
    s = 2700 / tap.width
    tap = tap.resize((2700, int(tap.height * s)), Image.LANCZOS)
    tap = tap.crop((150, 40, 150 + W, 40 + 900))
    tap = ImageEnhance.Brightness(tap).enhance(0.82)
    arr = np.zeros((H, W, 3), np.float32)
    arr[:900] = np.asarray(tap, np.float32)
    # 桌布：顶面 + 前垂
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    n = fbm(H, W, 77, (300, 80, 6), (0.5, 0.3, 0.2))
    # 深酒红绒布 + 隐约的锦缎纹
    dam = (np.sin(xx * 0.045) * np.sin(yy * 0.07 + np.sin(xx * 0.02) * 2) > 0.55).astype(np.float32) * 0.06
    cloth = np.stack([150 + n * 0, 36 + n * 0, 34 + n * 0], -1) * (1 + dam)[..., None]
    top_light = np.clip((yy - 860) / 520, 0, 1) * 0.45 + 0.7
    folds = 1 + 0.05 * np.sin(xx * 0.012 + n * 4)
    tv = top_light * folds * (0.92 + 0.12 * n)
    front = (yy > 1400)
    drape = 0.80 + 0.10 * np.sin(xx * 0.011 + n * 5) ** 3 - 0.30 * np.clip((yy - 1400) / 100, 0, 1) ** 1.5
    v = np.where(front, drape, tv)
    vign = 1 - 0.35 * ((xx - W / 2) / (W / 2)) ** 2
    tab = cloth * (v * vign)[..., None]
    arr[860:] = tab[860:]
    arr[860:866] *= 1.1
    arr[1396:1404] *= 0.7
    # 挂毯下沿阴影
    arr[820:900] *= np.linspace(1, 0.7, 80)[:, None, None]
    arr[:900] *= np.clip(1 - 0.35 * ((xx[:900] - W / 2) / (W / 2)) ** 2, 0, 1)[..., None]
    S = Scene(to_img(arr))
    back = (18, -14, 16, 0.32)
    mid = (22, -10, 14, 0.38)
    # 后排：靠墙立着的盘子、乐器、烛台、高脚杯
    standing(S, '98636', 110, 990, height=500, rot=8, cast=back)
    standing(S, '122323', 340, 930, height=400, cast=back)
    standing(S, '138020', 590, 960, height=430, cast=back)
    standing(S, '105836', 800, 920, height=290, cast=back)
    standing(S, '147426', 1020, 950, height=380, cast=back)
    standing(S, '142297', 1250, 925, height=320, cast=back)
    standing(S, '143816', 1450, 955, height=390, cast=back)
    standing(S, '95028', 1640, 960, height=420, cast=back)
    standing(S, '98664', 1840, 990, height=480, rot=-8, cast=back)
    standing(S, '141222', 2070, 930, height=370, cast=back)
    standing(S, '98667', 2270, 1010, height=640, cast=back)
    # 中排
    for oid, h, x, by in [('126010', 300, 190, 1120), ('127704', 290, 450, 1130), ('147943', 300, 700, 1110),
                          ('149154', 290, 930, 1135), ('140459', 310, 1140, 1120), ('128957', 330, 1300, 1140),
                          ('100032', 240, 1450, 1125), ('128063', 230, 1640, 1130), ('126750', 290, 1830, 1120),
                          ('127941', 300, 2030, 1110), ('130554', 300, 2240, 1130), ('155794', 260, 1540, 1180)]:
        standing(S, oid, x, by, height=h, cast=mid)
    # 前排
    fr = (24, -8, 12, 0.42)
    standing(S, '135815', 150, 1330, height=250, cast=fr)
    standing(S, '124130', 480, 1300, width=330, cast=fr)
    standing(S, '155880', 760, 1290, height=200, cast=fr)
    standing(S, '153748', 1080, 1330, width=280, cast=fr)
    standing(S, '155827', 1390, 1300, height=170, cast=fr)
    standing(S, '122932', 1580, 1280, height=210, cast=fr)
    standing(S, '144267', 1850, 1340, width=450, cast=fr)
    standing(S, '127720', 2250, 1350, height=330, cast=fr)
    standing(S, '122547', 330, 1385, long=260, rot=-84, cast=fr, contact=False)
    standing(S, '143812', 1340, 1390, long=300, rot=-82, cast=fr, contact=False)
    standing(S, '135822', 820, 1385, long=280, rot=-78, cast=fr, contact=False)
    for oid, h, x, by in [('155867', 160, 650, 1395), ('126011', 170, 1130, 1400), ('156879', 190, 1660, 1395), ('147945', 160, 2050, 1395), ('127441', 210, 2140, 1300)]:
        standing(S, oid, x, by, height=h, cast=fr)
    return S.export('banquet')


if __name__ == '__main__':
    import sys
    fns = {'cabinet': scene_cabinet, 'jewels': scene_jewels, 'armory': scene_armory, 'banquet': scene_banquet}
    todo = sys.argv[1:] or list(fns)
    for k in todo:
        print(k, '…')
        json.dump(fns[k](), open(os.path.join(HERE, f'out_{k}.json'), 'w'))
    out = {}
    for k in fns:
        p = os.path.join(HERE, f'out_{k}.json')
        if os.path.exists(p):
            out[k] = json.load(open(p))
    used = set(o['oid'] for s in out.values() for o in s['objects'])
    meta = {k: META[k] for k in used}
    with open(os.path.join(ROOT, 'assets', 'scenes.js'), 'w') as f:
        f.write('window.SCENE_DATA=' + json.dumps(out, separators=(',', ':')) + ';\n')
        f.write('window.OBJ_META=' + json.dumps(meta, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('done', {k: len(v['objects']) for k, v in out.items()})
