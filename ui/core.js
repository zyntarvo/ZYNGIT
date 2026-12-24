"use strict";
const ta = window.__TAURI__,
  call = (cmd, args = {}) => ta.core.invoke(cmd, args),
  win = ta.window.getCurrentWindow();
const colors = [
  "#bc8afa",
  "#48d6ed",
  "#ff708f",
  "#6bafff",
  "#3ddaa9",
  "#f1a352",
  "#728aff",
];
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const read = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem("zg." + k)) ?? d;
    } catch {
      return d;
    }
  },
  save = (k, x) => localStorage.setItem("zg." + k, JSON.stringify(x));
const prefs = {
    en: true,
    sound: true,
    keep: true,
    notices: true,
    motion: true,
    weather: true,
    season: "auto",
    ampm: false,
    ...read("prefs", {}),
  },
  users = read("users", []);
const T = (ru, en) => (prefs.en ? en : ru),
  lang = () => T("ru-RU", "en-US"),
  int = (n) => Number(n).toLocaleString(lang()),
  date = (x) =>
    x
      ? new Date(x).toLocaleDateString(lang(), {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "—";
const errorText = (e) => {
  const err = {
    history: T("Не удалось обновить историю активности на этом ПК.", "Could not update the local activity history."),
    monitor: T("Не удалось обновить сервис. Проверьте права и повторите.", "Could not update the notification service. Check permissions and retry."),
    monitor_path: T("Используйте более короткий путь к папке программы.", "Move the app to a shorter folder path."),
    monitor_missing: T("Распакуйте ZYNGIT-Monitor.exe рядом с ZYNGIT.exe.", "Extract ZYNGIT-Monitor.exe next to ZYNGIT.exe."),
    browser: T(
      "Windows не удалось открыть браузер.",
      "Windows couldn't open your browser.",
    ),
    pending: T(
      "Дождитесь завершения записи.",
      "Please wait for the current write to finish.",
    ),
    token: T(
      "Нужен действующий токен GitHub.",
      "Connect a valid GitHub token.",
    ),
    vault: T("Ошибка хранилища Windows.", "Windows Credential Manager error."),
    network: T(
      "Нет связи с GitHub. Проверьте сеть.",
      "Cannot reach GitHub. Check your connection.",
    ),
    limit: T(
      "Достигнут лимит запросов GitHub.",
      "GitHub API rate limit reached.",
    ),
    http401: T(
      "Токен недействителен. Подключите аккаунт заново.",
      "Token expired or invalid. Reconnect this account.",
    ),
    http403: T(
      "Недостаточно прав или действует ограничение GitHub.",
      "Check token permissions or GitHub restrictions.",
    ),
    http404: T(
      "Объект не найден или нет доступа.",
      "Not found or access denied.",
    ),
    http409: T(
      "Конфликт. Проверьте новую версию файла на GitHub.",
      "Conflict. Check the new file version on GitHub.",
    ),
    http422: T(
      "GitHub отклонил данные. Проверьте поля и текущую версию.",
      "GitHub rejected the request. Check fields and file version.",
    ),
    binary: T(
      "Для редактора нужен текст UTF-8 до 1 МБ.",
      "The editor supports UTF-8 text up to 1 MB.",
    ),
    invalid: T(
      "Проверьте имя, адрес или путь.",
      "Check the name, URL or path.",
    ),
    startup: T(
      "Не удалось прочитать или изменить автозагрузку.",
      "Could not access startup settings.",
    ),
    noaccess: T(
      "Токен не даёт доступа к репозиторию.",
      "Repository access is unavailable.",
    ),
  };
  return (
    err[String(e)] ||
    T("Ошибка операции", "Request failed") + " · " + String(e).slice(0, 115)
  );
};
const sessions = new Map(),
  tokenUser = () => sessions.get(current);
let current = read("current", users[0]?.login || null),
  filter = "all",
  sorting = 0,
  list = read("list", false),
  query = "",
  generation = 0,
  dialogSeq = 0,
  dirty = false,
  auto = false,
  feedOpen = true;
if (!users.some((u) => u.login === current)) current = users[0]?.login || null;
function session(u) {
  const s = {
    ...u,
    rows: [],
    feed: [], feedIds:new Set(), unsaved:[], more:null, cutoff:0, historyGeneration:0,
    busy: false,
    round: 0,
    errors: [],
    seen: new Set(),
    started: Date.now(),
    sources: new Map(),
    pins: read(u.login + ".pins", []),
    muted: read(u.login + ".muted", []),
    metrics: new Map(),
    issueCache: new Map(),
  };
  sessions.set(u.login, s);
  return s;
}
users.forEach(session);
const events = {
  star: ["Star", "gold", "Новая звезда", "New star"],
  fork: ["GitFork", "violet", "Новый форк", "New fork"],
  download: [
    "Download",
    "sky",
    "Скачивания файлов релиза",
    "Release downloads",
  ],
  follow: ["UserPlus", "green", "Новый подписчик", "New follower"],
  issue: ["CircleDot", "green", "Задача", "Issue"],
  comment: ["MessageSquareText", "sky", "Комментарий", "Comment"],
  pr: ["GitPullRequest", "violet", "Pull request", "Pull request"],
  release: ["Tag", "primary", "Релиз", "Release"],
  push: ["GitCommitHorizontal", "primary", "Новые коммиты", "New commits"],
  update: ["Activity", "primary", "Изменения", "Update"],
  test: ["BellRing", "primary", "Проверка уведомлений", "Notification test"],
};
const eventTitle = (k) => events[k][prefs.en ? 3 : 2];
let writing = false;
async function api(op, p = {}, user = current) {
  if (!sessions.has(user)) throw "token";
  const write = [
    "save",
    "create",
    "attach",
    "detach",
    "update",
    "comment",
    "editComment",
    "about",
    "react",
  ].includes(op);
  if (!write) return call("api", { op, p, user });
  if (writing) throw "pending";
  writing = true;
  const panel = $("panel");
  if (panel) panel.inert = true;
  try {
    const result = await call("api", { op, p, user });
    sessions.get(user)?.issueCache.delete(p.repo);
    return result;
  } finally {
    writing = false;
    if (panel) panel.inert = false;
  }
}
const listAPI = (op, p = {}, u = current) => api(op, { all: true, ...p }, u);
function github(href) {
  return call("external", { href });
}
const repoURL = (repo, path = "") => "https://github.com/" + repo + path;
let queue = [],
  showing = null,
  watchdog;
function enqueue(e, test = false) {
  if (!test && (!prefs.notices || sessions.get(e.user)?.muted.includes(e.repo)))
    return;
  if (queue.length > 60) queue.shift();
  queue.push(e);
  pump();
}
async function pump() {
  if (showing || !queue.length) return;
  let e = (showing = queue.shift()),
    [icon, color] = events[e.type];
  clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    showing = null;
    pump();
  }, 30000);
  try {
    const notice = {
      id: e.id,
      en: prefs.en,
      icon,
      color,
      who: "@" + e.user,
      title: eventTitle(e.type),
      text: [e.body, e.repo?.split("/").pop()].filter(Boolean).join(" · "),
    };
    await call("popup", { data: notice, sound: prefs.sound });
    void mirrorNotice({ ...notice, test: e.type === "test" });
  } catch {
    showing = null;
    clearTimeout(watchdog);
    pump();
  }
}
function record(
  s,
  type,
  repo,
  body = "",
  number = null,
  announce = true,
  when = Date.now(),
  key = null,
) {
  if (sessions.get(s.login) !== s) return;
  let e = {
    user: s.login,
    id: key || crypto.randomUUID(),
    type,
    repo,
    body,
    number,
    time: Number.isFinite(when) ? when : Date.now(),
  };
  if (!key && s.pollFrom && s.pollFrom<=s.cutoff) return;
  if (rememberActivity(s,e) && announce) enqueue(e);
}
function fresh(s, source, list, fn) {
  let prev = s.sources.get(source),
    seen = prev || new Set();
  for (let e of [...list].reverse()) {
    const id = String(e.id);
    if (!seen.has(id)) fn(e, !!prev);
    seen.add(id);
  }
  s.sources.set(source,source === "followers" ? new Set(list.map(e=>String(e.id))) : new Set([...seen].slice(-500)));
}
async function metricsFor(s, r, release) {
  let user = s.login,
    repo = r.full_name,
    old = s.metrics.get(repo) || {};
  try {
    if (r.open_issues_count === 0) {
      r.pr = 0;
      r.issueCount = 0;
    } else if (old.open !== r.open_issues_count || s.round % 6 === 0) {
      if (r.open_issues_count <= 100) {
        const { items, more } = await issuePage(s, r, 1);
        if (!more) {
          r.pr = items.filter((i) => i.pull_request).length;
          r.issueCount = items.length - r.pr;
        }
      }
      if (r.open_issues_count > 100 || r.pr == null) {
        const count = await api("pullCount", { repo }, user);
        r.pr = count ?? (await listAPI("pulls", { repo }, user)).length;
        r.issueCount = Math.max(0, r.open_issues_count - r.pr);
      }
    } else {
      r.pr = old.pr;
      r.issueCount = old.issueCount;
    }
  } catch (e) {
    s.errors.push(e);
  }
  let loaded = old.loaded || false;
  if (release) {
    try {
      const versions = await listAPI("releases", { repo }, user);
      const downloads = versions.reduce(
        (n, v) => n + v.assets.reduce((sum, a) => sum + a.download_count, 0),
        0,
      );
      loaded = true;
      r.version = versions[0]?.tag_name;
      r.downloads = downloads;
      r.downloadError = null;
      if (old.loaded && downloads > old.downloads)
        record(s, "download", repo, "+" + int(downloads - old.downloads));
      if (old.loaded && r.version && old.version !== r.version)
        record(s, "release", repo, r.version);
    } catch (e) {
      r.downloadError = e;
      s.errors.push(e);
    }
  }
  s.metrics.set(repo, {
    open: r.issueCount == null ? undefined : r.open_issues_count,
    pr: r.pr,
    issueCount: r.issueCount,
    loaded,
    downloadError: r.downloadError,
    downloads: r.downloads,
    version: r.version,
  });
}
async function refresh(s, manual = false) {
  if (!s || s.busy) return;
  let user = s.login;
  s.busy = true;
  s.errors = [];
  s.round++;
  s.pollFrom = Date.now();
  if (user === current && $("sync")) syncStatus();
  try {
    let rows = (await listAPI("repos", {}, user)).filter(
      (r) =>
        r.owner?.login?.toLowerCase() === user.toLowerCase() &&
        r.full_name.split("/")[0].toLowerCase() === user.toLowerCase(),
    );
    if (sessions.get(user) !== s) return;
    const owned = new Set(rows.map((r) => r.full_name));
    queue = queue.filter(
      (e) => e.user !== user || !e.repo || owned.has(e.repo),
    );
    for (const name of s.issueCache.keys())
      if (!owned.has(name)) s.issueCache.delete(name);
    if (sessions.get(user) !== s) return;
    let old = s.previous || new Map(s.rows.map((r) => [r.full_name, r]));
    delete s.previous;
    for (const r of rows) {
      let prev = old.get(r.full_name);
      if (prev) {
        for (let [key, kind] of [
          ["stargazers_count", "star"],
          ["forks_count", "fork"],
        ]) {
          let diff = r[key] - prev[key];
          if (diff > 0) record(s, kind, r.full_name, "+" + diff);
        }
        if (r.pushed_at && r.pushed_at !== prev.pushed_at)
          record(s, "push", r.full_name, r.default_branch);
      }
      Object.assign(r, s.metrics.get(r.full_name) || {});
      if (!r.open_issues_count) {
        r.issueCount = 0;
        r.pr = 0;
      }
    }
    s.rows = rows;
    s.last = Date.now();
    if (user === current) {
      if (!$("cards")) draw();
      else updateDash();
    }
    const soft = async (fn, required = true) => {
      try {
        await fn();
      } catch (e) {
        if (required || e === "limit" || e === "http401") s.errors.push(e);
      }
    };
    stage(s, T("Загружаем активность", "Loading activity"));
    let allNames = new Set(rows.map((r) => r.full_name));
    await soft(async () => {
      let people = await listAPI("followers", {}, user);
      s.followers = people.length;
      fresh(s, "followers", people, (e, live) => {
        if (live) record(s, "follow", "", "@" + e.login);
      });
    });
    let covered = new Set();
    function onEvent(e, live, recover=false) {
      if (s.seen.has(String(e.id)) && !recover) return;
      s.seen.add(String(e.id));
      if (s.seen.size > 4000) s.seen.delete(s.seen.values().next().value);
      let name = e.repo?.name;
      if (!allNames.has(name)) return;
      let k =
        {
          WatchEvent: "star",
          ForkEvent: "fork",
          PushEvent: "push",
          ReleaseEvent: "release",
          PullRequestEvent: "pr",
          IssuesEvent: "issue",
          IssueCommentEvent: "comment",
          CommitCommentEvent: "comment",
          PullRequestReviewCommentEvent: "comment",
        }[e.type] || "update";
      let num =
        e.payload?.issue?.number ||
        e.payload?.pull_request?.number ||
        e.payload?.number;
      if (live && ["star", "fork", "push", "release"].includes(k)) return;
      if (!live && s.cutoff && !(Date.parse(e.created_at)>s.cutoff)) return;
      if (num) covered.add(name + "/" + num);
      record(
        s,
        k,
        name,
        "@" + e.actor.login + (num ? " · #" + num : ""),
        num,
        live,
        Date.parse(e.created_at),
        "event:"+e.id,
      );
    }
    await soft(async () => {
      const list = await api("received", {}, user);
      fresh(s, "received", list, onEvent);
      if (s.importKnown) for(const e of list) onEvent(e,false,true);
    });
    // Include unwatched repositories in a bounded round robin.
    let cursor = s.eventCursor || 0;
    const targets = Array.from(
      { length: Math.min(rows.length, 12) },
      (_, i) => rows[(cursor + i) % rows.length],
    );
    s.eventCursor = rows.length ? (cursor + targets.length) % rows.length : 0;
    async function pollRepo() {
      while (
        targets.length &&
        sessions.get(user) === s &&
        !s.errors.includes("limit")
      ) {
        const repo = targets.shift().full_name;
        await soft(async () => {
          const changes = await api("events", { repo }, user);
          fresh(s, "repo:" + repo, changes, (e, live) =>
            onEvent(e, live || Date.parse(e.created_at) > s.started),
          );
          if(s.importKnown) for (const e of changes) onEvent(e,false,true);
        }, false);
      }
    }
    async function activity() {
      await Promise.all([pollRepo(), pollRepo(), pollRepo()]);
      await soft(async () => {
        const notes = (await api("notifications", {}, user)).map((n) => ({
          ...n,
          id: n.id + "@" + n.updated_at,
        }));
        const note = (e, live) => {
          let repo = e.repository.full_name,
            num = Number(e.subject.url?.split("/").pop()) || null;
          if (
            (!live && s.cutoff && !(Date.parse(e.updated_at)>s.cutoff)) ||
            !allNames.has(repo) ||
            covered.has(repo + "/" + num) ||
            e.subject.type === "Release"
          )
            return;
          let type =
            e.subject.type === "PullRequest"
              ? "pr"
              : e.subject.type === "Issue"
                ? e.subject.latest_comment_url
                  ? "comment"
                  : "issue"
                : "update";
          record(
            s,
            type,
            repo,
            e.subject.title,
            num,
            live,
            Date.parse(e.updated_at),
            "note:"+e.id,
          );
        };
        fresh(s,"notes",notes,note);
        if(s.importKnown) for(const e of notes) note(e,false);
      });
    }
    let len = rows.length,
      start = s.cursor || 0,
      batch =
        rows.length <= 30
          ? manual || s.round % 3 === 1
            ? len
            : 0
          : Math.min(25, len);
    const pending = rows.filter((r, i) => {
      r.checkRelease =
        manual ||
        !s.metrics.has(r.full_name) ||
        r.downloads === undefined ||
        (i - start + len) % len < batch;
      return (
        r.checkRelease ||
        (r.open_issues_count &&
          (!Number.isFinite(r.issueCount) ||
            r.open !== r.open_issues_count ||
            s.round % 6 === 0))
      );
    });
    s.cursor = len ? (start + batch) % len : 0;
    const total = pending.length;
    let done = 0;
    async function worker() {
      while (
        pending.length &&
        sessions.get(user) === s &&
        !s.errors.includes("limit")
      ) {
        let r = pending.shift();
        await soft(() => metricsFor(s, r, r.checkRelease));
        stage(
          s,
          T("Скачивания и задачи", "Downloads and issues") +
            "  ·  " +
            ++done +
            " / " +
            total,
        );
      }
    }
    await Promise.all([activity(), worker(), worker(), worker()]);
    stage(s, T("Завершаем синхронизацию", "Finishing sync"));
  } catch (e) {
    s.errors.push(e);
    if (sessions.get(user) === s && ["http401", "token"].includes(e)) {
      queue = queue.filter((e) => e.user !== user);
      s.rows = [];
      s.last = null;
      s.issueCache.clear();
      s.metrics.clear();
      if (current === user) {
        if (dirty || writing) {
          draw();
          error(e);
          return;
        }
        dialogSeq++;
        $("modal").close();
        $("modal").innerHTML = "";
        draw();
        login();
        error(e);
      }
    }
  } finally {
    if (s.last && sessions.get(user) === s) {
      await saveHistory(s,true);
      s.importKnown=false;
    }
    s.busy = false;
    if (s.last && sessions.get(user) === s) await syncMonitor(s);
    if (user === current && sessions.get(user) === s) {
      if ($("cards")) updateDash();
      else draw();
    } else renderFeed();
  }
}
function activeFeed() {
  const oldest=nextHistorySession()?.more[0] || 0;
  return users
    .flatMap((u) => sessions.get(u.login)?.feed || [])
    .filter(e=>e.time>=oldest)
    .sort((a, b) => b.time - a.time);
}
function testPopup(r) {
  enqueue(
    {
      id: crypto.randomUUID(),
      user: current,
      repo: r?.full_name || "",
      type: "test",
      body: "ZYNGIT",
    },
    true,
  );
}
function persist() {
  save("prefs", prefs);
  syncMonitor();
  document.body.classList.toggle("calm", !prefs.motion);
  return call("preferences", { keep: prefs.keep, en: prefs.en });
}
