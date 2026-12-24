"""Exercise a 0.5.0 cursor, reload, scrolling, clear and the next event in an isolated browser."""
from ui import BASE, mock, sync_playwright

with sync_playwright() as driver:
    browser=driver.chromium.launch(channel="chrome",headless=True)
    page=browser.new_page(viewport={"width":1450,"height":930})
    page.set_default_timeout(10000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(e))
    page.route("https://**",lambda r:r.abort())
    mock(page)
    page.add_init_script("""(()=>{
      localStorage.setItem("zg.users",JSON.stringify([{id:42,login:'sam'}]));
      localStorage.setItem("zg.tourSeen","true");
      const base=window.__TAURI__.core.invoke;
      const old=Array.from({length:266},(_,i)=>String(300-i));
      const time=Number(sessionStorage.start || (sessionStorage.start=Date.now()-10000));
      const state=JSON.parse(sessionStorage.historyFixture||'{"rows":[],"cutoff":0}');
      window.__TAURI__.core.invoke=async(cmd,a)=>{
        if(cmd==='monitor'){
          if(a.action==='resume'&&!state.checkpoint)
            return {enabled:true,running:true,snapshots:{sam:{sources:{received:old,'repo:sam/Example':old},seen:old}}};
          return {enabled:false,running:false};
        }
        if(cmd==='activity'){
          const {action,rows,before,checkpoint}=a.request;
          if(action==='load'){
            const start=before?.[1]||0;
            return {...state,rows:state.rows.slice(start,start+100),next:state.rows.length>start+100?[state.rows[start+99].time,start+100]:null};
          }
          if(action==='save'){
            for(const row of rows)if(!state.rows.some(r=>r.id===row.id)&&row.time>state.cutoff)state.rows.push(row);
            state.rows.sort((a,b)=>b.time-a.time);
            if(checkpoint)state.checkpoint=checkpoint;
          }
          if(action==='clear'){state.rows=[];state.cutoff=Date.now()}
          sessionStorage.historyFixture=JSON.stringify(state);
          return state.cutoff;
        }
        if(cmd==='api'&&['received','events'].includes(a.op)){
          const list=old.map((id,i)=>({id,repo:{name:'sam/Example'},actor:{login:'guest'},type:'IssuesEvent',payload:{issue:{number:300-i}},created_at:new Date(time-i*1000).toISOString()}));
          if(window.nextEvent)list.unshift({...list[0],id:'301',created_at:new Date().toISOString(),payload:{issue:{number:301}}});
          return list;
        }
        return base(cmd,a);
      };
    })()""")
    def ready():
        page.wait_for_function("tokenUser()?.last && !tokenUser().busy")
        page.wait_for_selector("#splash",state="detached")
    page.goto(BASE)
    ready()
    rows=page.locator("#feed .event")
    assert rows.count()==266 and not page.evaluate("showing")
    assert page.evaluate("JSON.parse(sessionStorage.historyFixture).rows.length")==266
    page.reload()
    ready()
    assert rows.count()==100
    for target in (200,266):
        page.locator("#feed .timeline").evaluate("el=>el.scrollTop=el.scrollHeight")
        page.wait_for_function("(n)=>document.querySelectorAll('#feed .event').length===n",arg=target)
    assert '#35' in rows.last.inner_text()
    page.once('dialog',lambda d:d.dismiss())
    page.locator('.clearFeed').click()
    assert rows.count()==266
    page.once('dialog',lambda d:d.accept())
    page.locator('.clearFeed').click()
    page.wait_for_function("activeFeed().length===0")
    page.reload()
    ready()
    assert rows.count()==0
    page.evaluate("window.nextEvent=true;refresh(tokenUser(),true)")
    assert rows.count()==1 and '#301' in rows.first.inner_text()
    page.reload()
    ready()
    assert rows.count()==1 and not page.evaluate('showing')
    assert not errors,errors
    browser.close()
    print("Activity OK: cursor recovery, 266 rows, scroll, cancel, clear, reload, one fresh event")
