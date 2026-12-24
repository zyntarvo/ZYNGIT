// A session owns the requests and results. No issue text is persisted.
function issuePage(s, r, page) {
  const key = r.full_name;
  let entry = s.issueCache.get(key);
  if (
    !entry ||
    entry.count !== r.open_issues_count ||
    entry.updated !== r.updated_at ||
    Date.now() - entry.time > 60000
  ) {
    entry = {
      time: Date.now(),
      count: r.open_issues_count,
      updated: r.updated_at,
      pages: new Map(),
    };
    s.issueCache.set(key, entry);
  }
  if (!entry.pages.has(page)) {
    const request = api("issuePage", { repo: key, page }, s.login).catch(
      (e) => {
        entry.pages.delete(page);
        throw e;
      },
    );
    entry.pages.set(page, request);
  }
  return entry.pages.get(page);
}
function allIssues(selected = "", search = "") {
  const s = tokenUser(),
    all = [...s.rows].sort((a, b) => a.name.localeCompare(b.name));
  if (!all.some((r) => r.full_name === selected)) selected = "";
  const results = new Map(),
    failed = new Map();
  const back = () => allIssues(selected, search);
  const id = dlg(
    T("Открытые задачи", "Open issues"),
    `<div class="inboxHead"><div class="flex">
 <select class="field" id="repoFilter" aria-label="${T("Репозиторий", "Repository")}"><option value="">${T("Все репозитории", "All repositories")}</option>${all.map((r) => '<option value="' + esc(r.full_name) + '">' + esc(r.full_name) + "</option>").join("")}</select>
 <input id="ticketFilter" class="field grow" placeholder="${T("Номер, название, автор или репозиторий", "Number, title, author or repository")}">
 ${ib("RefreshCw", T("Обновить", "Refresh"), () => {
   s.issueCache.clear();
   back();
 })}</div>
 <div id="progress" class="muted"></div></div><div id="issueResults"></div>`,
    true,
    null,
    btn(
      T("Создать задачу", "New issue"),
      () =>
        selected
          ? issueForm(findRepo(selected), null, null, back)
          : chooseRepo(),
      "CirclePlus",
      "btn primary",
    ),
  );
  if (id < 0) return;
  const valid = () => id === dialogSeq && s === tokenUser();
  let pending = all.filter((r) => r.open_issues_count !== 0);
  let done = 0,
    total = pending.length;
  function render() {
    if (!valid()) return;
    const q = search.trim().toLowerCase(),
      html = [];
    let count = 0;
    for (const r of all) {
      const name = r.full_name;
      if (selected && selected !== name) continue;
      const items = (results.get(name) || []).filter((x) =>
        [name, issueTitle(x), "@" + (x.user?.login || "")]
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
      if (items.length || failed.has(name)) {
        count += items.length;
        html.push(
          `<section class="box issueGroup"><div class="groupTitle flex">${I("FolderGit2", 17)} <b>${esc(name)}</b> <span class="tally">${items.length}</span></div>${items.map((x) => issueRow(r, x, back)).join("")}${failed.has(name) ? box(errorText(failed.get(name))) : ""}</section>`,
        );
      }
    }
    $("progress").textContent =
      T("Найдено", "Results") +
      " · " +
      count +
      (done < total
        ? "    /    " + T("Загрузка", "Loading") + " " + done + " / " + total
        : "");
    $("issueResults").innerHTML =
      html.join("") ||
      (done === total
        ? empty(T("Нет подходящих задач", "No matching issues"))
        : loadText());
  }
  $("repoFilter").value = selected;
  $("ticketFilter").value = search;
  function prioritize() {
    pending.sort(
      (a, b) =>
        Number(b.full_name === selected) - Number(a.full_name === selected),
    );
  }
  $("repoFilter").onchange = (e) => {
    selected = e.target.value;
    prioritize();
    render();
  };
  $("ticketFilter").oninput = (e) => {
    search = e.target.value;
    render();
  };
  prioritize();
  render();
  async function worker() {
    while (pending.length && valid()) {
      const r = pending.shift(),
        name = r.full_name;
      let page = 1,
        items = [];
      try {
        for (;;) {
          const data = await issuePage(s, r, page++);
          if (!valid()) return;
          items.push(...data.items);
          results.set(
            name,
            items.filter((x) => !x.pull_request),
          );
          if (!data.more) break;
          render();
        }
        if (valid()) updateIssues(r, items, false);
      } catch (e) {
        failed.set(name, e);
      }
      done++;
      render();
    }
  }
  Promise.all(Array.from({ length: Math.min(4, total) }, worker))
    .then(() => {
      if (valid()) updateDash();
    })
    .catch(error);
}
