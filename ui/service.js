// Only counters, cursors and notification preferences cross the process boundary.
let serviceState = { enabled: false, running: false };
let serviceChain = Promise.resolve();
function snapshotOf(s) {
  const repos = Object.fromEntries(s.rows.map((r) => [r.full_name, {
    stars: r.stargazers_count ?? 0, forks: r.forks_count ?? 0,
    pushed: r.pushed_at || "", downloads: r.downloads ?? null,
    version: r.version ?? null,
  }]));
  return {
    repos, seen: Array.from(s.seen, String),
    sources: Object.fromEntries([...s.sources].map(([name, ids]) => [name, [...ids]])),
    cursor: s.cursor || 0, event_cursor: s.eventCursor || 0, round: s.round,
  };
}
function restoreCursor(s, saved) {
  if (!saved || s.last) return;
  s.previous = new Map();
  for (const [full_name, r] of Object.entries(saved.repos || {})) {
    s.previous.set(full_name, {stargazers_count:r.stars, forks_count:r.forks, pushed_at:r.pushed||null});
    if (r.downloads != null) s.metrics.set(full_name,{loaded:true, downloads:r.downloads,version:r.version || undefined});
  }
  s.sources = new Map(Object.entries(saved.sources || {}).map(([name,ids])=>[name,new Set(ids)]));
  s.seen = new Set(saved.seen || []);
  s.cursor = saved.cursor || 0;
  s.eventCursor = saved.event_cursor || 0;
}
function monitorCommand(action, one) {
  const invoke = async () => {
    if (action === "sync" && !serviceState.enabled) return;
    const config = { en:prefs.en, notices:prefs.notices, sound:prefs.sound,
      ids:Object.fromEntries([...sessions].map(([u,s])=>[u,s.id])),
      accounts:Object.fromEntries([...sessions].map(([u,s])=>[u,[...s.muted]])) };
    let snapshots = null;
    if (action === "install" || action === "sync") {
      const list = one ? [one] : [...sessions.values()];
      snapshots = Object.fromEntries(list.filter(s=>sessions.get(s.login)===s && s.last && !s.busy).map(s=>[s.login,snapshotOf(s)]));
    }
    if(action==="test") config.accounts = {[current]:[...tokenUser().muted]};
    const result = await call("monitor", {action,config,snapshots});
    if (!result) return;
    serviceState={enabled: result.enabled,running: result.running};
    if (action === "resume")
      for (const [user,s] of sessions) restoreCursor(s,result.snapshots?.[user]);
  };
  const task = serviceChain.then(invoke);
  serviceChain = task.catch(()=>{});
  return task;
}
function syncMonitor(s) {
  if(serviceState.enabled) return monitorCommand("sync",s).catch(()=>{serviceState.running=false;msg(errorText("monitor"))});
}
function serviceLine() {
  const label = !serviceState.enabled ? T("Установить как сервис","Install as service") :
    serviceState.running ? T("Сервис уведомлений","Notification service") : T("Проверить сервис","Check service");
  return `<button data-service class="nav full" ${act(serviceDialog)}>${I("Activity")} ${label}<span class="serviceState ${serviceState.running?"live":""}">${serviceState.running?T("Готов","Ready"):serviceState.enabled?T("Остановлен","Stopped"):T("Выкл.","Off")}</span>${I("ArrowRight",15)}</button>`;
}
function serviceDialog() {
  dlg(T("Сервис уведомлений","Notification service"), serviceBody(), false, settings);
}
function serviceBody(preview = false) {
  const {enabled,running}=preview ? {enabled:true,running:true} : serviceState;
  const notices = preview || prefs.notices;
  const forwarding = preview || tgDevice?.active;
  const description=T("После полного выхода из ZYNGIT отдельный агент проверяет GitHub каждые 75 секунд. Окно и значок в трее не нужны.","After you quit ZYNGIT, a separate agent checks GitHub every 75 seconds. No window or tray icon is needed.");
  const test=async()=>{
    await monitorCommand("test");
    await call("quit");
  };
  const change=async(action)=>{
    await monitorCommand(action);
    serviceDialog();
  };
  return `<div class="stack">
  <div class="serviceHero"><div class="flex">${I("Activity",23)}<b class="grow">${running?T("Готов к работе","Ready to run after exit"):enabled?T("Агент остановлен","Agent stopped"):T("Уведомления без трея","Alerts without the tray")}</b></div>
   <p>${description}</p>
  </div>
  <div class="serviceList">
  <div>${I("Users")}<span>${T("Все подключённые аккаунты","All connected accounts")}</span><strong>${users.length}</strong></div>
  <div>${I("Bell")}<span>${T("Уведомления","Notifications")}</span>${notices?T("Вкл.","On"):T("Выкл.","Off")}</div>
  <div>${I("Send")}<span>Telegram</span>${forwarding?T("Подключён","Connected"):T("Выкл.","Off")}</div>
  </div>
  <small>${T("Агент запускается при входе в вашу учётную запись Windows. Во сне, после выхода из Windows или на выключенном ПК проверок нет. Токены остаются в диспетчере учётных данных.","The agent starts at Windows sign-in for your user only. Checks stop during sleep, after sign-out or when the PC is off. Tokens stay in Windows Credential Manager.")}</small>
  ${auto||prefs.keep?box(T("Чтобы убрать значок, выберите «Выйти из ZYNGIT». Настройки трея и автозапуска приложения меняются отдельно.","Choose Quit ZYNGIT to remove the tray icon. Tray and dashboard startup settings are independent.")):""}
  ${!notices?box(T("Включите уведомления ZYNGIT в настройках для получения оповещений.","Enable ZYNGIT notifications in Settings to receive alerts.")):""}
  ${!running?btn(enabled?T("Перезапустить сервис","Restart service"):T("Установить как сервис","Install as service"),()=>change("install"),"Zap","btn primary full"):""}
  ${running && notices ? btn(T("Выйти и проверить через 5 секунд","Quit and test after 5 seconds"),test,"BellRing","btn primary full"):""}
  ${running && notices ? "<small>"+(forwarding?T("Проверка закроет ZYNGIT и отправит тест в Windows и Telegram.","The test closes ZYNGIT and sends a sample alert to Windows and Telegram."):T("Проверка закроет ZYNGIT и покажет уведомление в Windows.","The test closes ZYNGIT and shows a Windows popup."))+"</small>":""}
  ${enabled?btn(T("Остановить и удалить сервис","Stop and uninstall service"),()=>change("remove"),"X","btn full"):""}
  ${btn(T("Вернуться в настройки","Back to settings"),settings,"ArrowRight","btn full")}
  </div>`;
}
