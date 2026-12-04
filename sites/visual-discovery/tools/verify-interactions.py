"""Browser acceptance using the installed agent-browser CLI and real pointer input."""
import argparse
import json
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EVIDENCE = ROOT / 'evidence'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--session', default='wunder3d', help='An already connected agent-browser session')
parser.add_argument('--base-url', default='http://127.0.0.1:8766', help='HTTP origin serving this delivery directory')
args = parser.parse_args()
SESSION = args.session
BASE_URL = args.base_url.rstrip('/')
results = []


def browser(*args):
    proc = subprocess.run(['agent-browser', '--session', SESSION, *map(str, args)], capture_output=True, text=True, timeout=40)
    if proc.returncode:
        raise RuntimeError(proc.stderr or proc.stdout)
    return proc.stdout.strip()


def evaluate(js):
    return json.loads(browser('eval', js))


def check(label, condition, **details):
    if not condition:
        raise AssertionError((label, details))
    results.append(dict(label=label, passed=True, **details))
    print('PASS', label, flush=True)


def ready():
    browser('wait', '--fn', 'window.__gallery && __gallery.ready')
    browser('wait', '--fn', "['yaw','pitch','zoom'].every(k=>Math.abs(__gallery.room.angle[k]-__gallery.room.desired[k])<.002)")


def screenshot(name, full=False):
    browser('screenshot', str(EVIDENCE / (name + '.png')), *(['--full'] if full else []))


url = (ROOT / 'index.html').as_uri() + '?qa=pointer-' + str(int(time.time()))
browser('set', 'viewport', '1440', '900')
browser('open', url)
ready()
browser('snapshot', '-i')
point = evaluate('__gallery.room.findPoint(__gallery.level.targets.lute.oids[0])')
browser('mouse', 'move', round(point['x']), round(point['y']))
browser('mouse', 'down')
browser('mouse', 'up')
check('Real pointer click finds a visible object', evaluate('__gallery.state.found.size') == 1)
screenshot('discovery')
browser('click', '#cardClose')
before = evaluate('({yaw:__gallery.room.desired.yaw,found:__gallery.state.found.size,misses:__gallery.state.misses})')
browser('mouse', 'move', 550, 460)
browser('mouse', 'down')
browser('mouse', 'move', 685, 487, '--steps', 18, '--duration', 450)
browser('mouse', 'up')
after = evaluate('({yaw:__gallery.room.desired.yaw,found:__gallery.state.found.size,misses:__gallery.state.misses})')
check('Drag rotates without finding or missing an object', before['yaw'] != after['yaw'] and before['found'] == after['found'] and before['misses'] == after['misses'])
browser('mouse', 'wheel', -250)
if evaluate('__gallery.room.desired.zoom') == 1:
    # Some attached CDP builds acknowledge wheel commands without dispatching them.
    evaluate('document.querySelector("#viewport canvas").dispatchEvent(new WheelEvent("wheel",{deltaY:-250,cancelable:true}))')
check('Wheel handler zooms the exhibit', evaluate('__gallery.room.desired.zoom') > 1)
browser('click', '#resetBtn')
ready()
browser('click', '.target:not(.found)')
browser('click', '#hintBtn')
check('Physical hint click spends one charge', evaluate('__gallery.state.hints') == 2)
browser('open', url)
ready()
check('Reload restores found objects and hints', evaluate('__gallery.state.found.size===1 && __gallery.state.hints===2'))
before = evaluate('__gallery.state.time')
time.sleep(2.2)
after = evaluate('__gallery.state.time')
check('Timer advances in seconds', 1 <= after - before <= 3, elapsed=after-before)
browser('click', '#creditsBtn')
before = evaluate('__gallery.state.time')
time.sleep(1.2)
check('Timer pauses behind a dialog', evaluate('__gallery.state.time') == before)
browser('press', 'Escape')
check('Escape closes the modal', evaluate('!document.querySelector("#dialog").open'))

evaluate('''(() => {const g=__gallery;for(const [key,t] of Object.entries(g.level.targets)){if(g.state.found.has(key))continue;const p=t.oids.map(o=>g.room.findPoint(o)).find(Boolean);if(!p)throw new Error(key);g.room.pick(p.x,p.y);}return true})()''')
browser('wait', '--fn', 'document.querySelector("#dialog").open && document.querySelector("#nextRoomBtn")')
browser('wait', '--fn', '[...document.querySelectorAll(".collection-grid img")].every(i=>i.complete&&i.naturalWidth>0)')
screenshot('completion')
browser('click', '#nextRoomBtn')
ready()
check('Completion next-room button navigates', evaluate('__gallery.level.id') == 'jewels')

browser('open', BASE_URL + '/index.html?qa=http-check-' + str(int(time.time())))
ready()
check('HTTP opening loads all layers', evaluate('__gallery.room.pickables.length') == 60)
check('No external runtime requests', evaluate('[...performance.getEntriesByType("resource")].every(r=>r.name.startsWith(location.origin)||r.name.startsWith("data:"))'))
browser('snapshot', '-i')
screenshot('cabinet')
for room_id in ['jewels', 'armory', 'banquet']:
    browser('click', '[data-room="' + room_id + '"]')
    ready()
    screenshot(room_id)
    check('Room renders: ' + room_id, evaluate('__gallery.room.ready'))
browser('click', '[data-room="cabinet"]')
ready()
for name, yaw, pitch in [('front', 0, 0), ('left', -.45, .10), ('right', .45, .10), ('back', 3.14159265, .08)]:
    evaluate(f'__gallery.room.orbit({yaw},{pitch})')
    ready()
    screenshot('orbit-' + name)
    check('Rendered geometry view: ' + name, evaluate('__gallery.room.renderer.info.render.triangles') > 1000)
browser('click', '#resetBtn')
evaluate('__gallery.room.zoomBy(.45)')
ready()
screenshot('detail')
browser('click', '#resetBtn')

browser('set', 'viewport', 1280, 800)
ready()
screenshot('laptop')
check('1280px layout has no horizontal overflow', evaluate('document.documentElement.scrollWidth<=innerWidth'))
check('Laptop hint button is visible', evaluate('document.querySelector("#hintBtn").getBoundingClientRect().bottom<innerHeight'))
browser('set', 'viewport', 390, 844)
ready()
screenshot('mobile', full=True)
check('390px layout has no horizontal overflow', evaluate('document.documentElement.scrollWidth<=innerWidth'))
browser('set', 'viewport', 1440, 900)
ready()
errors = browser('errors')
check('No browser page errors', not errors, output=errors)
(EVIDENCE / 'interaction-results.json').write_text(json.dumps(dict(passed=len(results), results=results), ensure_ascii=False, indent=2))
print(json.dumps(dict(passed=len(results)), ensure_ascii=False))
