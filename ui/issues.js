const issueTitle = (x) => "#" + x.number + "  " + x.title;
const issueKey = (x) => (x.pull_request ? "GitPullRequest" : "CircleDot");
function findRepo(full) {
  return tokenUser().rows.find(
    (r) => r.full_name.toLowerCase() === full.toLowerCase(),
  );
}
function updateIssues(r, items, redraw = true) {
  let x = findRepo(r.full_name);
  if (!x) return;
  x.pr = items.filter((i) => i.pull_request).length;
  x.issueCount = items.length - x.pr;
  x.open_issues_count = items.length;
  let m = tokenUser().metrics.get(x.full_name);
  if (m) {
    m.open = items.length;
    m.pr = x.pr;
    m.issueCount = x.issueCount;
  }
  if (redraw) updateDash();
}
function issueRow(r, x, back) {
  return row(
    issueTitle(x),
    [
      r.full_name,
      "@" + (x.user?.login || "GitHub"),
      date(x.updated_at || x.created_at),
      x.comments + " " + T("комм.", "comments"),
    ].join(" · "),
    () => ticket(r, x.number, back),
    issueKey(x),
  );
}
function chooseRepo() {
  dlg(
    T("Выберите репозиторий", "Choose a repository"),
    tokenUser()
      .rows.map((r) =>
        row(
          r.full_name,
          "",
          () => issueForm(r, null, null, allIssues),
          "FolderGit2",
        ),
      )
      .join(""),
    true,
    allIssues,
  );
}
function tickets(r, pr = false, state = "open") {
  const u = current;
  const reload = () => tickets(r, pr, state);
  panel(
    r.name + " / " + (pr ? "Pull requests" : "Issues"),
    async () => {
      let items = [];
      if (state === "open") {
        const s = tokenUser();
        let page = 1;
        for (;;) {
          const data = await issuePage(s, r, page++);
          if (s !== tokenUser()) return "";
          items.push(...data.items);
          if (!data.more) break;
        }
      } else items = await listAPI("issues", { repo: r.full_name, state });
      if (state === "open" && u === current) updateIssues(r, items);
      let filtered = items.filter((x) => !!x.pull_request === pr);
      return `<div class="stack"><div class="flex wrap">${["open", "closed"].map((s, i) => btn(i ? T("Закрытые", "Closed") : T("Открытые", "Open"), () => tickets(r, pr, s), i ? "CircleCheck" : "CircleDot", "btn " + (state === s ? "active" : ""))).join("")}<input class="field grow" id="issueSearch" placeholder="${T("Поиск по номеру или названию", "Search number or title")}">${pr ? btn(T("Сравнить ветки", "Compare branches"), () => urlFor(r, "/compare"), "ExternalLink") : btn(T("Создать задачу", "New issue"), () => issueForm(r, null, null, reload), "CirclePlus", "btn primary")}</div><div class="box" id="issueRows">${filtered.map((x) => issueRow(r, x, reload)).join("") || empty()}</div></div>`;
    },
    () => detail(r),
    gitExtra(r, pr ? "/pulls" : "/issues"),
  );
}
document.addEventListener("input", (e) => {
  if (e.target.id === "issueSearch")
    document
      .querySelectorAll("#issueRows .row")
      .forEach(
        (el) =>
          (el.hidden = !el.innerText
            .toLowerCase()
            .includes(e.target.value.toLowerCase())),
      );
});
function issueForm(r, x, parent, back) {
  let title = x
      ? T("Изменить", "Edit")
      : parent
        ? T("Создать подзадачу", "Create sub-issue")
        : T("Создать задачу", "New issue"),
    repo = r.full_name,
    created = null,
    id;
  async function submit() {
    let data = {
      repo,
      title: $("ititle").value.trim(),
      body: $("ibody").value,
    };
    if (!data.title) throw "invalid";
    if (!created) {
      if (x) {
        await api("update", { ...data, number: x.number });
        if (id !== dialogSeq) return;
        dirty = false;
        back();
        return;
      }
      created = await api("create", data);
      if (id !== dialogSeq) return;
    }
    if (parent) {
      try {
        await api("attach", { repo, number: parent.number, id: created.id });
      } catch (e) {
        $("ititle").readOnly = true;
        $("ibody").readOnly = true;
        $("created").innerHTML = box(
          T(
            "Задача уже создана. Повторите только привязку",
            "Issue created. Retry linking only",
          ) +
            " · #" +
            created.number,
        );
        $("submitIssue").textContent = T("Повторить привязку", "Retry link");
        dirty = false;
        throw e;
      }
    }
    if (id !== dialogSeq) return;
    dirty = false;
    let active = findRepo(repo);
    if (active) {
      active.issueCount = (active.issueCount || 0) + 1;
      active.open_issues_count++;
      updateDash();
    }
    if (parent) back();
    else ticket(r, created.number, back);
  }
  id = dlg(
    title,
    `<div class="stack"><b>${itemTitle(r)} ${parent ? " / #" + parent.number : ""}</b><div id="created"></div><input id="ititle" class="field dirty" placeholder="${T("Заголовок", "Title")}" value="${esc(x?.title)}"><textarea id="ibody" style="height:32vh" placeholder="Markdown">${esc(x?.body)}</textarea><div id="iproof"></div><div class="flex">${btn(T("Предпросмотр", "Preview"), () => ($("iproof").innerHTML = renderMD($("ibody").value, r)), "Eye")}<div class="grow"></div><button class="btn primary" id="submitIssue" ${act(submit)}>${x ? T("Сохранить", "Save") : T("Создать", "Create")}</button></div></div>`,
    true,
    back,
  );
}
function attach(r, x, back) {
  const repo = r.full_name;
  panel(
    T("Добавить существующую задачу", "Add existing issue"),
    async () => {
      const items = await listAPI("issues", { repo });
      async function add(number) {
        if (!Number.isInteger(number) || number < 1 || number === x.number)
          throw "invalid";
        const seq = dialogSeq;
        const sub = await api("issue", { repo, number });
        if (dialogSeq !== seq) return;
        if (sub.pull_request) throw "invalid";
        if (
          !confirm(
            T("Добавить подзадачу?", "Link this sub-issue?") +
              "\n" +
              issueTitle(sub),
          )
        )
          return;
        await api("attach", { repo, number: x.number, id: sub.id });
        back();
      }
      return `<div class="stack"><b>${esc(issueTitle(x))}</b><div class="flex"><input class="field" type="number" min="1" id="existing" placeholder="${T("Номер задачи", "Issue number")}">${btn(T("Добавить", "Link"), () => add(Number($("existing").value)), "CirclePlus")}</div><div class="box">${
        items
          .filter((a) => !a.pull_request && a.number !== x.number)
          .map((a) =>
            row(issueTitle(a), repo, () => add(a.number), "CircleDot"),
          )
          .join("") || empty()
      }</div></div>`;
    },
    back,
  );
}
function properties(r, x, back) {
  const names = (t) =>
    t
      .split(",")
      .map((y) => y.trim())
      .filter(Boolean);
  dlg(
    T("Метки и исполнители", "Labels and assignees"),
    `<div class="stack">${field("labels", T("Метки через запятую", "Comma-separated labels"), x.labels.map((k) => k.name).join(", "))}${field("assignees", T("Логины через запятую", "Comma-separated usernames"), x.assignees.map((k) => k.login).join(", "))}${btn(
      T("Сохранить", "Save"),
      async () => {
        await api("update", {
          repo: r.full_name,
          number: x.number,
          labels: names($("labels").value),
          assignees: names($("assignees").value),
        });
        dirty = false;
        back();
      },
      "Check",
      "btn primary",
    )}</div>`,
    false,
    back,
  );
  document
    .querySelectorAll("#panel input")
    .forEach((e) => e.classList.add("dirty"));
}
function editComment(r, c, back) {
  dlg(
    T("Изменить комментарий", "Edit comment"),
    `<div class="stack"><textarea id="cbody" style="height:30vh">${esc(c.body)}</textarea>${btn(
      T("Сохранить", "Save"),
      async () => {
        let body = $("cbody").value;
        if (!body.trim()) throw "invalid";
        await api("editComment", { repo: r.full_name, id: c.id, body });
        dirty = false;
        back();
      },
      "Check",
      "btn primary",
    )}</div>`,
    true,
    back,
  );
}
function ticket(r, number, back = () => tickets(r)) {
  let repo = r.full_name,
    p = { repo, number },
    reload = () => ticket(r, number, back);
  panel(
    repo + "  /  #" + number,
    async () => {
      const u = current;
      let x = await api("issue", p, u);
      if (current !== u) return "";
      let pr = !!x.pull_request,
        open = x.state === "open";
      let [comments, subs] = await Promise.all([
        listAPI("comments", p),
        pr ? [] : listAPI("children", p).catch(() => null),
      ]);
      async function toggle() {
        if (!leave()) return;
        await api("update", { ...p, state: open ? "closed" : "open" });
        let live = findRepo(repo);
        if (live) {
          let k = pr ? "pr" : "issueCount";
          live[k] = Math.max(0, (live[k] || 0) + (open ? -1 : 1));
          live.open_issues_count = Math.max(
            0,
            live.open_issues_count + (open ? -1 : 1),
          );
          updateDash();
        }
        reload();
      }
      async function comment() {
        let body = $("reply").value;
        if (!body.trim()) throw "invalid";
        await api("comment", { ...p, body });
        dirty = false;
        reload();
        msg(T("Комментарий отправлен", "Comment posted"));
      }
      let action = (q) =>
        btn(q ? "👍" : "❤️", async () => {
          await api("react", { ...p, reaction: q ? "+1" : "heart" });
          msg(T("Реакция добавлена", "Reaction added"));
        });
      return `<div class="stack"><div class="flex wrap"><span class="pill" style="color:var(--${open ? "green" : "violet"})">${open ? T("Открыто", "Open") : T("Закрыто", "Closed")}</span><h2 class="grow">${esc(x.title)}</h2>${btn(T("Изменить", "Edit"), () => issueForm(r, x, null, reload), "CodeXml")}${btn(open ? T("Закрыть", "Close") : T("Переоткрыть", "Reopen"), toggle, "CircleCheck")}</div>
 <div class="flex wrap">${btn(T("Метки и исполнители", "Labels and assignees"), () => properties(r, x, reload), "Tag")}${(x.labels || []).map((k) => '<span class="pill">' + esc(k.name) + "</span>").join("")}${(x.assignees || []).map((k) => "<small>@" + esc(k.login) + "</small>").join("")}</div>
 <div class="box stack"><b>@${esc(x.user?.login)} · ${date(x.created_at)}</b>${renderMD(x.body || "", r)}<div class="flex wrap">${action(true)}${action(false)}${pr ? "" : btn(T("Создать подзадачу", "Create sub-issue"), () => issueForm(r, null, x, reload), "CirclePlus") + btn(T("Добавить существующую", "Add existing issue"), () => attach(r, x, reload), "ListTree")}</div>
 ${
   subs === null
     ? empty(T("Список подзадач недоступен", "Sub-issues unavailable"))
     : subs
         .map(
           (z) =>
             `<div class="flex"><div class="grow">${issueRow(findRepo(z.repository_url?.split("/repos/")[1] || repo) || r, z, reload)}</div>${ib(
               "X",
               T("Отвязать", "Unlink"),
               async () => {
                 if (confirm(T("Отвязать подзадачу?", "Unlink sub-issue?"))) {
                   await api("detach", { ...p, id: z.id });
                   reload();
                 }
               },
             )}</div>`,
         )
         .join("")
 }</div>
 ${comments.map((c) => `<div class="box stack"><div class="flex"><b class="grow">@${esc(c.user?.login)} · ${date(c.created_at)}</b>${c.user?.login === current ? btn(T("Изменить", "Edit"), () => editComment(r, c, reload)) : ""}</div>${renderMD(c.body, r)}</div>`).join("")}
 <div class="box stack"><textarea id="reply" placeholder="${T("Ответить в GitHub · Markdown", "Reply on GitHub · Markdown")}"></textarea><div id="replyPreview" hidden></div><div class="flex">${btn(
   T("Предпросмотр", "Preview"),
   () => {
     $("replyPreview").hidden = false;
     $("replyPreview").innerHTML = renderMD($("reply").value, r);
   },
   "Eye",
 )}<div class="grow"></div>${btn(T("Отправить комментарий", "Post comment"), comment, "Send", "btn primary")}</div></div></div>`;
    },
    back,
    gitExtra(r, "/issues/" + number),
  );
}
