"""Short offline UI checks for unreachable mechanisms before the lift."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    context=browser.new_context(viewport={'width':1440,'height':900},offline=True)
    page=context.new_page(); errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto((ROOT/'index.html').as_uri(),wait_until='load')
    page.wait_for_function("document.querySelector('#loading')?.classList.contains('hidden')",timeout=60000)
    page.locator('#beginJourney').click()
    page.wait_for_timeout(1200)
    page.locator('#menuButton').click()
    page.locator('#followGoose').click()
    follow_off=page.locator('#followGoose').inner_text()
    page.locator('#followGoose').click()
    follow_on=page.locator('#followGoose').inner_text()
    page.locator('#menuButton').click()
    results={'followToggle':{'off':follow_off,'on':follow_on}}
    for location,expected in [('bridge','Ride the lift to reach this control.'),('bell','The rotor blocks the last bridge. Disengage the windmill and lock the aligned blade first.')]:
        page.locator('#menuButton').click()
        page.locator('details').nth(1).evaluate('(e)=>{e.open=true}')
        page.locator('#locations').select_option(location)
        page.locator('#inspectLocation').click()
        page.locator('#spotAction').click()
        page.wait_for_timeout(150)
        results[location]={'message':page.locator('#spotReason').inner_text(),'blocked':expected in page.locator('#spotReason').inner_text()}
    page.screenshot(path=str(ROOT/'validation/05-gate-blocked.png'))
    (ROOT/'validation/gate-ui.json').write_text(json.dumps({'offline':True,'results':results,'pageErrors':errors},indent=2),encoding='utf-8')
    print(json.dumps(results,indent=2))
    assert results['followToggle']['off']=='Follow goose: Off' and results['followToggle']['on']=='Follow goose: On'
    assert all(v['blocked'] for k,v in results.items() if k!='followToggle') and not errors
    browser.close()
