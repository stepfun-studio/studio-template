"""Real Chrome/Edge file:// validation. No HTTP server or network is used."""
import json, math, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / 'index.html').as_uri()
OUT = ROOT / 'validation'
OUT.mkdir(exist_ok=True)

def projected_marker(preview):
    # Project the real current camera exposed by the app; no state injection.
    import math
    target=preview['cameraTarget']; yaw=preview['cameraYaw']; pitch=preview['cameraPitch']; distance=preview['cameraDistance']
    eye=(target[0]+math.sin(yaw)*math.cos(pitch)*distance,
         target[1]+math.sin(pitch)*distance,
         target[2]+math.cos(yaw)*math.cos(pitch)*distance)
    point=(-9,6.095,5)
    def sub(a,b): return tuple(x-y for x,y in zip(a,b))
    def dot(a,b): return sum(x*y for x,y in zip(a,b))
    def norm(a):
        l=math.sqrt(dot(a,a)); return tuple(x/l for x in a)
    def cross(a,b): return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
    f=norm(sub(target,eye)); r=norm(cross(f,(0,1,0))); u=cross(r,f)
    d=sub(point,eye); z=dot(d,f)
    fov=math.radians(37); aspect=1440/900
    ndcx=dot(d,r)/(z*math.tan(fov/2)*aspect); ndcy=dot(d,u)/(z*math.tan(fov/2))
    return (ndcx*.5+.5)*1440,(-ndcy*.5+.5)*900

with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    context=browser.new_context(viewport={'width':1440,'height':900},offline=True)
    page=context.new_page()
    errors=[]; remote=[]; logs=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:logs.append({'type':m.type,'text':m.text}) if m.type in ('error','warning') else None)
    page.on('request',lambda r:remote.append(r.url) if not r.url.startswith(('file:','data:')) else None)
    page.goto(URL,wait_until='load',timeout=60000)
    page.wait_for_function("document.querySelector('#loading')?.classList.contains('hidden')",timeout=60000)
    page.wait_for_timeout(1200)
    intro_visible=page.locator('#intro').is_visible()
    intro_preview=json.loads(page.locator('#world').get_attribute('data-preview'))
    page.screenshot(path=str(OUT/'00-opening-scene.png'))
    page.locator('#beginJourney').click()
    page.wait_for_timeout(1800)
    follow_preview=json.loads(page.locator('#world').get_attribute('data-preview'))
    page.screenshot(path=str(OUT/'01-follow-goose.png'))
    x,y=projected_marker(follow_preview)
    page.mouse.click(x,y)
    page.wait_for_timeout(400)
    ring_clicked=page.locator('#popover').is_visible()
    ring_title=page.locator('#spotTitle').inner_text()
    page.screenshot(path=str(OUT/'02-ring-click.png'))
    # Visible auto-walk control: start, stop, then run the full route.
    page.locator('#autoWalk').click()
    page.wait_for_timeout(900)
    auto_started=json.loads(page.locator('#world').get_attribute('data-preview'))
    page.screenshot(path=str(OUT/'02-auto-walk.png'))
    page.locator('#autoWalk').click()
    page.wait_for_timeout(300)
    auto_stopped=json.loads(page.locator('#world').get_attribute('data-preview'))
    page.locator('#autoWalk').click()
    try:
        page.wait_for_function("JSON.parse(document.querySelector('#world').dataset.preview).finished===true",timeout=180000)
    except Exception:
        print('GUIDED_TIMEOUT_STATE',page.locator('#world').get_attribute('data-preview'))
        page.screenshot(path=str(OUT/'debug-guided-timeout.png'))
        raise
    finished_preview=json.loads(page.locator('#world').get_attribute('data-preview'))
    page.wait_for_timeout(2800)
    ending_visible=page.locator('#ending').is_visible()
    page.screenshot(path=str(OUT/'03-bell-ending.png'))
    page.locator('#again').click()
    page.wait_for_timeout(700)
    reset_preview=json.loads(page.locator('#world').get_attribute('data-preview'))
    page.screenshot(path=str(OUT/'04-after-reset.png'))
    # Menu interactions and pause/resume.
    page.locator('#menuButton').click()
    page.locator('#pause').click()
    paused=page.locator('#pause').inner_text()
    page.locator('#pause').click()
    resumed=page.locator('#pause').inner_text()
    result={'browser':browser.version,'offlineContext':True,'url':URL,'webglBoot':True,
            'remoteRequests':remote,'pageErrors':errors,'consoleWarnings':logs,
            'intro':{'visible':intro_visible,'preview':intro_preview,'beginClicked':True},'followPreview':follow_preview,
            'ringClick':{'coordinates':[round(x,1),round(y,1)],'opened':ring_clicked,'title':ring_title},
            'autoWalk':{'started':auto_started.get('auto'),'stopped':not auto_stopped.get('auto'),'startPreview':auto_started,'stopPreview':auto_stopped},
            'guidedFinished':finished_preview,'endingVisible':ending_visible,
            'resetPreview':reset_preview,'pauseLabels':[paused,resumed],
            'screenshots':['00-opening-scene.png','01-follow-goose.png','02-ring-click.png','02-auto-walk.png','03-bell-ending.png','04-after-reset.png']}
    (OUT/'browser.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    print(json.dumps(result,indent=2))
    assert intro_visible and intro_preview.get('intro') is True, 'opening scene did not open'
    assert intro_preview.get('cameraDistance',0)>50 and intro_preview.get('follow') is False, 'opening must show the full scene'
    assert follow_preview.get('follow') is True and follow_preview.get('cameraDistance',99)<30, 'camera did not switch to goose follow'
    assert ring_clicked, 'physical floor-ring click did not open popover'
    assert auto_started.get('auto') is True and auto_stopped.get('auto') is False, 'auto walk start/stop failed'
    assert finished_preview['finished'] and finished_preview['locked']
    assert ending_visible
    assert not reset_preview['finished'] and reset_preview['location']=='start' and not reset_preview['locked']
    assert not remote and not errors
    browser.close()
