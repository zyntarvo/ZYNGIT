const actions = new Map();
let aid = 0;
new MutationObserver((list) => {
  for (const m of list)
    for (const node of m.removedNodes)
      if (node.nodeType === 1 && !node.isConnected) {
        actions.delete(+node.dataset.a);
        for (const e of node.querySelectorAll("[data-a]"))
          actions.delete(+e.dataset.a);
      }
}).observe(document.body, { childList: true, subtree: true });
function act(fn) {
  actions.set(++aid, fn);
  return ' data-a="' + aid + '" ';
}
function btn(t, fn, ic = "", cls = "btn") {
  return (
    '<button type="button" class="' +
    cls +
    '" ' +
    act(fn) +
    ">" +
    (ic ? I(ic, 16) : "") +
    esc(t) +
    "</button>"
  );
}
function ib(ic, t, fn, size = 17) {
  return (
    '<button type="button" class="ib" title="' +
    esc(t) +
    '" aria-label="' +
    esc(t) +
    '" ' +
    act(fn) +
    ">" +
    I(ic, size) +
    "</button>"
  );
}
function row(t, sub, fn, ic = "ArrowUpRight") {
  return (
    '<button type="button" class="row flex" ' +
    act(fn) +
    ">" +
    I(ic, 18) +
    '<div class="grow"><b>' +
    esc(t) +
    "</b><small>" +
    esc(sub) +
    "</small></div>" +
    I("ChevronDown", 14) +
    "</button>"
  );
}
const field = (id, label, val = "", type = "text") =>
  `<label class="label">${esc(label)}<input id="${id}" type="${type}" class="field" autocomplete="off" value="${esc(val)}"></label>`;
const box = (text) => '<div class="info">' + esc(text) + "</div>";
const loadText = () => "<p>" + T("Загрузка…", "Loading…") + "</p>";
function msg(t) {
  let m = $("msg");
  m.setAttribute("popover", "manual");
  m.hidden = false;
  m.textContent = t;
  if (!m.matches(":popover-open")) m.showPopover();
  clearTimeout(m.t);
  m.t = setTimeout(() => m.hidePopover(), 4000);
}
function error(e) {
  if ($("modal").open && $("err")) {
    $("err").hidden = false;
    $("err").textContent = errorText(e);
  } else msg(errorText(e));
}
function leave() {
  if (writing) {
    msg(errorText("pending"));
    return false;
  }
  if (
    dirty &&
    !confirm(T("Выйти без сохранения изменений?", "Discard unsaved changes?"))
  )
    return false;
  dirty = false;
  return true;
}
function closeDlg() {
  if (!leave()) return;
  dialogSeq++;
  $("modal").close();
  $("modal").innerHTML = "";
  if (!users.length) $("pop").innerHTML = "";
}
function dlg(title, h, wide = false, back = null, extra = "") {
  if (!leave()) return -1;
  const m = $("modal");
  m.className = wide ? "wide" : "";
  m.innerHTML = `<div class="hd flex">${back ? ib("ArrowRight", T("Назад", "Back"), back) : ""}<h2 class="grow cut" title="${esc(title)}">${esc(title)}</h2>${extra}${ib("X", T("Закрыть окно", "Close dialog"), closeDlg, 19)}</div><div class="pad" id="panel">${h}</div><div id="err" class="msg-error error" hidden></div>`;
  if (back) m.querySelector(".hd svg").style.transform = "rotate(180deg)";
  if (!m.open) m.showModal();
  $("pop").hidden = true;
  return ++dialogSeq;
}
async function panel(title, fn, back, extra = "", wide = true) {
  const id = dlg(title, loadText(), wide, back, extra);
  if (id < 0) return;
  try {
    let html = await fn();
    if (id === dialogSeq) {
      $("panel").innerHTML = html?.markup ?? html;
      html?.mount?.();
    }
  } catch (e) {
    if (id === dialogSeq) {
      $("panel").innerHTML = btn(
        T("Повторить", "Retry"),
        () => panel(title, fn, back, extra, wide),
        "RefreshCw",
      );
      error(e);
    }
  }
}
function pop(b, h) {
  let a = $("pop"),
    r = b.getBoundingClientRect();
  a.hidden = false;
  a.innerHTML = h;
  a.style.left = Math.max(6, r.right - 225) + "px";
  a.style.top =
    (innerHeight - r.bottom < a.offsetHeight + 10
      ? r.top - a.offsetHeight - 4
      : r.bottom + 4) + "px";
}
document.addEventListener("click", async (e) => {
  let b = e.target.closest("[data-a]");
  if (!$("pop").contains(b) || b) $("pop").hidden = true;
  if (e.target.closest("a")) {
    e.preventDefault();
    let href = e.target.closest("a").getAttribute("href");
    if (href && /^https:\/\/github\.com\//i.test(href))
      github(href).catch(error);
    return;
  }
  if (!b || b.disabled) return;
  let fn = actions.get(+b.dataset.a);
  if (!fn) return;
  if ($("err")) $("err").hidden = true;
  let seq = dialogSeq;
  try {
    let result = fn(b);
    if (result?.then) {
      b.disabled = true;
      await result;
    }
  } catch (ex) {
    if (seq === dialogSeq) error(ex);
    else msg(errorText(ex));
  } finally {
    b.disabled = false;
  }
});
$("modal").addEventListener("cancel", (e) => {
  e.preventDefault();
  closeDlg();
});
$("modal").addEventListener("input", (e) => {
  if (e.target.matches("textarea, input.dirty")) dirty = true;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("pop").hidden = true;
  if (e.ctrlKey && e.code === "KeyK" && !$("modal").open) {
    e.preventDefault();
    $("search")?.focus();
  }
  if (e.key === "Enter" && e.target.matches("article.card")) e.target.click();
});
const accname = (s) => s.login;
const pic = (s) =>
  "https://avatars.githubusercontent.com/u/" + Number(s.id) + "?s=96";
function logo(r) {
  const tone = [...r.name].reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,0)%colors.length;
  return '<div class="logo" style="color:'+colors[tone]+';background:'+colors[tone]+'16">'+
    I(r.private?"LockKeyhole":r.fork?"GitFork":"FolderGit2",22)+'</div>';
}
function desc(r) {
  return r.description || r.language || r.full_name;
}
function pin(r) {
  let s = tokenUser(),
    arr = s.pins,
    index = arr.indexOf(r.full_name);
  if (index >= 0) arr.splice(index, 1);
  else arr.push(r.full_name);
  save(current + ".pins", arr);
  updateDash();
}
function mute(r) {
  let arr = tokenUser().muted,
    n = arr.indexOf(r.full_name);
  if (n >= 0) arr.splice(n, 1);
  else arr.push(r.full_name);
  save(current + ".muted", arr);
  syncMonitor();
  renderCards();
}
function switchUser(u) {
  if (!sessions.has(u) || !leave()) return;
  current = u;
  save("current", u);
  query = "";
  filter = "all";
  closeDlg();
  draw();
  if (!tokenUser().last && !tokenUser().busy) void firstLoad([tokenUser()]);
}
function accounts() {
  const hd = T("Аккаунты GitHub", "GitHub accounts");
  dlg(
    hd,
    `<div class="stack">${users
      .map(
        (s) =>
          `<div class="flex"><button class="profile flex grow" ${act(() => switchUser(s.login))}><img src="${pic(s)}"><div class="grow"><b>${esc(accname(s))}</b><small>${esc("@" + s.login)}</small></div>${s.login === current ? I("Check") : ""}</button>${ib(
            "X",
            T("Отключить", "Disconnect"),
            async () => {
              if (
                !confirm(
                  T(
                    "Отключить аккаунт и удалить его токен с этого компьютера?",
                    "Disconnect and remove this token from this computer?",
                  ),
                )
              )
                return;
              await call("forget", { user: s.login });
              sessions.delete(s.login);
              users.splice(users.indexOf(s), 1);
              save("users", users);
              await syncMonitor();
              queue = queue.filter((x) => x.user !== s.login);
              if (!users.length) {
                if (tgDevice?.active) {
                  tgDevice = await telegram("pause").catch(() => null);
                }
                current = null;
                save("current", null);
                closeDlg();
                draw();
                login();
              } else if (s.login === current) switchUser(users[0].login);
              else accounts();
            },
          )}</div>`,
      )
      .join("")}
 ${btn(T("Подключить аккаунт", "Connect account"), login, "UserPlus", "btn primary")}${box(T("Все подключённые аккаунты проверяются в фоне.", "All connected accounts are checked in the background."))}</div>`,
  );
}
function login() {
  let id = dlg(
    T("Подключить GitHub", "Connect GitHub"),
    `<div class="stack">${brand(32)}${tgDevice?.active ? box(T("Уведомления нового аккаунта также получит Telegram ", "Notifications from this account will also go to Telegram ") + tgDevice.label) : ""}<p>${T("Используйте токен с доступом к нужным репозиториям. Для записи нужны разрешения Contents и Issues на чтение и запись.", "Use a token scoped to the repositories you need. To edit, grant read and write access to Contents and Issues.")}</p>${field("token", "Personal access token", "", "password")}
 ${!users.length && !read("tourSeen", false) ? '<small class="loginGuide">' + I("Sparkles", 15) + T("После подключения покажем, как пользоваться ZYNGIT. Тур можно пропустить.", "After you connect, take a quick tour of ZYNGIT or skip it.") + "</small>" : ""}
 ${box(T("Токен хранится в диспетчере учётных данных Windows. Для нескольких аккаунтов добавьте каждый отдельно.", "Tokens are stored in Windows Credential Manager. Add each account separately."))}
 ${btn(
   T("Подключить", "Connect"),
   async () => {
     const el = $("token"),
       token = el.value.trim();
     el.value = "";
     let u = await call("connect", { token }),
       i = users.findIndex((x) => x.login === u.login);
     if (i < 0) users.push(u);
     else users[i] = u;
     save("users", users);
     await loadHistory(session(u),true);
     await syncMonitor();
     if (dialogSeq === id) switchUser(u.login);
     else refresh(sessions.get(u.login));
   },
   "ArrowRight",
   "btn primary full",
 )}${btn(T("Создать токен на GitHub", "Create a token on GitHub"), () => github("https://github.com/settings/personal-access-tokens/new"), "ExternalLink")}</div>`,
    false,
    users.length ? accounts : null,
    btn(
      T("EN", "RU"),
      () => {
        changeLang();
        login();
      },
      "Globe",
    ),
  );
  if (id >= 0) $("token").focus();
}
function setting(k, t, icon) {
  return `<button data-pref="${k}" class="nav full ${(k === "auto" ? auto : prefs[k]) ? "on" : ""}" ${act(
    async (b) => {
      if (k === "auto") {
        auto = await call("startup", { enabled: !auto });
        b.classList.toggle("on", auto);
      } else {
        prefs[k] = !prefs[k];
        await persist();
        b.classList.toggle("on", prefs[k]);
        if (k === "notices" && !prefs[k]) queue = [];
        renderCards();
        if (k === "weather") settings();
      }
    },
  )}>${I(icon)}${t}<span class="switch"></span></button>`;
}
function changeLang() {
  if (!leave()) return;
  prefs.en = !prefs.en;
  persist().catch(error);
  draw();
}
function settings() {
  const id=dlg(T("Настройки", "Settings"), settingsBody());
  if (id>=0 && serviceState.enabled) {
    const previous=serviceState.running;
    monitorCommand("status").then(()=>{
      if(dialogSeq===id && previous!==serviceState.running && $("panel")?.querySelector("[data-service]"))
        $("panel").querySelector("[data-service]").outerHTML=serviceLine();
    }).catch(error)
  }
}
function settingsBody() {
  return `<div class="stack"><div class="flex"><b class="grow">${T("Язык", "Language")}</b>${btn(
    T("English", "RU"),
    () => {
      changeLang();
      settings();
    },
    "Globe",
  )}</div><div>
 ${setting("notices", T("Уведомления ZYNGIT", "ZYNGIT notifications"), "Bell")}
 ${telegramLine()}
 ${serviceLine()}
 ${setting("sound", T("Звук уведомлений", "Notification sound"), "AudioLines")}
 ${setting("keep", T("При закрытии оставлять в трее", "Close to system tray"), "MonitorDown")}
 ${setting("auto", T("Запускать с Windows", "Run at Windows startup"), "Zap")}
 ${setting("motion", T("Анимированные волны", "Animated waves"), "Activity")}
 ${setting("weather", T("Эффект погоды", "Weather Effect"), "Sparkles")}
 ${prefs.weather ? weatherSettings() : ""}
 <div class="optionsLine flex">${I("Clock3", 17)}<b class="grow">${T("Формат времени", "Time format")}</b><div class="seg flex">${[
   false,
   true,
 ]
   .map((v) =>
     btn(
       v ? "AM/PM" : T("24 ч", "24 h"),
       () => {
         prefs.ampm = v;
         persist().catch(error);
         if ($("sync")) syncStatus();
         settings();
       },
       "",
       "btn" + (prefs.ampm === v ? " active" : ""),
     ),
   )
   .join("")}</div></div>
 </div>
 ${btn(T("Пройти тур по ZYNGIT", "Take the ZYNGIT tour"), () => startTour(true), "PanelRightOpen", "btn tourLaunch")}
 ${btn(T("Проверить уведомление", "Test notification"), () => testPopup(), "BellRing", "btn primary full")}${btn(T("Управление аккаунтами", "Manage accounts"), accounts, "Users", "btn manageAccounts")}${btn(T("Выйти из ZYNGIT", "Quit ZYNGIT"), () => call("quit"), "X")}
 <small>${T("Проверка каждые 75 секунд. Скачивания определяются по счётчикам релизов. Возможны задержки GitHub.", "Checks every 75 seconds. Downloads use release asset counters. GitHub events can be delayed.")}</small></div>`;
}
function renderFeed() {
  const el = $("feed");
  if (!el) return;
  const prior=el.querySelector(".timeline");
  const top=prior?.getBoundingClientRect().top || 0;
  const anchor=prior?.scrollTop>0 && [...prior.querySelectorAll(".event")].find(b=>b.getBoundingClientRect().bottom>top);
  const offset=anchor && anchor.getBoundingClientRect().top-top;
  let y = prior?.scrollTop || 0,
    ev = activeFeed();
  el.innerHTML = `<div class="flex feedtitle"><h2>${T("Активность", "Activity")}</h2><span class="pill">${T("Все", "All")}</span><div class="grow"></div>${ev.length ? btn(T("Очистить","Clear"),clearHistory,"","clearFeed") : ""}${ib("SlidersHorizontal", T("Настройки", "Settings"), settings)}</div><div class="timeline" tabindex="0">${
    ev
      .map((e) => {
        let [ic, color] = events[e.type],
          m = Math.floor((Date.now() - e.time) / 60000);
        let tm =
          m < 1
            ? T("сейчас", "now")
            : m < 60
              ? m + T(" мин", "m")
              : m < 1440
                ? Math.floor(m / 60) + T(" ч", "h")
                : date(e.time);
        return `<button class="event" data-entry="${esc(e.user+":"+e.id)}" ${act(() => openEvent(e))}><div class="tile" style="--c:var(--${color})">${I(ic, 17)}</div><div class="evbody"><div class="flex"><b>${eventTitle(e.type)}</b><time>${tm}</time></div><p title="${esc(e.body)}">${esc(e.body || e.repo)}</p><small>${esc("@" + e.user + " • " + (e.repo?.split("/").pop() || ""))}</small></div></button>`;
      })
      .join("") ||
    '<p class="muted">' +
      T(
        "Здесь появятся события всех подключённых аккаунтов.",
        "Activity from connected accounts will appear here.",
      ) +
      "</p>"
  }${nextHistorySession()?btn(T("Показать ещё","Load more"),fetchOlder,"","btn olderFeed"):""}</div>${btn(T("Проверить уведомление", "Test notification"), () => testPopup(), "BellRing")}`;
  const line=el.querySelector(".timeline");
  const same=anchor && [...line.querySelectorAll(".event")].find(b=>b.dataset.entry===anchor.dataset.entry);
  line.scrollTop=same ? same.getBoundingClientRect().top-line.getBoundingClientRect().top-offset : y;
  line.onscroll=()=>{
    if (line.scrollHeight-line.clientHeight-line.scrollTop<200 && nextHistorySession()) fetchOlder();
  };
}
function openEvent(e) {
  if (!sessions.has(e.user) || !leave()) return;
  if (current !== e.user) switchUser(e.user);
  let r = tokenUser().rows.find((x) => x.full_name === e.repo);
  if(!r && e.repo) return msg(T("Репозиторий сейчас недоступен.","This repository is currently unavailable."));
  if (!r) return e.type === "follow" ? followers() : accounts();
  if (e.number && ["issue", "pr", "comment"].includes(e.type))
    return ticket(r, e.number);
  if (e.type === "download" || e.type === "release")
    return records(r, "releases");
  detail(r);
}
function clockTime(t) {
  return new Date(t).toLocaleTimeString("en-US", {
    hour: prefs.ampm ? "numeric" : "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: prefs.ampm ? "h12" : "h23",
  });
}
function syncStatus() {
  let s = tokenUser();
  $("sync").classList.toggle("syncing", s.busy);
  $("light").classList.toggle("statusbad", !!s.errors.length);
  $("status").textContent = s.errors.length
    ? T("Проверьте доступ", "Check access")
    : s.busy
      ? T("Обновление…", "Syncing…")
      : s.last
        ? clockTime(s.last)
        : "GitHub";
  $("status").title = s.errors.map(errorText).join(" • ");
}
function navChange(m) {
  filter = m;
  query = "";
  $("search").value = "";
  updateDash();
  $("cards").scrollTop = 0;
}
function toggleActivity() {
  if (innerWidth <= 1210) {
    $("feed").hidden = false;
    $("feed").classList.toggle("open");
  } else {
    feedOpen = !feedOpen;
    $("feed").hidden = !feedOpen;
    $("content").style.gridTemplateColumns = feedOpen ? "" : "1fr";
  }
}
function draw() {
  stopWeather();
  let s = tokenUser();
  document.documentElement.lang = prefs.en ? "en" : "ru";
  if (!s?.last) {
    $("pop").hidden = true;
    $("pop").innerHTML = "";
    $("app").innerHTML =
      `<header class="top"><div data-tauri-drag-region class="grow">${brand()}</div>${btn(T("EN", "RU"), changeLang, "Globe")}<div class="winctrl flex">${ib("Minus", T("Свернуть", "Minimize"), () => win.minimize())}${ib("Square", T("Развернуть", "Maximize"), () => win.toggleMaximize())}${ib("X", T("Закрыть", "Close"), () => win.close())}</div></header>
    <div class="welcome stack"><img src="gh.svg" width="48" alt="GitHub">${s && !s.errors.length ? loadText() : ""}${s?.errors.length ? box(errorText(s.errors[0])) + btn(T("Повторить", "Retry"), () => firstLoad([s]), "RefreshCw") : ""}${btn(T("Подключить GitHub", "Connect GitHub"), login, "UserPlus", "btn primary")}${users.length ? btn(T("Аккаунты", "Accounts"), accounts, "Users") : ""}</div>`;
    return;
  }
  $("app").innerHTML =
    `<header class="top"><div data-tauri-drag-region>${brand()}</div><label class="search">${I("Search", 17)}<input id="search" value="${esc(query)}" placeholder="${T("Найти репозиторий", "Find a repository")}"><span class="key">Ctrl K</span></label><div class="grow" data-tauri-drag-region></div><div class="tool flex"><span id="light" class="light"></span><button class="synctxt muted" id="status" ${act(() => (s.errors.length ? msg(errorText(s.errors[0])) : refresh(s, true)))}></button><span id="sync">${ib("RefreshCw", T("Обновить", "Refresh"), () => refresh(s, true))}</span><div class="line"></div><button class="pill" ${act(changeLang)}>${T("EN", "RU")}</button>${ib("Bell", T("Уведомления", "Notifications"), settings)}<div class="line"></div></div>
 <div class="winctrl flex">${ib("Minus", T("Свернуть", "Minimize"), () => win.minimize())}${ib("Square", T("Развернуть", "Maximize"), () => win.toggleMaximize(), 14)}${ib(
   "X",
   T("Закрыть", "Close"),
   () => {
     if (prefs.keep || leave()) return win.close();
   },
 )}</div></header>
 <div class="shell"><aside><button class="profile flex" ${act(accounts)}><img src="${pic(s)}"><div class="grow"><b>${esc(accname(s))}</b><small><img src="gh.svg"><span>${esc("@" + s.login)}</span></small></div>${I("ChevronsUpDown", 16)}</button>
 <div class="caption">${T("Рабочая область", "Workspace")}</div><button class="nav active" id="allNav" ${act(() => navChange("all"))}>${I("FolderGit2")}${T("Репозитории", "Repositories")} <span class="pill" id="total"></span></button>
 ${btn(T("Активность", "Activity"), toggleActivity, "Activity", "nav")}${btn(T("Релизы", "Releases"), () => navChange("releases"), "Tag", "nav releaseNav")}${btn(T("Уведомления", "Notifications"), settings, "Bell", "nav")}
 <div class="divider"></div><div class="caption">${T("Закреплено", "Pinned")}</div><div id="pins"></div><div class="space"></div>
 ${btn(T("Аккаунты", "Accounts"), accounts, "Users", "nav")}${btn(T("Настройки", "Settings"), settings, "Settings", "nav")}<div class="divider" style="margin:12px 8px"></div><button class="link" ${act(() => github("https://github.com/" + accname(s)))}><img src="gh.svg" style="width:17px;height:17px"><small>ZYNGIT · 0.5.1</small></button></aside>
 <main><div class="heading flex"><h1 id="title"></h1><span id="count" class="tally"></span><div class="grow"></div>${btn(T("Открыть GitHub", "Open GitHub"), () => github("https://github.com/" + s.login + "?tab=repositories"), "ArrowUpRight")}</div>
 <div class="overview" id="overview"></div><div class="content" id="content" style="${feedOpen ? "" : "grid-template-columns:1fr"}"><section style="min-width:0"><div class="toolbar flex"><div class="tabs"><button id="allTab" ${act(() => navChange("all"))}>${T("Все", "All")} <span id="allcount"></span></button><button id="pinTab" ${act(() => navChange("pin"))}>${I("Pin", 15)}${T("Закреплённые", "Pinned")} <span id="pincount"></span></button></div><div class="grow"></div><div class="sort"><button id="sort" class="btn" ${act(
   (b) =>
     pop(
       b,
       sorts()
         .map((t, i) =>
           btn(
             t,
             () => {
               sorting = i;
               renderCards();
             },
             i === sorting ? "Check" : "ArrowDownWideNarrow",
             "nav",
           ),
         )
         .join(""),
     ),
 )}></button></div><div class="views flex">${ib("LayoutGrid", T("Карточки", "Grid"), () => view(false))}${ib("List", T("Список", "List"), () => view(true))}</div></div><div id="cards"></div></section><section id="feed" class="feed" ${feedOpen ? "" : "hidden"}></section></div></main></div>`;
  $("search").oninput = (e) => {
    query = e.target.value;
    renderCards();
    $("cards").scrollTop = 0;
  };
  updateDash();
}
function view(x) {
  list = x;
  save("list", list);
  renderCards();
}
function sorts() {
  return T(
    ["По обновлению", "По звёздам", "По скачиваниям релизов", "По названию"],
    ["Last updated", "Most stars", "Downloads", "Name"],
  );
}
function statDefs() {
  return [
    [
      "Download",
      "sky",
      T("Скачивания релизов", "Release downloads"),
      "downloads",
    ],
    ["Star", "gold", T("Звёзды", "Stars"), "stargazers_count"],
    ["GitFork", "violet", T("Форки", "Forks"), "forks_count"],
    ["CircleDot", "green", T("Открытые issues", "Open issues"), "issueCount"],
    ["GitPullRequest", "peach", "Pull requests", "pr"],
  ];
}
function updateDash() {
  if (!$("cards")) return;
  let s = tokenUser(),
    rs = s.rows;
  syncStatus();
  $("total").textContent = $("allcount").textContent = rs.length;
  $("overview").innerHTML = [
    ...statDefs().slice(0, 4),
    ["Users", "primary", T("Подписчики", "Followers"), "followers"],
  ]
    .map(([ic, c, t, k], j) => {
      const n =
          j === 4 ? s.followers : rs.reduce((sum, r) => sum + (r[k] || 0), 0),
        partial = j !== 4 && rs.some((r) => r[k] === undefined);
      return `<button class="stat" ${act(() => (j == 4 ? followers() : j == 3 ? allIssues() : summary(j)))}><div class="tile" style="--c:var(--${c})">${I(ic, 22)}</div><div><strong>${partial && n === 0 ? "…" : int(n) + (partial ? "+" : "")}</strong><small class="m-label">${t}</small></div></button>`;
    })
    .join("");
  const pins = s.pins
    .map((k) => rs.find((r) => r.full_name === k))
    .filter(Boolean);
  $("pins").innerHTML = pins
    .map(
      (r) =>
        `<button class="link" ${act(() => detail(r))}>${logo(r)}<span>${esc(r.name)}</span></button>`,
    )
    .join("");
  $("pincount").textContent = pins.length;
  renderCards();
  renderFeed();
}
function downloadLabel(r) {
  return r.downloads == null
    ? r.downloadError
      ? "!"
      : "…"
    : int(r.downloads) + (r.downloadError ? " *" : "");
}
function downloadHint(r) {
  return r.downloadError
    ? errorText(r.downloadError)
    : T(
        "Скачивания файлов релизов. GitHub не показывает число скачиваний Code → Download ZIP.",
        "Release asset downloads. GitHub does not report Code → Download ZIP counts.",
      );
}
function metrics(r) {
  return (
    '<div class="metrics">' +
    statDefs()
      .map(
        ([ic, c, t, k], j) =>
          `<button class="meas" title="${j === 0 ? esc(downloadHint(r)) : t}" style="--c:var(--${c})" ${act(() => metricClick(r, j))}>${I(ic, 16, 1.9)}${j === 0 ? downloadLabel(r) : r[k] == null ? "…" : int(r[k])}${j >= 3 ? "<em>" + (j == 3 ? (r[k] === 1 ? "Issue" : "Issues") : "PR") + "</em>" : ""}</button>`,
      )
      .join("") +
    "</div>"
  );
}
function metricClick(r, j) {
  if (j >= 3) return tickets(r, j === 4);
  records(r, ["releases", "stargazers", "forks"][j]);
}
function renderCards() {
  if (!$("cards")) return;
  let s = tokenUser(),
    el = $("cards"),
    top = el.scrollTop;
  const match = s.rows.filter(
    (r) =>
      r.full_name.toLowerCase().includes(query.toLowerCase().trim()) &&
      (filter === "all" ||
        (filter === "pin" && s.pins.includes(r.full_name)) ||
        (filter === "releases" && r.version)),
  );
  if (sorting)
    match.sort((a, b) =>
      sorting === 1
        ? b.stargazers_count - a.stargazers_count
        : sorting === 2
          ? (b.downloads || 0) - (a.downloads || 0)
          : a.name.localeCompare(b.name),
    );
  $("title").textContent =
    filter === "releases"
      ? T("Релизы", "Releases")
      : T("Репозитории", "Repositories");
  $("count").textContent = match.length;
  $("allNav").classList.toggle("active", filter !== "releases");
  document
    .querySelector(".releaseNav")
    .classList.toggle("active", filter === "releases");
  $("allTab").classList.toggle("active", filter === "all");
  $("pinTab").classList.toggle("active", filter === "pin");
  document
    .querySelectorAll(".views .ib")
    .forEach((x, i) => x.classList.toggle("active", list === !!i));
  $("sort").innerHTML =
    I("ArrowDownWideNarrow", 16) +
    '<span class="label">' +
    sorts()[sorting] +
    "</span>" +
    I("ChevronDown", 14);
  el.className = "cards" + (list ? " list" : "");
  el.innerHTML =
    match
      .map((r, i) => {
        let m = s.muted.includes(r.full_name);
        return `<article class="card" tabindex="0" ${act(() => detail(r))}>${
          list
            ? ""
            : wave(i % colors.length)
                .replaceAll("soft" + (i % colors.length), "softX" + i)
                .replaceAll("mask" + (i % colors.length), "maskX" + i)
                .replaceAll("wm" + (i % colors.length), "wmX" + i)
        }
 <div class="intro flex">${logo(r)}<div class="grow"><b class="repo-title" title="${esc(r.full_name)}">${esc(r.name)}</b><div class="flex sub">${r.private ? I("LockKeyhole", 13) : ""}${r.version ? '<span class="ver cut">' + esc(r.version) + "</span>" : esc(r.owner.login)}<span>·</span>${date(r.updated_at)}</div></div><div class="actions flex">${ib(m || !prefs.notices ? "BellOff" : "Bell", m ? T("Включить", "Unmute") : T("Отключить", "Mute"), () => mute(r), 16)}${ib("Ellipsis", T("Меню", "Actions"), (b) => repoMenu(b, r), 19)}</div></div>
 <p class="desc" title="${esc(desc(r))}">${esc(desc(r))}</p><div class="metadata"><button class="flex cut" ${act(() => files(r))}>${I("GitBranch", 14)}${esc(r.default_branch)}</button><button class="flex" ${act(() => records(r, "commits"))}>${I("GitCommitHorizontal", 16)} ${r.commits ?? T("Коммиты", "Commits")}</button><span></span>${ib("ArrowUpRight", "GitHub", () => github(repoURL(r.full_name)), 15)}</div>${metrics(r)}</article>`;
      })
      .join("") ||
    '<div class="empty">' +
      (s.busy
        ? loadText()
        : s.errors.length
          ? esc(errorText(s.errors[0]))
          : T("Ничего не найдено", "No repositories found")) +
      "</div>";
  el.scrollTop = top;
  startWeather(el);
}
function repoMenu(b, r) {
  pop(
    b,
    [
      [T("Открыть", "Open"), () => detail(r), "PanelRightOpen"],
      [T("Редактор README", "Edit README"), () => edit(r), "CodeXml"],
      [T("Файлы", "Files"), () => files(r), "FolderGit2"],
      [T("Описание и сайт", "About and website"), () => about(r), "Globe"],
      ["Issues", () => tickets(r), "CircleDot"],
      [
        tokenUser().pins.includes(r.full_name)
          ? T("Открепить", "Unpin")
          : T("Закрепить", "Pin"),
        () => pin(r),
        "Pin",
      ],
      [
        T("Открыть GitHub", "Open GitHub"),
        () => github(repoURL(r.full_name)),
        "ExternalLink",
      ],
      [
        T("Проверить звук", "Test notification"),
        () => testPopup(r),
        "BellRing",
      ],
    ]
      .map(([t, fn, ic]) => btn(t, fn, ic, "nav"))
      .join(""),
  );
}
