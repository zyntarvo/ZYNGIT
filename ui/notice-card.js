function renderNotice(t, n, onAction) {
  const part = (key) => t.querySelector('[data-notice="' + key + '"]');
  t.innerHTML = `<div class="tbar flex">${brand(21)}<span class="grow cut" data-notice="who"></span><small>${n.en ? "now" : "сейчас"}</small><button data-notice="x" class="ib">${I("X", 15)}</button></div><button data-notice="go" class="contentline flex"><div class="tile" style="--c:var(--${n.color})">${I(n.icon, 22)}</div><div class="grow"><b class="cut" data-notice="title"></b><p class="cut" data-notice="text"></p></div></button><div class="toastact flex"><button data-notice="open" class="flex">${n.en ? "Open" : "Открыть"} ${I("ArrowUpRight", 15)}</button><div class="grow"></div><button data-notice="hide">${n.en ? "Dismiss" : "Скрыть"}</button></div><div class="bar"></div>`;
  for (const k of ["who", "text", "title"]) part(k).textContent = n[k];
  part("x").onclick = part("hide").onclick = () => onAction(false);
  part("go").onclick = part("open").onclick = () => onAction(true);
}
