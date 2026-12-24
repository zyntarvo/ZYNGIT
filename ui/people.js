function personAvatar(u) {
  let url =
    "https://avatars.githubusercontent.com/u/" + Number(u.id) + "?s=240";
  try {
    const src = new URL(u.avatar_url);
    if (
      src.origin === "https://avatars.githubusercontent.com" &&
      !src.username &&
      !src.password
    )
      url = src.href;
  } catch {}
  return (
    '<div class="portrait"><b>' +
    esc(u.login.slice(0, 1).toUpperCase()) +
    '</b><img src="' +
    esc(url) +
    '" alt="" loading="lazy" referrerpolicy="no-referrer"></div>'
  );
}
function followers() {
  const owner = current;
  panel(T("Подписчики", "Followers"), async () => {
    const users = await listAPI("followers", {}, owner);
    if (!users.length) return empty();
    return {
      markup: `<div class="flex peopleSearch">${I("Search", 17)}<input class="field grow" id="findPerson" placeholder="${T("Найти подписчика", "Find a follower")}"><span class="pill" id="peopleCount">${users.length}</span></div><div class="people">${users.map((u, i) => `<section class="person"><button class="flex personRow" aria-expanded="false" ${act((b) => expand(b, u))}>${personAvatar(u)}<b class="grow">@${esc(u.login)}</b>${I("ChevronDown", 17)}</button><div class="personDetail" hidden></div></section>`).join("")}</div>`,
      mount() {
        const rows = document.querySelectorAll(".person");
        $("findPerson").oninput = (e) => {
          let n = 0;
          rows.forEach((row, i) => {
            row.hidden = !users[i].login
              .toLowerCase()
              .includes(e.target.value.trim().toLowerCase().replace(/^@/, ""));
            if (!row.hidden) n++;
          });
          $("peopleCount").textContent = n;
        };
      },
    };
  });
  async function expand(b, u) {
    const el = b.nextElementSibling;
    const opening = el.hidden;
    for (const other of document.querySelectorAll(
      ".personRow[aria-expanded=true]",
    )) {
      other.setAttribute("aria-expanded", "false");
      other.nextElementSibling.hidden = true;
    }
    if (!opening) return;
    b.setAttribute("aria-expanded", "true");
    el.hidden = false;
    if (el.dataset.loaded) return;
    el.innerHTML = loadText();
    const login = u.login;
    const calendar = api("calendar", { login }, owner).catch(() => null);
    const [profile, repos] = await Promise.allSettled([
      api("profile", { login }, owner),
      listAPI("publicRepos", { login }, owner),
    ]);
    if (!b.isConnected || owner !== current) return;
    const p = profile.value || u;
    const projects = (repos.value || [])
      .filter(
        (x) =>
          !x.private && x.owner?.login.toLowerCase() === login.toLowerCase(),
      )
      .sort((a, b) => b.stargazers_count - a.stargazers_count);
    const fields = [
      [T("Компания", "Company"), p.company],
      [T("Местоположение", "Location"), p.location],
      [T("Сайт", "Website"), p.blog],
      [T("Эл. почта", "Email"), p.email],
      ["X", p.twitter_username ? "@" + p.twitter_username : ""],
      [T("На GitHub с", "Joined"), p.created_at && date(p.created_at)],
    ];
    const counters = [
      [T("Подписчики", "Followers"), p.followers],
      [T("Подписки", "Following"), p.following],
      [T("Репозитории", "Repositories"), p.public_repos],
      ["Gists", p.public_gists],
    ];
    el.innerHTML = `<div class="bio"><div class="flex">${personAvatar(p)}<div class="grow"><h2>${esc(p.name || login)}</h2><small>@${esc(login)}</small></div></div><p>${esc(p.bio)}</p>
 ${profile.status === "rejected" ? box(errorText(profile.reason)) : ""}
 <dl>${fields
   .filter((a) => a[1])
   .map(([k, v]) => "<dt>" + k + "</dt><dd>" + esc(v) + "</dd>")
   .join("")}</dl>
 ${btn(T("Профиль на GitHub", "View on GitHub"), () => github("https://github.com/" + login), "ExternalLink", "btn primary")}</div>
 <div><div class="peopleStats">${counters.map(([k, n]) => `<div><b>${n == null ? "—" : int(n)}</b><small>${k}</small></div>`).join("")}</div>
 <h3>${T("Публичные репозитории", "Public repositories")}</h3>
 ${repos.status === "rejected" ? box(errorText(repos.reason)) : projects.length ? '<div class="peopleRepos">' + projects.map((repo) => `<div><b>${esc(repo.name)}</b><p>${esc(repo.description)}</p><small class="flex">${esc(repo.language || "")} ${I("Star", 13)} ${int(repo.stargazers_count)} ${I("GitFork", 13)} ${int(repo.forks_count)}</small></div>`).join("") + "</div>" : empty()}</div>`;
    if (profile.status === "fulfilled" && repos.status === "fulfilled")
      el.dataset.loaded = "1";
    calendar.then((response) => {
      const data =
        response?.data?.user?.contributionsCollection?.contributionCalendar;
      if (!el.isConnected || owner !== current || !data?.weeks?.length) return;
      const grid = document.createElement("div");
      grid.className = "contrib";
      const levels = [
        "NONE",
        "FIRST_QUARTILE",
        "SECOND_QUARTILE",
        "THIRD_QUARTILE",
        "FOURTH_QUARTILE",
      ];
      grid.innerHTML =
        "<h3>" +
        T("Активность за год", "Contributions in the last year") +
        " · " +
        int(data.totalContributions) +
        '</h3><div class="heatmap">' +
        data.weeks
          .map(
            (w) =>
              "<div>" +
              w.contributionDays
                .map(
                  (d) =>
                    '<i class="level' +
                    levels.indexOf(d.contributionLevel) +
                    '" style="grid-row:' +
                    (Number(d.weekday) + 1) +
                    '" title="' +
                    esc(d.date) +
                    " · " +
                    int(d.contributionCount) +
                    '"></i>',
                )
                .join("") +
              "</div>",
          )
          .join("") +
        "</div>";
      el.querySelector(".peopleStats")?.after(grid);
    });
    if (el.hidden === false) b.scrollIntoView({ block: "nearest" });
  }
}
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.(".portrait img")) e.target.hidden = true;
  },
  true,
);
