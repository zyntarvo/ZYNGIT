"""Exercise the desktop handoff with simulated IPC and no Windows registration."""
from ui import mock, BASE, out, sync_playwright

with sync_playwright() as driver:
    browser = driver.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width": 1400, "height": 910})
    page.set_default_timeout(10000)
    page.route("https://**", lambda r:r.abort())
    errors=[]
    page.on("pageerror",lambda e: errors.append(e))
    mock(page)
    page.goto(BASE)
    page.wait_for_selector("#token")
    page.evaluate("""()=>{
        save('users',[{login:'sam',id:2},{login:'max',id:3}]);
        save('tourSeen',true);
    }""")
    page.add_init_script("""window.dl=Number(sessionStorage.dl||1);window.device={active:true,label:'Example chat'};""")
    # The first init script already registered the desktop mock. Wrap it before app code runs.
    page.add_init_script("""(()=>{
      const prev=window.__TAURI__.core.invoke;
      window.__TAURI__.core.invoke=async(cmd,a)=>{
        // Keep this case focused on a single change in the release counter.
        if(cmd==='api' && a.op==='events')return [];
        if(cmd==='api' && a.op==='releases' && a.user==='max')return [];
        if(cmd!=='monitor')return prev(cmd,a);
        window.mockCalls.push([cmd,a]);
        if(a.action==='install'&&window.missing)throw 'monitor_missing';
        if(a.action==='remove')delete sessionStorage.agent;
        if(a.action==='install'||(a.action==='sync'&&sessionStorage.agent))
           sessionStorage.agent=JSON.stringify({...JSON.parse(sessionStorage.agent||'{}'),...a.snapshots});
        return {enabled:!!sessionStorage.agent,running:!!sessionStorage.agent,
          snapshots:JSON.parse(sessionStorage.agent||'{}')};
      };
    })()""")
    page.reload()
    page.wait_for_selector("#splash",state="detached")
    page.wait_for_selector(".card")
    page.wait_for_function("!Array.from(sessions.values()).some(s=>s.busy)")
    def click(name):
        page.get_by_role("button",name=name,exact=True).first.click()
    def service():
        page.locator('#modal [data-service]').click()
    # Real event path while the optional agent is absent. No network or real chat.
    page.evaluate("dl=2;refresh(tokenUser(),true)")
    page.wait_for_function("mockCalls.some(([k,a])=>k==='bridge'&&a.action==='notify'&&a.payload.title==='Release downloads')")
    assert page.evaluate("!serviceState.enabled && mockCalls.some(([k,a])=>k==='popup'&&a.data.title==='Release downloads')")
    page.evaluate("queue=[];callbacks.dismissed({payload:[showing.id,false]});mockCalls.length=0")
    click("Settings")
    service()
    page.evaluate("missing=true")
    click("Install as service")
    page.wait_for_selector("#err:not([hidden])")
    assert "ZYNGIT-Monitor.exe" in page.locator("#err").inner_text()
    page.evaluate("missing=false")
    click("Install as service")
    page.wait_for_selector(".serviceList")
    assert "Windows and Telegram" in page.locator("#panel").inner_text()
    assert page.evaluate("""()=>{
       const {config,snapshots}=mockCalls.filter(([k,a])=>k==='monitor'&&a.action==='install').at(-1)[1];
       return Object.keys(config.accounts).length===2 && snapshots.sam.repos['sam/Example'].downloads===14 &&
        !JSON.stringify(snapshots).includes('description')&&!JSON.stringify(config).includes('token');
    }""")
    page.screenshot(path=out/'service-en.png')
    click("Quit and test after 5 seconds")
    assert page.evaluate("mockCalls.at(-1)[0]==='quit'&&mockCalls.at(-2)[1].action==='test'")
    page.evaluate("sessionStorage.dl=2")
    page.reload()
    page.wait_for_function("serviceState.running&&Array.from(sessions.values()).every(s=>s.last&&!s.busy)")
    assert not page.evaluate("mockCalls.some(([cmd])=>cmd==='popup')")
    page.evaluate("dl=4;refresh(tokenUser(),true)")
    page.wait_for_function("mockCalls.some(([k,a])=>k==='bridge'&&a.action==='notify')")
    assert page.evaluate("JSON.parse(sessionStorage.agent).sam.repos['sam/Example'].downloads===16")
    page.wait_for_selector("#splash",state="detached")
    click("RU")
    click("Настройки")
    service()
    page.screenshot(path=out/'service-ru.png')
    click("Остановить и удалить сервис")
    assert page.evaluate("!serviceState.enabled&&!sessionStorage.agent")
    assert not errors,errors
    print("Service UI OK: install, missing binary, replay, both channels, two accounts, uninstall, EN/RU")
    browser.close()
