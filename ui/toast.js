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
  t.innerHTML = `<div class="tbar flex">${brand(21)}<span class="grow cut" id="who"></span><small>${n.en ? "now" : "сейчас"}</small><button id="x" class="ib">${I("X", 15)}</button></div><button id="go" class="contentline flex"><div class="tile" style="--c:var(--${n.color})">${I(n.icon, 22)}</div><div class="grow"><b class="cut" id="title"></b><p class="cut" id="text"></p></div></button><div class="toastact flex"><button id="open" class="flex">${n.en ? "Open" : "Открыть"} ${I("ArrowUpRight", 15)}</button><div class="grow"></div><button id="hide">${n.en ? "Dismiss" : "Скрыть"}</button></div><div class="bar"></div>`;
  for (const k of ["who", "text", "title"]) $(k).textContent = n[k];
  $("x").onclick = $("hide").onclick = () => hide(false);
  $("go").onclick = $("open").onclick = () => hide(true);
  t.onmouseenter = () => clearTimeout(timer);
  t.onmouseleave = () => (timer = setTimeout(() => hide(false), 3500));
  timer = setTimeout(() => hide(false), 9000);
});
