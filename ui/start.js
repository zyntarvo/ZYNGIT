function tick() {
  for (const s of sessions.values()) refresh(s);
}
let loading = null;
function startSplash() {
  if (loading || !tokenUser()) return;
  const layer = document.createElement("div");
  layer.id = "splash";
  layer.innerHTML = `<div class="splashDrag" data-tauri-drag-region></div>
  <div class="splashCtrl flex winctrl">${ib("Minus", T("Свернуть", "Minimize"), () => win.minimize())}${ib("Square", T("Развернуть", "Maximize"), () => win.toggleMaximize(), 14)}${ib("X", T("Закрыть", "Close"), () => win.close())}</div><div class="splashCore">
    <div class="splashIcon">${brand(67, false)}</div>
    <strong>ZYN<span>GIT</span></strong>
    <div class="loadTrack"><div></div></div>
    <div role="status" id="loadStage"></div>
    <button class="link" id="loadSkip" hidden>${T("Открыть, пока идёт загрузка", "Continue while loading")}</button>
  </div>`;
  document.body.append(layer);
  loading = layer;
  $("app").inert = true;
  $("loadSkip").onclick = () => stopSplash(layer);
  layer.timer = setTimeout(() => {
    if (loading === layer) $("loadSkip").hidden = false;
  }, 18000);
  stage(tokenUser(), T("Загружаем репозитории", "Loading repositories"));
  return layer;
}
function stage(s, text) {
  if (loading && tokenUser() === s) $("loadStage").textContent = text;
}
function stopSplash(layer) {
  if (!layer || loading !== layer) return;
  loading = null;
  clearTimeout(layer.timer);
  $("app").inert = false;
  layer.classList.add("ready");
  setTimeout(() => {
    layer.remove();
    offerTour();
  }, 470);
}
async function firstLoad(list) {
  const veil = startSplash();
  try {
    await Promise.allSettled(list.map((s) => refresh(s)));
  } finally {
    stopSplash(veil);
  }
}
async function init() {
  draw();
  const veil = startSplash();
  try {
    await ta.event.listen("dismissed", ({ payload: [id, open] }) => {
      if (showing?.id !== id) return;
      let e = showing;
      clearTimeout(watchdog);
      showing = null;
      if (open) {
        if (e.type === "test" && !e.repo) settings();
        else openEvent(e);
      }
      setTimeout(pump, 220);
    });
    await ta.event.listen("tick", tick);
    persist().catch(error);
    try {
      auto = await call("startup", { enabled: null });
    } catch {
      auto = false;
    }
    tgDevice = await telegram("status").catch(() => null);
    await monitorCommand("resume").catch(error);
    await Promise.all([...sessions.values()].map(s=>loadHistory(s,true)));
    renderFeed();
    if (!users.length) login();
    await Promise.allSettled([...sessions.values()].map((s) => refresh(s)));
  } finally {
    stopSplash(veil);
  }
}
init().catch(error);
