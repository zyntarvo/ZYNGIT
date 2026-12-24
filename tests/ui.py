from pathlib import Path
from playwright.sync_api import sync_playwright
import json
out=Path(__file__).resolve().parent
BASE=(out.parent/'ui/index.html').as_uri()
def mock(p):
 p.add_init_script("""window.mockCalls=[];window.callbacks={};window.__TAURI__={window:{getCurrentWindow:()=>({})},event:{listen:async(k,fn)=>callbacks[k]=fn},core:{invoke:async(cmd,a)=>{
 mockCalls.push([cmd,a]);if(cmd==='external'&&window.failBrowser)throw 'browser';if(cmd==='startup')return !!a.enabled;if(cmd==='connect')return {login:a.token,id:1,followers:3};
 if(cmd==='bridge'){
 if(a.action==='begin')return {href:'https://t.me/zyngit_agent?start='+a.payload.lang+'_'+'x'.repeat(32)};
 if(a.action==='check')return window.started?(window.device={active:true,label:'@tester'}):null;
 if(a.action==='pair')return window.device={active:false,label:'@tester'};
 if(a.action==='activate'||a.action==='pause')window.device.active=a.action==='activate';
 if(a.action==='unlink')window.device=null;
 return window.device||null;
 }
 if(cmd!=='api')return;
 const {op,p,user}=a;
 if(sessionStorage.hold && ['events','releases'].includes(op))await new Promise(r=>(window.pending??={})[op+p.repo]=r);
 switch(op){
 case 'repos':if(window.revoked)throw 'http401';return [
 {full_name:'Other/UnrealEngine',owner:{login:'Other'},name:'UnrealEngine',stargazers_count:38000,open_issues_count:2395},
 ...['Example','Docs'].map((name,i)=>({full_name:user+'/'+name,name,owner:{login:user},default_branch:'main',open_issues_count:i+1,stargazers_count:4-i,forks_count:1,updated_at:'2026-12-01'}))];
 case 'readme':return {text:window.sample||'# Readme\\n<script>alert(1)</script>',sha:'123',path:'README.md'};
 case 'notifications':return [{repository:{full_name:'Other/UnrealEngine'},id:1,subject:{type:'Issue',title:'foreign'},updated_at:window.dl?'2026-04-01':'2026-03-01'}]
 case 'issuePage':{
 const docs=p.repo.endsWith('/Docs')
 if(docs&&window.delay)await new Promise(r=>setTimeout(r,900))
 const issue={title:docs?'Add a Quick Start guide':'Support Markdown tables',number:docs?5:1,user:{login:docs?'sara':'test'},comments:2}
 return {items:docs?[issue,{...issue,pull_request:{},number:8,title:'hidden PR'}]:[issue],more:false}
 }
 case 'markdown':return '<h1>Preview</h1><script>throw Error()</script>';
 case 'save':return {commit:{sha:'1234567a'}};
 case 'contents':return p.file?{text:'Saved',path:p.file,sha:'fff'}:[{path:'README.md',name:'README.md',type:'file',size:10}];
 case 'branches':return [{name:'main'}];
 case 'issues':return [{title:'Test issue',number:1,user:{login:'test'},comments:0}];
 case 'issue':return {title:'Test issue',id:10,number:p.number,state:'open',user:{login:'test'},comments:0,labels:[],assignees:[]};
 case 'create':return {number:4,id:555}
 case 'events':return window.dl?[{id:'901',repo:{name:user+'/Example'},type:'IssuesEvent',payload:{issue:{number:1}},actor:{login:'other'},created_at:new Date().toISOString()}]:[]
 case 'releases':if(window.noAccess)throw 'http403';return p.repo.endsWith('/Docs')?[]:[{assets:[{download_count:window.dl||1},{download_count:8}],tag_name:'v1.0'},{assets:[{download_count:4}],tag_name:'v0.8'}]
 case 'calendar':return {data:{user:{contributionsCollection:{contributionCalendar:{totalContributions:64,weeks:Array.from({length:53},(_,i)=>({contributionDays:Array.from({length:7},(_,j)=>({date:'2026-10-20',weekday:j,contributionCount:i*j%3,contributionLevel:['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'][(i+j*7)%5===1?1+i*j%4:0]}))}))}}}}}
 case 'profile':return {login:p.login,id:45,name:'Alex Morris',bio:'Designer and developer',company:'Orchid',location:'London',public_repos:2,followers:75,following:17,public_gists:3}
 case 'publicRepos':return ['Atlas','Studio'].map((name,i)=>({name,description:['Personal project dashboard','Photo album for Windows'][i],owner:{login:p.login},language:'Rust',stargazers_count:16-i,forks_count:i}))
 case 'image':return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4////fwAJ+wP9KobjigAAAABJRU5ErkJggg=='
 case 'readmeHtml':return '<img src="https://camo.githubusercontent.com/picture" data-canonical-src="https://example.net/badge">'
 case 'followers':return window.follows||[]
 default:return []
 }
}}}""")
def run():
 with sync_playwright() as w:
  b=w.chromium.launch(channel='chrome',headless=True)
  page=b.new_page(viewport={'width':1580,'height':1030})
  page.set_default_timeout(3000)
  errors=[]
  page.on('pageerror',lambda e:(print('JS ERROR',e),errors.append(e)))
  page.on('dialog',lambda d:d.accept())
  page.route('https://**',lambda r:r.abort())
  mock(page)
  page.goto(BASE)
  csp=json.loads((out.parent/'tauri.conf.json').read_text(encoding='utf-8-sig'))['app']['security']['csp']
  page.evaluate('''policy=>{const m=document.createElement("meta");m.httpEquiv="Content-Security-Policy";m.content=policy;document.head.appendChild(m)}''',csp)
  page.wait_for_timeout(300)
  def snap(k):page.screenshot(path=out/(k+'.png'))
  def click(t): (page.locator('#modal') if page.locator('#modal').is_visible() else page).get_by_role('button',name=t,exact=True).first.click()
  def esc(): page.keyboard.press('Escape')
  def edit(s,t): page.locator(s).fill(t)
  def wait(s):
   try:page.locator(s).first.wait_for()
   except Exception:print(page.locator('#modal').inner_text()[:300], page.evaluate('mockCalls.slice(-3)'));raise
  def assertcall(op):assert page.evaluate('n=>mockCalls.some(([cmd,a])=>cmd==="api"&&a.op===n)',op),op
  snap('login')
  assert page.evaluate('prefs.en')
  click('RU');click('EN');click('RU')
  esc();assert page.locator('.card,#feed,#pins').count()==0
  click('Подключить GitHub');edit('#token','first');click('Подключить')
  wait('.card');assert page.locator('.card').count()==2
  assert 'UnrealEngine' not in page.locator('body').inner_text()
  assert page.locator('.stat strong').nth(1).inner_text()=='7'
  page.wait_for_selector('#splash',state='detached')
  wait('#guide');click('Пропустить')
  assert page.evaluate("read('tourSeen',false)")
  page.evaluate("sessionStorage.hold='yes'")
  page.reload()
  page.wait_for_function('Object.keys(window.pending||{}).length===4')
  wait('#splash:not(.ready)');page.wait_for_timeout(610);snap('loading')
  page.evaluate("Object.entries(pending).filter(([k])=>k.startsWith('releases')).forEach(([,r])=>r())")
  page.wait_for_timeout(150)
  wait('#splash:not(.ready)')
  page.evaluate("sessionStorage.removeItem('hold');Object.values(pending).forEach(r=>r())")
  page.wait_for_selector('#splash',state='detached')
  assert not page.locator('#guide').count()
  assert page.locator('.card .metrics button:first-child').all_text_contents()==['13','0']
  snap('dashboard')
  click('EN');assert page.locator('#title').inner_text()=='Repositories'
  assert page.locator('.card .metrics button:first-child').all_text_contents()==['13','0']
  page.locator('.stat').first.click();assert 'Download ZIP' in page.locator('#panel').inner_text();esc()
  page.locator('.card').last.locator('.metrics button').first.click();wait('#panel .info')
  assert 'Download ZIP' in page.locator('#panel').inner_text();esc()
  click('Settings');page.locator('.tgLabel').click();wait('.manualPair');snap('telegram')
  click('Open Telegram')
  assert page.evaluate("mockCalls.at(-1)[0]==='external' && mockCalls.at(-1)[1].href==='https://t.me/zyngit_agent?start=en_'+'x'.repeat(32)")
  page.evaluate("window.failBrowser=true")
  click('Open Telegram');wait('#botLink')
  assert page.locator('#botLink').input_value()=='https://t.me/zyngit_agent?start=en_'+'x'*32
  page.evaluate("window.failBrowser=false")
  wait('.tgWait')
  page.evaluate("window.started=true")
  page.get_by_role('button',name='Send test').wait_for()
  assert page.evaluate("window.device.active&&!mockCalls.some(([cmd,a])=>cmd==='bridge'&&['pair','activate'].includes(a.action))")
  click('Disconnect this PC');page.evaluate("window.started=false")
  page.locator('.manualPair summary').click()
  edit('#pairCode','123456789ABCDEF0');click('Verify code');click('Confirm and enable')
  click('Send test')
  assert page.evaluate("mockCalls.some(([cmd,a])=>cmd==='bridge'&&a.action==='notify'&&a.payload.title==='Notification test')")
  page.evaluate("callbacks.dismissed({payload:[showing.id,false]})")
  esc();click('RU');click('Настройки');page.locator('.tgLabel').click();click('Отправить тест')
  assert page.evaluate("mockCalls.some(([cmd,a])=>cmd==='bridge'&&a.action==='notify'&&a.payload.title==='Проверка уведомлений')")
  page.evaluate("callbacks.dismissed({payload:[showing.id,false]})")
  click('Приостановить');click('Отключить этот ПК');wait('.manualPair')
  click('Открыть Telegram')
  assert page.evaluate("mockCalls.at(-1)[1].href==='https://t.me/zyngit_agent?start=ru_'+'x'.repeat(32)")
  page.locator('.manualPair summary').click()
  page.locator('#pairCode').evaluate("""el=>{let d=new DataTransfer();d.setData('text/plain','12345678 9ABCDEF0');el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))}""")
  page.get_by_role('button',name='Подтвердить и включить').wait_for()
  assert page.evaluate("!window.device.active && mockCalls.at(-1)[1].payload.code==='123456789ABCDEF0'")
  click('Отключить этот ПК');wait('.manualPair');esc();click('EN')
  page.evaluate("document.getElementById('msg').hidePopover()")
  page.evaluate("""()=>{window.sample='<div align="center"><table><tr><th>Platform</th><th>Release</th></tr><tr><td>Windows</td><td>Stable</td></tr></table></div>'}""")
  page.locator('.card').first.click();wait('#readme table')
  for width in (1580,990):
   page.set_viewport_size({'width':width,'height':850})
   page.wait_for_timeout(230)
   assert page.locator('#readme table').evaluate("""t=>{let a=t.querySelector('th').getBoundingClientRect(),b=t.querySelector('th:last-child').getBoundingClientRect(),c=t.closest('.markdown').getBoundingClientRect();return Math.abs(a.left+b.right-c.left-c.right)<3}""")
  esc();page.set_viewport_size({'width':1580,'height':1030})
  page.evaluate("window.sample='<div align=\"center\">\\n\\n| Platform | Status |\\n|:--|--:|\\n| Windows | Stable |\\n\\n</div>'")
  page.locator('.card').first.click();wait('#readme table')
  assert page.locator('#readme table').evaluate('t=>Math.abs(t.getBoundingClientRect().width-t.closest(".markdown").getBoundingClientRect().width)>30')
  esc();page.evaluate("window.sample=null")
  wait('canvas.weather')
  assert page.evaluate("prefs.weather && prefs.season==='auto'")
  click('Settings');click('Weather Effect');esc()
  assert not page.locator('canvas.weather').count()
  assert page.evaluate("Array.from({length:12},(_,m)=>currentSeason(new Date(2026,m,1)))")==['winter']*2+['spring']*3+['summer']*3+['autumn']*3+['winter']
  assert page.locator('.top .zmark').first.evaluate('el=>el.getBoundingClientRect().width')==33
  assert page.locator('.top .trace').first.evaluate('el=>el.getAnimations().length')>0
  assert page.evaluate("clockTime(new Date(2026,0,1,0,1,2))")=='00:01:02'
  click('Settings');click('AM/PM');assert page.evaluate("clockTime(new Date(2026,0,1,0,1,2))").endswith('AM')
  click('Weather Effect');wait('.season');snap('settings')
  for season in ['Winter','Spring','Summer','Autumn']:
   click(season);wait('canvas[data-season='+season.lower()+']')
   assert page.evaluate('''()=>{const c=document.querySelector('canvas.weather');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n>0)}''')
  click('Winter');esc();page.locator('.card').first.hover(position={'x':220,'y':27});page.wait_for_timeout(180);snap('winter')
  click('Settings');click('Summer');esc();wait('canvas[data-season=summer]');page.wait_for_timeout(300);snap('summer')
  page.locator('.card').last.screenshot(path=out/'summer-card.png')
  page.locator('.top .brand').first.screenshot(path=out/'brand.png')
  click('Settings');click('Weather Effect');assert page.locator('canvas.weather').count()==0
  click('24 h');esc()
  click('Settings');click('Notification sound');click('Run at Windows startup');click('Test notification');esc()
  click('Accounts');click('Connect account');edit('#token','second');click('Connect')
  page.wait_for_timeout(200);assert page.locator('.repo-title').first.inner_text()=='Example'
  page.evaluate("window.follows=[{login:'new',id:45}];window.dl=3;Promise.all([...sessions.values()].map(s=>refresh(s,true)))")
  assert page.evaluate("sessions.get('first').feed.length")>=3
  assert page.evaluate("sessions.get('second').feed.length")>=3
  page.route('https://avatars.githubusercontent.com/**',lambda r:r.fulfill(path=out.parent/'icons/icon.png',content_type='image/png'))
  page.locator('.stat').last.click();wait('.personRow');page.locator('.personRow').first.click();wait('.peopleRepos')
  assert page.locator('.peopleRepos>div').count()==2
  assert 'Alex Morris' in page.locator('.bio').inner_text()
  wait('.heatmap i');assert page.locator('.heatmap i').count()==371; snap('people')
  page.locator('.personRow').first.click();assert not page.locator('.personDetail').first.is_visible();esc()
  page.locator('.card').first.click();wait('#readme h1')
  assert page.locator('#readme script').count()==0
  esc()
  assert page.evaluate("activeFeed().every(x=>!x.repo||!x.repo.startsWith('Other/'))")
  assert page.evaluate("mockCalls.every(([cmd,a])=>!a?.p?.repo?.startsWith('Other/'))")
  page.evaluate("""()=>{window.sample='<p align="center"><img src="https://img.shields.io/badge/rust-blue"><img src="https://example.net/badge"><img src="https://github.com/second/Example/blob/main/assets/mark.png"><picture><source media="(prefers-color-scheme: dark)" srcset="black.png"><img src="white.png"></picture></p>'}""")
  page.route('https://img.shields.io/**',lambda r:r.fulfill(body='<svg xmlns="http://www.w3.org/2000/svg" width="80" height="22"><rect fill="blue" width="80" height="22"/></svg>',content_type='image/svg+xml'))
  page.locator('.card').first.click();wait('#readme img')
  page.wait_for_function("document.querySelector('#readme img').naturalWidth===80")
  assert page.locator('#readme img').nth(1).get_attribute('src').startswith('https://camo.')
  assert page.locator('#readme img').nth(2).get_attribute('data-asset')=='assets/mark.png'
  assert page.locator('#readme img').last.get_attribute('data-asset')=='black.png'
  assert page.locator('#readme img').first.evaluate("el=>getComputedStyle(el).display")=='inline-block'
  esc()
  page.evaluate("tokenUser().rows[0].private=true;window.sample='![Private](assets/private.png)'")
  page.locator('.card').first.click();page.wait_for_function("document.querySelector('#readme img')?.src.startsWith('data:image/')")
  esc();page.evaluate('tokenUser().rows[0].private=false')
  sample='<p align="center"><img src="assets/icon.png" width="80" alt="Logo"></p>\n<h1 align="center">Example</h1>\n<p align="center"><a href="https://example.com/">Documentation</a></p>\n\n## Getting started\n\nRead this first.\n\n1. Open the app.\n2. Choose a project.\n\n![Preview](assets/cover.png)\n'
  page.evaluate("txt=>window.sample=txt",sample)
  page.route('https://raw.githubusercontent.com/**',lambda r:r.fulfill(path=out.parent/'icons/icon.png',content_type='image/png'))
  page.locator('.card').first.click();wait('#readme h1');snap('detail')
  click('Edit README');wait('#rich h1')
  assert page.locator('#rich img').count()==2
  snap('edit')
  click('Source');assert page.locator('#src').input_value()==sample
  click('Visual');page.locator('#rich h2').click();page.keyboard.press('End');page.keyboard.type(' now')
  click('Preview');wait('#preview h2');assert page.locator('#preview h2').inner_text()=='Getting started now'
  click('Source');updated=page.locator('#src').input_value()
  assert updated==sample.replace('started','started now'),repr(updated)
  click('Visual');page.locator('#rich img').first.click()
  edit('#assetWidth','96');click('Apply');click('Source')
  updated=page.locator('#src').input_value()
  assert 'width="96"' in updated and 'src="assets/icon.png"' in updated and 'https://example.com/' in updated,updated
  click('Visual');page.locator('#rich p').filter(has_text='Read this first').click();page.keyboard.press('End');page.keyboard.press('Shift+Home');click('Bold')
  click('Source');updated=page.locator('#src').input_value()
  assert '**Read this first.**' in updated,updated
  click('GitHub preview');wait('#preview h1')
  assert page.locator('#preview script').count()==0
  click('Save to GitHub');assertcall('save')
  assert page.evaluate("mockCalls.find(([cmd,a])=>a?.op==='save')[1].p.body")==updated
  esc()
  page.evaluate("tokenUser().issueCache.clear();window.delay=true")
  page.locator('.overview .stat').nth(3).click();wait('#issueResults .row')
  assert page.locator('#issueResults .row').count()==1
  wait('#issueResults .issueGroup:nth-child(2)');snap('inbox')
  assert page.locator('#issueResults .row').count()==2
  page.locator('#repoFilter').select_option('second/Example')
  assert page.locator('#issueResults .row').count()==1
  edit('#ticketFilter','@sara');assert page.locator('#issueResults .row').count()==0
  edit('#ticketFilter','tables');page.locator('#issueResults .row').first.click();wait('#reply');snap('issue')
  edit('#reply','hello mock');click('Post comment');wait('#reply');assertcall('comment')
  click('Create sub-issue');edit('#ititle','Test');click('Create');wait('#reply');assertcall('attach')
  click('Add existing issue');edit('#existing','3');click('Link');wait('#reply')
  click('Close');wait('#reply');assertcall('update');esc()
  click('RU');assert page.locator('#title').inner_text()=='Репозитории'
  page.evaluate("window.noAccess=true;refresh(tokenUser(),true)")
  assert page.locator('.card .metrics button:first-child').all_text_contents()==['15 *','0 *']
  page.evaluate("window.revoked=true;refresh(tokenUser(),true)")
  assert page.locator('.card,#feed,#pins').count()==0
  esc()
  click('Аккаунты')
  click('Отключить')
  click('Отключить')
  assert page.locator('#token').is_visible()
  assert page.locator('.card,#feed,#pins').count()==0
  page.reload();wait('#token')
  assert page.locator('.card,#feed,#pins').count()==0
  assert not errors
  print('UI OK (mock): startup, Telegram Start and manual, weather, logo, clock, downloads, followers, README images, login, owner filter, editor, settings, i18n, accounts, issues')
  b.close()
if __name__=='__main__':run()
