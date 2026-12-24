let timer, active;
function hide(open) {
  if (!active) return;
  clearTimeout(timer);
  let id = active;
  active = null;
  $("toast").hidden = true;
  window.__TAURI__.core.invoke("dismiss", { id, open });
}
window.__TAURI__.event.listen("notice", ({ payload: n }) => {
  clearTimeout(timer);
  active = n.id;
  const t = $("toast");
  t.hidden = false;
  renderNotice(t, n, hide);
  t.onmouseenter = () => clearTimeout(timer);
  t.onmouseleave = () => (timer = setTimeout(() => hide(false), 3500));
  timer = setTimeout(() => hide(false), 9000);
}).then(()=>{if(location.pathname.endsWith("/agent.html")) window.__TAURI__.core.invoke("ready");});
