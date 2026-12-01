"""Derive layered 3D textures from the original scene recipes, without changing them."""
import base64
import importlib.util
import io
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('compose', ROOT / 'tools/compose.py')
compose = importlib.util.module_from_spec(spec)
spec.loader.exec_module(compose)


def encoded(image, quality=85):
    stream = io.BytesIO()
    image.save(stream, format='WEBP', quality=quality, method=3)
    return 'data:image/webp;base64,' + base64.b64encode(stream.getvalue()).decode()


original_init = compose.Scene.__init__


def init(self, background):
    original_init(self, background)
    self.layers = []


def place(self, oid, cx, by, im, cast=None, contact=True, label=True):
    x, y = int(cx - im.width / 2), int(by - im.height)
    # Preserve the original transformed silhouette, not the visible/occluded bbox.
    self.layers.append(dict(oid=oid, x=x, y=y, w=im.width, h=im.height,
                           selectable=label, image=encoded(im)))
    return x, y


def export(self, name):
    background = self.img.convert('RGB')
    background.thumbnail((1600, 1000))
    return dict(background=encoded(background), layers=self.layers)


compose.Scene.__init__ = init
compose.Scene.place = place
compose.Scene.export = export
scenes = {}
for key in ('cabinet', 'jewels', 'armory', 'banquet'):
    scenes[key] = getattr(compose, 'scene_' + key)()
    print(key, len(scenes[key]['layers']), 'layers', flush=True)
output = ROOT / 'assets/scene3d-data.js'
output.write_text('window.SCENE3D_DATA=' + json.dumps(scenes, separators=(',', ':')) + ';\n')
print('Embedded textures:', round(output.stat().st_size / 1024 / 1024, 2), 'MiB')
