from ui import mock, BASE, out, sync_playwright
import json
with sync_playwright() as driver:
 browser=driver.chromium.launch(channel='chrome',headless=True)
 for width,height,en in [(1440,920,False),(980,640,True)]:
  page=browser.new_page(viewport={'width':width,'height':height})
  issues=[]
  page.on('pageerror',lambda e:(print('ERROR',e),issues.append(e)))
  page.route('https://**',lambda r:r.abort())
  page.set_default_timeout(3800)
  mock(page)
  page.goto(BASE)
  page.wait_for_selector('#token')
  page.evaluate("""en=>{
    save('users',[{login:'sam',id:1}])
    save('prefs',en ? {weather:false,notices:false,en,season:'autumn'} : {en})
  }""",en)
  page.reload()
  page.wait_for_selector('#guide')
  before=page.evaluate('JSON.stringify(prefs)')
  count=page.evaluate("mockCalls.length")
  for i in range(page.evaluate("tourPlan().steps.length")):
   page.wait_for_selector(f'#guide[data-step="{i}"]')
   topic=page.locator('#guide').get_attribute('data-topic')
   if topic in ('winter','spring','summer','autumn'):page.wait_for_selector('.skyWindow canvas[data-season='+topic+']')
   page.wait_for_timeout(290)
   bounds=page.locator('.guideTip').bounding_box()
   print(width,i,topic,round(bounds['x']),round(bounds['y']),page.locator('#guide').get_attribute('class'),flush=True)
   assert bounds['x']>=0 and bounds['y']>=0 and bounds['x']+bounds['width']<=width and bounds['y']+bounds['height']<=height
   if i in (0,2,3,4,7,8,9,12,16,18):
    page.screenshot(path=out/f'tour-{width}-{i}.png')
   if topic=='sample':
    page.wait_for_selector('.noticeStage .toast')
    assert page.locator('.sampleMsg b').inner_text()==page.locator('.noticeStage [data-notice=title]').inner_text()
    page.locator('[data-next-sample]').click()
    assert '+12' in page.locator('.sampleMsg').inner_text()
    assert page.evaluate("mockCalls.length")==count
   if topic=='agent':
    assert page.locator('.guideExample.agent').evaluate('el=>el.inert')
    assert page.locator('.guideExample .primary').count()==1
   if topic=='visual':
    page.locator('#rich h1').click()
    page.keyboard.press('End');page.keyboard.insert_text(' Test')
    page.keyboard.press('Control+s')
   if topic=='source':
    assert ' Test' in page.locator('#src').input_value()
    page.locator('#src').fill('# From Source')
   if topic=='preview':assert page.locator('#preview h1').inner_text()=='From Source'
   page.locator('[data-go=next]').click()
  assert page.evaluate('JSON.stringify(prefs)')==before
  assert page.evaluate('mockCalls.length')==count
  assert not page.evaluate('dirty')
  assert not issues
  page.locator('.tool > .ib').first.click()
  page.locator('.tourLaunch').click()
  page.locator('[data-chapter="4"]').click()
  page.wait_for_selector('.skyWindow canvas')
  page.keyboard.press('ArrowRight')
  page.wait_for_selector('.skyWindow canvas[data-season=spring]')
  page.keyboard.press('ArrowLeft')
  page.wait_for_selector('.skyWindow canvas[data-season=winter]')
  page.keyboard.press('Escape')
  page.wait_for_selector('#modal .tourLaunch')
  assert not page.locator('#guide').count()
  page.keyboard.press('Escape')
  assert bool(page.locator('canvas.weather').count())!=en
  page.locator('#search').fill('nothing-here')
  page.locator('.tool > .ib').first.click()
  page.locator('.tourLaunch').click()
  page.locator('[data-chapter="1"]').click()
  page.wait_for_selector('.guideExample .skyWindow')
  page.locator('[data-go=next]').click()
  page.wait_for_selector('.guideExample .marked')
  page.locator('[data-go=skip]').click()
  assert page.locator('#search').input_value()=='nothing-here'
  assert page.evaluate("JSON.stringify(prefs)")==before
  assert page.evaluate("mockCalls.length")==count
  if en:assert page.evaluate("Array.from(document.querySelectorAll('#feed [data-a]')).every(b=>actions.has(+b.dataset.a))")
  assert not issues
  page.close()
 browser.close()
 print("Tour OK")
