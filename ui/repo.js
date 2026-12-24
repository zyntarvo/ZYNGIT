function urlFor(r, tail = "") {
  return github(repoURL(r.full_name, tail));
}
function itemTitle(r) {
  return esc(r.full_name);
}
function empty(t = T("Здесь пока ничего нет.", "Nothing here yet.")) {
  return '<p class="muted">' + esc(t) + "</p>";
}
function renderMD(
  body,
  r,
  file = "",
  branch = r.default_branch,
  html = false,
  editing = false,
) {
  let safe = DOMPurify.sanitize(html ? body : marked.parse(body || ""), {
    RETURN_DOM_FRAGMENT: true,
    USE_PROFILES: { html: true },
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: [
      "form",
      "input",
      "video",
      "audio",

      "iframe",
      "style",
      "button",
      "select",
      "textarea",
      "dialog",
      "object",
      "embed",
      "meta",
      "base",
      "link",
    ],
    FORBID_ATTR: [
      "style",
      "id",
      "name",
      "class",

      "autofocus",
      "tabindex",
      "target",
      "contenteditable",
      "formaction",
      "popover",
      "is",
      "slot",
      "background",
    ],
  });
  for (const picture of safe.querySelectorAll("picture")) {
    const sources = [...picture.querySelectorAll("source[srcset]")],
      image = picture.querySelector("img");
    const chosen =
      sources.find((el) => /prefers-color-scheme:\s*dark/i.test(el.media)) ||
      sources.find((el) => !el.media);
    if (image && chosen && !editing)
      image.setAttribute(
        "src",
        chosen.getAttribute("srcset").trim().split(/\s/)[0],
      );
  }
  safe.querySelectorAll("source").forEach((el) => el.remove());
  safe
    .querySelectorAll("[srcset]")
    .forEach((el) => el.removeAttribute("srcset"));
  for (let el of safe.querySelectorAll("img,a")) {
    let key = el.tagName === "IMG" ? "src" : "href",
      src = el.getAttribute(key);
    el.removeAttribute(key);
    if (!src) continue;
    try {
      let base =
        (key === "src"
          ? "https://raw.githubusercontent.com/" + r.full_name + "/"
          : "https://github.com/" + r.full_name + "/blob/") +
        branch +
        "/" +
        file;
      let url = new URL(src, base);
      if (key === "src") {
        if (src.startsWith("/") && !src.startsWith("//"))
          url = new URL(
            "https://raw.githubusercontent.com/" +
              r.full_name +
              "/" +
              branch +
              src,
          );
        if (
          url.hostname === "github.com" &&
          /^\/[^/]+\/[^/]+\/(blob|raw)\//.test(url.pathname)
        ) {
          url.hostname = "raw.githubusercontent.com";
          url.pathname = url.pathname.replace(
            /^((?:\/[^/]+){2})\/(blob|raw)\//,
            "$1/",
          );
        }
      }
      if (url.protocol !== "https:" || url.username || url.password) continue;
      if (editing) el.dataset.original = src;
      if (key === "src") {
        const allowed = [
          "img.shields.io",
          "shields.io",
          "badgen.net",
          "i.ytimg.com",
          "img.youtube.com",
          "objects.githubusercontent.com",
          "github.githubassets.com",
          "avatars.githubusercontent.com",
          "raw.githubusercontent.com",
          "github.com",
          "user-images.githubusercontent.com",
          "camo.githubusercontent.com",
          "private-user-images.githubusercontent.com",
        ];
        if (!allowed.includes(url.hostname) || url.port) {
          if (!editing && file) el.dataset.proxy = url.href;
          continue;
        }
        const prefix = "/" + r.full_name + "/" + branch + "/";
        if (
          url.hostname === "raw.githubusercontent.com" &&
          decodeURIComponent(url.pathname).startsWith(prefix)
        ) {
          el.dataset.asset = decodeURIComponent(url.pathname).slice(
            prefix.length,
          );
          el.dataset.repo = r.full_name;
          el.dataset.ref = branch;
          if (r.private) {
            el.dataset.offline = "1";
            continue;
          }
        }
        el.loading = "lazy";
        el.referrerPolicy = "no-referrer";
      } else if (url.hostname !== "github.com") {
        if (!editing) el.title = url.href;
        continue;
      }
      el.setAttribute(key, url.href);
    } catch {}
  }
  const root = document.createElement("div");
  root.className = "markdown";
  root.appendChild(safe);
  return root.outerHTML;
}
function gitExtra(r, tail = "") {
  return ib("ExternalLink", "GitHub", () => urlFor(r, tail));
}
function repoTabs(r) {
  let items = [
    ["README", () => edit(r), "CodeXml"],
    [T("Файлы", "Files"), () => files(r), "FolderGit2"],
    ["Issues", () => tickets(r), "CircleDot"],
    ["Pull requests", () => tickets(r, true), "GitPullRequest"],
    [
      T("Коммиты", "Commits"),
      () => records(r, "commits"),
      "GitCommitHorizontal",
    ],
    [T("Релизы", "Releases"), () => records(r, "releases"), "Tag"],
    [T("Описание", "About"), () => about(r), "Globe"],
  ];
  return (
    '<div class="flex wrap">' +
    items.map(([t, f, i]) => btn(t, f, i)).join("") +
    "</div>"
  );
}
function detail(r) {
  let id = dlg(
    r.full_name,
    `<div class="stack"><div class="flex">${logo(r)}<div class="grow"><b>${esc(r.name)}</b><small class="flex">${I("GitBranch", 13)}${esc(r.default_branch)} · ${date(r.updated_at)} · ${r.private ? T("Приватный", "Private") : T("Публичный", "Public")}</small></div>${btn(T("Редактировать", "Edit README"), () => edit(r), "CodeXml", "btn primary")}</div><p>${esc(desc(r))}</p>${metrics(r)}${repoTabs(r)}<div id="readme" class="mdframe">${loadText()}</div></div>`,
    true,
    null,
    gitExtra(r),
  );
  if (id < 0) return;
  api("readme", { repo: r.full_name, branch: r.default_branch })
    .then((f) => {
      if (dialogSeq === id) {
        const host = $("readme");
        host.innerHTML = renderMD(f.text, r, f.path);
        fixExternalImages(host, r);
      }
    })
    .catch((e) => {
      if (dialogSeq === id)
        $("readme").innerHTML =
          e === "http404"
            ? btn(
                T("Создать README", "Create README"),
                () => edit(r, "README.md", r.default_branch, true),
                "CirclePlus",
              )
            : empty(errorText(e));
    });
}
function about(r) {
  dlg(
    T("Описание репозитория", "Repository details"),
    `<div class="stack"><b>${itemTitle(r)}</b>${field("description", T("Описание", "Description"), r.description ?? desc(r))}${field("homepage", T("Адрес сайта", "Homepage"), r.homepage || "")}${btn(
      T("Сохранить на GitHub", "Save to GitHub"),
      async () => {
        let p = {
          repo: r.full_name,
          description: $("description").value,
          homepage: $("homepage").value,
        };
        if (p.homepage && !/^https?:\/\//i.test(p.homepage)) throw "invalid";
        await api("about", p);
        Object.assign(r, p);
        const actual = findRepo(r.full_name);
        if (actual) Object.assign(actual, p);
        dirty = false;
        detail(r);
        renderCards();
        msg(T("Сохранено", "Saved"));
      },
      "Check",
      "btn primary",
    )}</div>`,
    false,
    () => detail(r),
  );
  document
    .querySelectorAll("#panel input")
    .forEach((e) => e.classList.add("dirty"));
}
function releaseHelp() {
  return box(
    T(
      "Здесь учитываются скачивания файлов, прикреплённых к релизам. GitHub не предоставляет число скачиваний исходного кода через Code → Download ZIP.",
      "Counts include files attached to releases. GitHub does not provide counts for source archives downloaded via Code → Download ZIP.",
    ),
  );
}
function summary(j) {
  let [ic, c, t, k] = statDefs()[j],
    s = tokenUser();
  dlg(
    t,
    `<div class="stack">${j === 0 ? releaseHelp() : ""}<div class="box">${[
      ...s.rows,
    ]
      .sort((a, b) => (b[k] || 0) - (a[k] || 0))
      .map((r) =>
        row(
          r.full_name,
          j === 0
            ? downloadLabel(r) +
                (r.downloadError ? " · " + errorText(r.downloadError) : "")
            : (r[k] ?? "…"),
          () => metricClick(r, j),
          ic,
        ),
      )
      .join("")}</div></div>`,
    true,
  );
}
function records(r, k) {
  let t = {
    releases: T("Релизы", "Releases"),
    commits: T("Коммиты", "Commits"),
    forks: T("Форки", "Forks"),
    stargazers: T("Звёзды", "Stars"),
  }[k];
  panel(
    r.name + "  /  " + t,
    async () => {
      const d = await listAPI(k, { repo: r.full_name, all: k !== "commits" });
      if (!d.length)
        return k === "releases"
          ? releaseHelp() +
              empty(T("Нет опубликованных релизов", "No published releases"))
          : empty();
      if (k === "releases")
        return (
          '<div class="stack">' +
          releaseHelp() +
          d
            .map(
              (x) =>
                `<div class="box stack"><div class="flex"><h2 class="grow">${esc(x.name || x.tag_name)}</h2>${btn(x.tag_name, () => urlFor(r, "/releases/tag/" + encodeURIComponent(x.tag_name)), "ExternalLink")}</div><small>${date(x.published_at)}</small>${x.assets.map((a) => row(a.name, int(a.download_count) + " · " + T("скачиваний", "downloads"), () => urlFor(r, "/releases/tag/" + encodeURIComponent(x.tag_name)), "Download")).join("")}${renderMD(x.body, r)}</div>`,
            )
            .join("") +
          "</div>"
        );
      return (
        (k === "commits" && d.length === 100
          ? box(T("Последние 100 коммитов", "Latest 100 commits"))
          : "") +
        d
          .map((x) =>
            k === "commits"
              ? commitRow(r,x)
              : row(
                  x.full_name || x.login,
                  date(x.updated_at),
                  () =>
                    github("https://github.com/" + (x.full_name || x.login)),
                  k === "forks" ? "GitFork" : "Star",
                ),
          )
          .join("")
      );
    },
    () => detail(r),
    gitExtra(r, "/" + k),
  );
}
function files(r, dir = "", branch = r.default_branch, branches) {
  let repo = r.full_name,
    up = () =>
      dir
        ? files(r, dir.split("/").slice(0, -1).join("/"), branch, branches)
        : detail(r);
  panel(
    r.name + " / " + dir,
    async () => {
      const [items, bs] = await Promise.all([
        api("contents", { repo, file: dir, branch }).catch((e) => {
          if (e === "http404" && !dir) return [];
          throw e;
        }),
        branches ||
          listAPI("branches", { repo }).catch(() => [{ name: branch }]),
      ]);
      branches = bs;
      const h = `<div class="flex wrap">${I("GitBranch")}<select class="field control" id="branches">${bs.map((x) => "<option " + (x.name === branch ? "selected" : "") + ">" + esc(x.name) + "</option>").join("")}</select><div class="grow"></div>${btn(T("Новый файл", "New file"), () => edit(r, dir ? dir + "/" : "", branch, true, () => files(r, dir, branch, bs)), "CirclePlus")}</div>`;
      return (
        '<div class="stack">' +
        h +
        '<div class="box">' +
        (Array.isArray(items)
          ? items
              .sort(
                (a, b) =>
                  (a.type === "dir" ? 0 : 1) - (b.type === "dir" ? 0 : 1),
              )
              .map((f) =>
                row(
                  f.name,
                  f.type === "dir" ? "" : int(f.size) + " B",
                  () =>
                    f.type === "dir"
                      ? files(r, f.path, branch, bs)
                      : edit(r, f.path, branch, false, () =>
                          files(r, dir, branch, bs),
                        ),
                  f.type === "dir" ? "FolderGit2" : "CodeXml",
                ),
              )
              .join("") || empty()
          : empty()) +
        "</div></div>"
      );
    },
    up,
    gitExtra(r),
  );
  $("modal").onchange = (e) => {
    if (e.target.id === "branches") files(r, "", e.target.value, branches);
  };
}
function edit(
  r,
  file = null,
  branch = r.default_branch,
  create = false,
  back = () => detail(r),
) {
  let repo = r.full_name;
  panel(
    T("Редактор", "Editor") + " · " + r.name,
    async () => {
      let f;
      if (create) f = { path: file, text: "" };
      else
        try {
          f = await api(file ? "contents" : "readme", { repo, file, branch });
          if (typeof f.text !== "string") throw "binary";
        } catch (e) {
          if (file || e !== "http404") throw e;
          create = true;
          f = { text: "", path: "README.md" };
        }
      let original = f.text,
        mode = "source",
        rich,
        version = 0,
        seq = dialogSeq,
        crlf = original.includes("\r\n"),
        text = () => {
          if (mode === "visual") rich.sync();
          return crlf
            ? $("src").value.replaceAll("\n", "\r\n")
            : $("src").value;
        };
      const preview = async (what) => {
        if (
          what === "visual" &&
          !/\.(md|markdown|mdown)$/i.test($("file").value)
        ) {
          msg(
            T(
              "Визуальный режим доступен для Markdown.",
              "Visual editing is available for Markdown files.",
            ),
          );
          return;
        }
        const raw = text(),
          path = $("file").value,
          rev = ++version;
        if (what === "visual") rich.load();
        mode = what;
        $("src").hidden = what !== "source";
        $("visualPanel").hidden = what !== "visual";
        $("insertPanel").hidden = true;
        $("preview").hidden = what === "source" || what === "visual";
        document
          .querySelectorAll("#tools .btn")
          .forEach((e, i) =>
            e.classList.toggle(
              "active",
              i === ["visual", "source", "local", "github"].indexOf(what),
            ),
          );
        if ($("preview").hidden) return;
        $("preview").innerHTML = loadText();
        if (what === "github") {
          const content = await api("markdown", { repo, body: raw });
          if (seq === dialogSeq && mode === what && version === rev)
            $("preview").innerHTML = renderMD(content, r, path, branch, true);
        } else
          $("preview").innerHTML = /\.(md|markdown|mdown)$/i.test(path)
            ? renderMD(raw, r, path, branch)
            : '<pre class="source">' + esc(raw) + "</pre>";
      };
      async function commit() {
        let path = $("file").value.trim(),
          message = $("commit").value.trim(),
          body = text();
        if (
          !path ||
          !message ||
          path.endsWith("/") ||
          (!create && original === body)
        ) {
          msg(
            T(
              "Укажите путь, сообщение и измените файл.",
              "Check the file path, commit message and changes.",
            ),
          );
          return;
        }
        if (
          !confirm(
            T("Сохранить коммит на GitHub?", "Commit to GitHub?") +
              "\n" +
              repo +
              " · " +
              branch +
              "\n" +
              path +
              "\n" +
              message,
          )
        )
          return;
        let result = await api("save", {
          repo,
          file: path,
          message,
          branch,
          body,
          sha: f.sha,
        });
        if (seq !== dialogSeq) return;
        dirty = false;
        msg(
          T("Коммит сохранён", "Commit saved") +
            " · " +
            result.commit.sha.slice(0, 7),
        );
        edit(r, path, branch, false, back);
      }
      return {
        mount() {
          const isMD = () => /\.(md|markdown|mdown)$/i.test($("file").value);
          rich = mountVisual(r, branch);
          $("panel").onkeydown = (e) => {
            if (e.ctrlKey && e.code === "KeyS") {
              e.preventDefault();
              if (!writing && !$("panel").inert)
                $("panel")
                  .querySelector(".editgrid > .flex:last-child .btn.primary")
                  ?.click();
            }
          };

          const check = () => {
            $("tools").firstElementChild.hidden = !isMD();
            if (!isMD() && mode === "visual") preview("source");
          };
          $("file").oninput = check;
          check();
          preview(isMD() ? "visual" : "source").catch(error);
        },
        markup: `<div class="editgrid"><div class="flex wrap" id="tools">${btn(T("Визуально", "Visual"), () => preview("visual"), "PanelRightOpen")}${btn(T("Код", "Source"), () => preview("source"), "CodeXml", "btn active")}${btn(T("Предпросмотр", "Preview"), () => preview("local"), "Eye")}${btn(T("Рендер GitHub", "GitHub preview"), () => preview("github"), "Globe")}<div class="grow"></div>${I("GitBranch", 16)}<b class="cut">${esc(branch)}</b></div>
 <input class="field dirty" id="file" placeholder="docs/README.md" value="${esc(f.path)}" ${create ? "" : "readonly"}>
 <div class="editor"><div id="visualPanel" hidden><div id="formatBar" role="toolbar"></div><div class="flex" id="insertPanel" hidden></div><div class="markdown" id="rich" contenteditable="true" role="textbox" aria-multiline="true" spellcheck="true"></div></div><textarea class="code" spellcheck="false" id="src">
${esc(original)}</textarea><div class="mdframe" id="preview" hidden></div></div>
 <small>${T("Рендер GitHub отправляет текст в API Markdown без коммита. Сохранение создаёт коммит в указанной ветке.", "GitHub preview sends text to the Markdown API without committing. Saving commits to the branch shown.")}</small>
 <div class="flex"><input id="commit" class="field" placeholder="${T("Сообщение коммита", "Commit message")}" value="${esc((create ? "Create " : "Update ") + (f.path || "file"))}">${btn(T("Сохранить на GitHub", "Save to GitHub"), commit, "Check", "btn primary")}</div></div>`,
      };
    },
    back,
    gitExtra(r),
  );
}
// Only the local GitHub client can read a private asset. No credentials in image URLs.
const imageRequests = new WeakSet();
async function recoverImage(img) {
  if (!img.isConnected || !img.dataset.asset || imageRequests.has(img)) return;
  imageRequests.add(img);
  const user = current,
    { asset: file, repo, ref: branch } = img.dataset;
  if (!findRepo(repo)) return;
  try {
    const src = await api("image", { repo, branch, file }, user);
    if (
      img.isConnected &&
      current === user &&
      typeof src === "string" &&
      src.startsWith("data:image/")
    )
      img.src = src;
  } catch {
    if (!img.alt) img.classList.add("badImage");
  }
}
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.(".markdown img[data-asset]")) recoverImage(e.target);
  },
  true,
);
new MutationObserver((changes) => {
  for (let change of changes)
    for (let node of change.addedNodes) {
      if (node.nodeType !== 1 || !node.isConnected) continue;
      if (node.matches("img[data-offline]")) recoverImage(node);
      for (const img of node.querySelectorAll("img[data-offline]"))
        recoverImage(img);
    }
}).observe($("modal"), { childList: true, subtree: true });
async function fixExternalImages(host, r) {
  const images = host.querySelectorAll("img[data-proxy]");
  if (!images.length) return;
  try {
    const html = await api("readmeHtml", {
      repo: r.full_name,
      branch: r.default_branch,
    });
    if (!host.isConnected || typeof html !== "string") return;
    const tmp = DOMPurify.sanitize(html, {
      RETURN_DOM_FRAGMENT: true,
      ALLOWED_TAGS: ["img"],
      ALLOWED_ATTR: ["src", "data-canonical-src"],
    });
    const proxies = new Map();
    for (const el of tmp.querySelectorAll("img[data-canonical-src]")) {
      try {
        const url = new URL(el.getAttribute("src"));
        if (
          url.origin === "https://camo.githubusercontent.com" &&
          !url.username &&
          !url.password
        )
          proxies.set(new URL(el.dataset.canonicalSrc).href, url.href);
      } catch {}
    }
    for (const img of images)
      if (proxies.has(img.dataset.proxy)) {
        img.referrerPolicy = "no-referrer";
        img.src = proxies.get(img.dataset.proxy);
      }
  } catch {}
}

function commitRow(r,x) {
  const owner=current;
  const author=x.commit.author || x.commit.committer || {};
  const name=author.name || x.author?.login || "Git";
  const title=x.commit.message.split("\n")[0];
  const detailId="commit-"+x.sha;
  return `<section class="commitCard">
    <button type="button" class="row flex commitHead" aria-expanded="false" aria-controls="${esc(detailId)}" ${act(toggle)}>
      ${I("GitCommitHorizontal",18)}
      <div class="grow"><b>${esc(title)}</b><small>${esc(x.sha.slice(0,7)+" · "+name+" · "+date(author.date))}</small></div>
      ${I("ChevronDown",15)}
    </button>
    <div id="${esc(detailId)}" class="commitBody" hidden></div>
  </section>`;

  function toggle(b) {
    const el=b.nextElementSibling;
    const open=el.hidden;
    for(const other of b.closest("#panel").querySelectorAll('.commitHead[aria-expanded="true"]')) {
      other.setAttribute("aria-expanded","false");
      other.nextElementSibling.hidden=true;
    }
    if(!open) return;
    b.setAttribute("aria-expanded","true");
    el.hidden=false;
    b.scrollIntoView({block:"nearest"});
    if(el.childElementCount) return;
    const stamp=author.date ? new Date(author.date).toLocaleString(lang(),{
      dateStyle:"medium",timeStyle:"short",hour12:prefs.ampm
    }) : "—";
    el.innerHTML=`<div class="flex commitWho">
      ${x.author?.login ? personAvatar(x.author) : I("GitCommitHorizontal",22)}
      <div class="grow"><b>${esc(name)}</b><small>${esc((x.author?.login ? "@"+x.author.login+" · " : "")+stamp)}</small></div>
      ${btn(T("Открыть на GitHub","View on GitHub"),()=>urlFor(r,"/commit/"+x.sha),"ExternalLink")}
    </div>
    <p class="commitMessage">${esc(x.commit.message)}</p>
    <div class="commitSha">SHA <code>${esc(x.sha)}</code></div>
    <div class="commitStats"></div><div class="commitFiles"></div><div class="commitMore" role="status"></div>`;
    loadFiles(el,1);
  }
  async function loadFiles(el,page) {
    const more=el.querySelector(".commitMore");
    more.innerHTML=loadText();
    try {
      const result=await api("commit",{repo:r.full_name,sha:x.sha,page},owner);
      if(!el.isConnected || owner!==current) return;
      const {item}=result;
      if(item.sha!==x.sha) throw "format";
      if(page===1) {
        el.querySelector(".commitStats").innerHTML=`<b>${T("Изменения","Changes")}</b>
          ${item.stats ? diffCounts(item.stats) : ""}
          ${item.commit?.verification?.verified ? '<span class="verified">'+I("Check",14)+T("Подпись проверена","Verified")+'</span>' : ""}`;
      }
      const files=el.querySelector(".commitFiles");
      for(const f of item.files || []) files.insertAdjacentHTML("beforeend",commitFile(f));
      if(!files.childElementCount) files.innerHTML=empty(T("Нет изменённых файлов","No changed files"));
      more.innerHTML=result.more ? btn(T("Ещё файлы","More files"),()=>loadFiles(el,page+1)) : "";
    } catch(e) {
      if(el.isConnected) more.innerHTML=box(errorText(e))+btn(T("Повторить","Retry"),()=>loadFiles(el,page),"RefreshCw");
    }
  }
}
function diffCounts(data) {
  return `<span class="plusCount">+${int(data.additions)}</span><span class="minusCount">−${int(data.deletions)}</span>`;
}
function commitFile(f) {
  const label={
    added:T("Добавлен","Added"),removed:T("Удалён","Deleted"),
    renamed:T("Переименован","Renamed"),modified:T("Изменён","Modified"),
    copied:T("Скопирован","Copied")
  }[f.status] || f.status;
  const path=(f.previous_filename ? f.previous_filename+" → " : "")+f.filename;
  const head=`<small>${esc(label)}</small><code class="grow">${esc(path)}</code>${diffCounts(f)}`;
  if(!f.patch) return `<div class="fileLine">${head}</div>`;
  return `<details class="patchFile"><summary>${head}</summary><pre>${esc(f.patch)}</pre></details>`;
}
