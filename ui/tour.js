// The tour owns its overlay and local lesson state. It never switches accounts or saves preferences.
function offerTour() {
  if (
    !read("tourSeen", false) &&
    tokenUser()?.last &&
    !$("modal").open &&
    !$("splash")
  )
    startTour(false);
}
function tourPlan() {
  const sections = T(
    ["Обзор", "Проекты", "Редактор", "Настройки", "Сезоны"],
    ["Overview", "Projects", "Editor", "Settings", "Seasons"],
  );
  const steps = [];
  function step(group, icon, focus, ru, en, ruText, enText, scene = "") {
    steps.push({
      group,
      icon,
      focus,
      title: T(ru, en),
      text: T(ruText, enText),
      scene,
    });
  }
  step(
    0,
    "Users",
    "aside .profile",
    "Добро пожаловать в ZYNGIT",
    "Welcome to ZYNGIT",
    "Здесь можно переключать аккаунты GitHub и подключать новые. События приходят со всех аккаунтов. Выбирайте разделы по полоскам сверху или нажмите «Далее».",
    "Connect or switch GitHub accounts here. Alerts keep coming from all accounts. Use the segments above to pick a chapter or select Next.",
  );
  step(
    0,
    "Search",
    ".search",
    "Найдите проект",
    "Find a project",
    "Нажмите Ctrl + K и начните вводить название. Над карточками можно выбрать закреплённые проекты, изменить сортировку или переключиться на список.",
    "Press Ctrl + K to find a repository by name. Above the cards, filter by pinned projects, change the sort order or switch to a list.",
  );
  step(
    0,
    "Download",
    "#overview",
    "Сводка аккаунта",
    "Account totals",
    "Откройте любой показатель для разбивки. Скачивания учитывают файлы релизов. GitHub не сообщает, сколько раз нажали Download ZIP. В «Подписчиках» можно раскрыть профиль.",
    "Select a total for details. Downloads count release files. GitHub does not report Download ZIP clicks. Open Followers to expand a profile.",
  );
  step(
    0,
    "Activity",
    "#feed",
    "Лента активности",
    "Activity feed",
    "Прокручивайте ленту, чтобы увидеть старые события. История хранится на этом компьютере. «Очистить» скроет историю всех подключённых аккаунтов. «Вернуть» покажет её вместе с новыми событиями.",
    "Scroll back through events saved on this PC. Select an event to open it. Clear hides past events for all connected accounts. Restore brings them back alongside new activity.",
  );
  step(
    1,
    "FolderGit2",
    "#cards .card",
    "Внутри репозитория",
    "Inside a repository",
    "Нажмите на карточку или закреплённый проект, чтобы открыть README. Рядом доступны файлы по веткам, коммиты, релизы и описание. Цифры внизу карточки открывают подробности.",
    "Open a card or pinned project to see its README, files by branch, commits, releases and description. Select a metric at the bottom of a card to see its details.",
  );
  step(
    1,
    "Pin",
    "#cards .card .actions",
    "Быстрые действия",
    "Quick actions",
    "Колокольчик отключает оповещения одного проекта. В меню «…» можно закрепить его, проверить звук, изменить описание и сайт или сразу открыть редактор README.",
    "The bell mutes one repository. Use the … menu to pin it, test the alert sound, edit its description and website, or jump into the README editor.",
  );
  step(
    1,
    "CircleDot",
    "#overview .stat:nth-child(4)",
    "Задачи и обсуждения",
    "Issues and discussions",
    "В общей сводке отфильтруйте задачи по репозиторию. Внутри задачи можно ответить, изменить статус, создать или прикрепить подзадачу. Для pull requests выберите PR на карточке.",
    "Filter open issues by repository. Open a thread to reply, change its state, create or attach a sub-issue. Select PR on the repository card to see pull requests.",
  );
  step(
    2,
    "PanelRightOpen",
    "visual",
    "Попробуйте выделить текст",
    "Try formatting text",
    "В учебном README выделите слово и нажмите B или выберите заголовок. Кнопки справа вставляют ссылку и изображение. Изменения останутся только в этом туре.",
    "Select a word in this practice README and press B, or choose a heading. The tools on the right insert links and images. Your edits stay in this tour.",
    "editor",
  );
  step(
    2,
    "CodeXml",
    "source",
    "Тот же текст в Markdown",
    "The same text in Markdown",
    "«Код» показывает исходный текст. Начните строку с двух решёток и пробела, чтобы создать заголовок. Чтобы править код программы, откройте «Файлы» и выберите текстовый файл.",
    "Source shows the raw text. Try starting a line with ## and a space, or edit the list. To change program code, open Files and choose a text file.",
    "editor",
  );
  step(
    2,
    "Eye",
    "preview",
    "Проверьте результат",
    "Check the result",
    "Здесь виден локальный предпросмотр ваших правок. В редакторе «Рендер GitHub» дополнительно отправит текст в Markdown API GitHub для проверки без коммита.",
    "This local preview reflects your edits. In the full editor, GitHub preview sends the text to the GitHub Markdown API to check rendering without a commit.",
    "editor",
  );
  step(
    2,
    "GitCommitHorizontal",
    "commit",
    "Публикация изменений",
    "Publishing changes",
    "Проверьте ветку и путь, опишите изменение и нажмите «Сохранить на GitHub» или Ctrl + S. Создастся коммит, если есть права записи. В туре сохранение отключено.",
    "Check the branch and file path, describe the change and use Save to GitHub or Ctrl + S. This creates a commit if you have write access. Saving is disabled in the tour.",
    "editor",
  );
  step(
    3,
    "Bell",
    "alerts",
    "Уведомления и звук",
    "Alerts and sound",
    "Пока ZYNGIT открыт или свёрнут в трей, уведомления работают без агента. Здесь можно включить всплывающие окна и звук. При активной пересылке копии приходят в Telegram.",
    "No agent is needed while ZYNGIT is open or in the tray. Turn on notifications here and choose whether to play a sound. Linked Telegram chats receive a copy when forwarding is on.",
    "options",
  );
  step(
    3,
    "BellRing",
    "sample",
    "Одно событие на двух устройствах",
    "One event, two alerts",
    "Попробуйте другой пример. В туре ничего не отправляется. Кнопка «Проверить уведомление» в настройках покажет настоящее уведомление и отправит его в Telegram, если включена пересылка.",
    "Try another sample. This preview stays on your PC. Use Test notification in Settings for a real popup and a Telegram message if forwarding is on.",
    "sample",
  );
  step(
    3,
    "Send",
    "telegram",
    "Подключите Telegram",
    "Connect Telegram",
    "В настройках выберите Telegram → «Открыть Telegram», затем «Запустить» в боте. Ссылка личная. Для ручной привязки отправьте /connect. В чат попадут и названия приватных проектов.",
    "In Settings choose Telegram → Open Telegram, then press Start in the bot. Keep the link private. For a manual code send /connect. Alerts may include private project names.",
    "options",
  );
  step(
    3,
    "MonitorDown",
    "desktop",
    "Фоновая работа",
    "Running in the background",
    "Установите сервис, чтобы получать уведомления после выхода из ZYNGIT. Агент запускается при входе в Windows. Трей и автозапуск основного окна настраиваются отдельно.",
    "Choose Install as service to keep receiving notifications after you quit ZYNGIT. The agent starts when you sign in to Windows. The tray and dashboard startup are separate options.",
    "options",
  );
  step(
    3,
    "Zap",
    "agent",
    "Проверьте после выхода",
    "Test after quitting",
    "После установки выберите «Выйти и проверить через 5 секунд». Агент покажет уведомление и отправит копию в подключённый Telegram при активной пересылке. Оставайтесь в Windows. Это только пример.",
    "After installation, choose Quit and test after 5 seconds. Stay signed in to Windows. The agent shows a popup and also sends a copy if Telegram forwarding is on. This screen is a preview.",
    "agent",
  );
  step(
    4,
    "Sparkles",
    "winter",
    "Зима · Снег",
    "Winter · Snow",
    "На первом запуске погода включена. «Авто» выбирает сезон по месяцу. Проведите мышью по снежинкам на учебной карточке, чтобы раздвинуть их.",
    "Weather is on by default. Auto follows the current month. Move your pointer through the snow on the sample card to scatter it.",
    "weather",
  );
  step(
    4,
    "Sparkles",
    "spring",
    "Весна · Побеги",
    "Spring · New leaves",
    "Вдоль верхнего края вырастают ветки. Проведите по ним мышью и посмотрите, как реагируют листья.",
    "Branches grow along the top of the card. Move your pointer along them to see the leaves respond.",
    "weather",
  );
  step(
    4,
    "Sparkles",
    "summer",
    "Лето · Рассвет",
    "Summer · Sunrise",
    "Птицы летят к солнцу за волнами. Переместите указатель вдоль горизонта, чтобы сдвинуть солнце и его отражение.",
    "Birds fly toward the sun behind the waves. Move across the horizon to shift the sun and its reflection.",
    "weather",
  );
  step(
    4,
    "Sparkles",
    "autumn",
    "Осень · Листопад",
    "Autumn · Falling leaves",
    "Проведите по листьям и каплям дождя. Чтобы оставить любимый сезон, выберите его в настройках погоды. Тур не меняет ваш выбор.",
    "Brush through the leaves and raindrops. Choose your favourite season in Weather Effect to keep it all year. The tour leaves your preference unchanged.",
    "weather",
  );
  step(
    4,
    "Settings",
    ".tool > .ib",
    "Всё готово",
    "You’re ready",
    "Открывайте настройки через колокольчик или боковое меню. Кнопка «Пройти тур по ZYNGIT» вернёт вас сюда. Переходить между разделами можно по полоскам вверху подсказки.",
    "Use the bell or the sidebar to open Settings. Take the ZYNGIT tour lets you come back anytime. Select a segment above to revisit a chapter.",
  );
  return { sections, steps };
}
function practiceEditor(host, model, mode) {
  const repo = { full_name: "zyngit/practice", default_branch: "main" };
  const tabs = [
    T("Визуально", "Visual"),
    T("Код", "Source"),
    T("Предпросмотр", "Preview"),
  ];
  const current = ["visual", "source", "preview", "commit"].indexOf(mode);
  host.innerHTML = `<div class="lessonHead flex">${I("CodeXml", 18)} README.md <span class="grow"></span>${I("GitBranch", 15)} main</div>
    <div class="editgrid">
    <div class="flex wrap guideTabs">${tabs.map((t, i) => `<button class="btn ${i === Math.min(current, 2) ? "active" : ""}" data-mode="${i}">${t}</button>`).join("")}</div>
    <input type="hidden" id="file" value="README.md">
    <div class="editor">
    <div id="visualPanel" ${current === 0 ? "" : "hidden"}><div id="formatBar" role="toolbar"></div><div id="insertPanel" class="flex" hidden></div><div id="rich" class="markdown" role="textbox" contenteditable="true" spellcheck="false"></div></div>
    <textarea id="src" class="code" spellcheck="false" aria-label="Markdown" ${current === 1 ? "" : "hidden"}></textarea>
    <div id="preview" class="mdframe" ${current < 2 ? "hidden" : ""}></div></div>
    <div class="flex lessonCommit ${current === 3 ? "marked" : ""}"><input class="field grow" value="Update README.md" readonly><button class="btn primary" disabled>${I("Check", 15)} ${T("Сохранить на GitHub", "Save to GitHub")}</button></div>
    <small>${T("Учебный файл · Изменения не публикуются", "Practice file · Changes are not published")}</small></div>`;
  $("src").value = model.md;
  if (current === 0) {
    const visual = mountVisual(repo, "main", () => {});
    visual.load();
    return () => {
      visual.sync();
      model.md = $("src").value;
    };
  }
  if (current >= 2)
    $("preview").innerHTML = renderMD(model.md, repo, "README.md");
  if (current === 1)
    return () => {
      model.md = $("src").value;
    };
}
function practiceWeather(host, season) {
  const names = T(
    ["Зима", "Весна", "Лето", "Осень"],
    ["Winter", "Spring", "Summer", "Autumn"],
  );
  const index = seasonNames.indexOf(season);
  host.innerHTML = `<div class="lessonHead flex">${I("Sparkles")} ${T("Эффект погоды", "Weather Effect")}<div class="grow"></div><small>${T("Пример", "Preview")}</small></div>
    <div class="season seg flex">${names.map((name, i) => `<button data-season-index="${i}" class="btn ${i === index ? "active" : ""}">${name}</button>`).join("")}</div>
    <div class="skyWindow"><article class="card">${wave([3, 4, 1, 5][index]).replace(/(soft|mask|wm)(\d+)/g, "$1Tour$2")}
    <div class="intro flex">${brand(34, false)}<div><b class="repo-title">ZYNGIT</b><div class="sub flex">${I("GitBranch", 14)} main</div></div></div>
    <p class="desc">${T("Наведите указатель на анимацию", "Move the pointer over the animation")}</p>
    <div class="metrics">${statDefs()
      .map(([ic, c]) => `<span style="color:var(--${c})">${I(ic, 17)}</span>`)
      .join("")}</div></article></div>`;
  return mountWeather(host.querySelector(".skyWindow"), () => season);
}
function startTour(replay = false) {
  if ($("guide") || !tokenUser()?.last || dirty || writing) return;
  if ($("modal").open) {
    if (!replay) return;
    closeDlg();
  }
  $("pop").hidden = true;
  const { sections, steps } = tourPlan();
  const model = {
    md: T(
      "# Мой проект\n\nМой первый **README** в ZYNGIT.\n\n## Возможности\n\n- Визуальное редактирование\n- Предпросмотр Markdown",
      "# My project\n\nMy first **README** in ZYNGIT.\n\n## Features\n\n- Visual editing\n- Markdown preview",
    ),
  };
  const guide = document.createElement("dialog");
  guide.id = "guide";
  guide.setAttribute("aria-labelledby", "guideHeading");
  guide.innerHTML = `<div class="guideHalo"></div><div class="guideExample" hidden></div><div class="guideTip"></div>`;
  document.body.append(guide);
  const [halo, example, tip] = guide.children;
  const savedTop = $("cards")?.scrollTop;
  let index = 0,
    dispose,
    frame,
    anchor;
  guide.showModal();
  function finish() {
    if (!guide.isConnected) return;
    cancelAnimationFrame(frame);
    controller.abort();
    guide.close();
    guide.remove();
    if (steps[index].scene === "weather") dispose?.();
    if ($("cards")) $("cards").scrollTop = savedTop || 0;
    save("tourSeen", true);
    if (replay && !$("modal").open && tokenUser()?.last) settings();
  }
  function layout() {
    const rect = anchor?.getBoundingClientRect();
    if (
      !rect ||
      !rect.width ||
      !rect.height ||
      rect.bottom < 0 ||
      rect.top >= innerHeight
    ) {
      halo.hidden = true;
      guide.classList.add("centerTip");
      return;
    }
    halo.hidden = false;
    guide.classList.remove("centerTip");
    const x = Math.max(7, rect.left - 6),
      y = Math.max(7, rect.top - 6);
    const right = Math.min(innerWidth - 7, rect.right + 6),
      bottom = Math.min(innerHeight - 7, rect.bottom + 6);
    const w = tip.offsetWidth,
      h = tip.offsetHeight;
    const fit = (v, max) => Math.max(15, Math.min(max - 15, v));
    let left = fit((x + right - w) / 2, innerWidth - w),
      top = fit((y + bottom - h) / 2, innerHeight - h);
    if (right + w + 40 < innerWidth) left = right + 20;
    else if (x > w + 40) left = x - w - 20;
    else if (bottom + h + 40 < innerHeight) top = bottom + 20;
    else top = fit(y - h - 20, innerHeight - h);
    Object.assign(halo.style, {
      left: x + "px",
      top: y + "px",
      width: right - x + "px",
      height: bottom - y + "px",
    });
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }
  function watch() {
    if (!guide.isConnected) return;
    if (!tokenUser()?.last || $("modal").open) {
      controller.abort();
      guide.close();
      guide.remove();
      if (steps[index].scene === "weather") dispose?.();
      return;
    }
    if (!steps[index].scene) {
      const target = document.querySelector(steps[index].focus);
      if (target !== anchor) {
        show(index);
      }
    }
    frame = requestAnimationFrame(watch);
  }
  function show(next) {
    if (next >= steps.length) {
      finish();
      return;
    }
    if (next < 0) return;
    dispose?.();
    dispose = null;
    index = next;
    const { group, icon, title, text, focus, scene } = steps[index];
    const compactProfile =
      focus === "aside .profile" && !document.querySelector(focus)?.offsetWidth;
    const last = index === steps.length - 1;
    guide.dataset.step = String(index);
    guide.dataset.topic = focus;
    example.replaceChildren();
    example.inert = false;
    example.className = "guideExample " + scene;
    tip.removeAttribute("style");
    if (!scene) anchor = document.querySelector(focus);
    tip.innerHTML = `
    <div class="chapterNav">${sections.map((name, i) => `<button title="${name}" aria-label="${name}" data-chapter="${i}" class="${i < group ? "past" : i === group ? "here" : ""}"></button>`).join("")}</div>
    <div class="guideMeta flex"><span class="guideGlyph">${I(icon, 18)}</span><b>${sections[group]}</b><span class="grow"></span><span>${index + 1} / ${steps.length}</span></div>
    <div aria-live="polite"><h2 id="guideHeading">${title}</h2><p>${text}</p></div>
    <div class="guideMoves flex"><button class="skipTour" data-go="skip">${T("Пропустить", "Skip")}</button><div class="grow"></div><button class="btn previous" data-go="back" ${index === 0 ? "hidden" : ""}>${T("Назад", "Back")}</button><button class="btn primary" data-go="next">${last ? T("Готово", "Finish") : T("Далее", "Next")}${I(last ? "Check" : "ArrowRight", 16)}</button></div>`;
    guide.className = scene ? "withScene" : "";
    halo.hidden = !!scene;
    example.hidden = !scene;
    if (compactProfile) {
      guide.className = "withScene";
      example.hidden = false;
      halo.hidden = true;
      example.inert = true;
      example.className = "guideExample options";
      example.innerHTML = `<div class="lessonHead flex">${I("Settings", 18)}${T("Настройки", "Settings")}</div><div class="guideSettings">${settingsBody()}</div>`;
      const account = example.querySelector(".manageAccounts");
      account.classList.add("marked");
      account.scrollIntoView({ block: "center", behavior: "instant" });
      tip.querySelector("p").textContent = T(
        "Нажмите на колокольчик и выберите «Управление аккаунтами». Здесь можно добавить аккаунт или переключиться. Уведомления поступают со всех аккаунтов.",
        "Open the bell menu and choose Manage accounts to add or switch accounts. Notifications continue for all connected accounts.",
      );
    } else if (scene === "editor")
      dispose = practiceEditor(example, model, focus);
    else if (scene === "weather") dispose = practiceWeather(example, focus);
    else if (scene === "sample") practiceAlerts(example);
    else if (scene === "agent") {
      example.inert = true;
      example.classList.add("options");
      example.innerHTML = `<div class="lessonHead flex">${I("Activity",18)}${T("Сервис уведомлений","Notification service")}<span class="grow"></span><small>${T("Пример","Preview")}</small></div><div class="guideSettings">${serviceBody(true)}</div>`;
      const test = example.querySelector(".primary");
      if (test) {
        test.classList.add("marked");
        test.scrollIntoView({block:"center",behavior:"instant"});
      }
    }
    else if (scene === "options") {
      example.inert = true;
      example.innerHTML = `<div class="lessonHead flex">${I("Settings", 18)}${T("Настройки", "Settings")}</div><div class="guideSettings">${settingsBody()}</div>`;
      const selector = {
        alerts: "[data-pref=notices],[data-pref=sound]",
        telegram: ".tgLabel",
        desktop:
          "[data-service],[data-pref=auto],[data-pref=keep]",
      }[focus];
      const marks = example.querySelectorAll(selector);
      for (const mark of marks)
        (mark.closest("button") || mark).classList.add("marked");
      marks[0]?.scrollIntoView({ block: "center", behavior: "instant" });
    } else {
      if (anchor?.closest("#cards"))
        anchor.scrollIntoView({ block: "nearest", behavior: "instant" });
      if (focus === "#feed" && !anchor?.offsetWidth) {
        guide.className = "withScene";
        halo.hidden = true;
        example.hidden = false;
        example.inert = true;
        example.className = "guideExample guideFeed";
        const feed = $("feed").cloneNode(true);
        feed
          .querySelectorAll("[data-a]")
          .forEach((el) => el.removeAttribute("data-a"));
        example.append(...feed.childNodes);
      } else if (!anchor && focus.startsWith("#cards")) {
        guide.className = "withScene";
        halo.hidden = true;
        example.hidden = false;
        example.inert = true;
        example.className = "guideExample weather";
        const actions = focus.endsWith(".actions");
        example.innerHTML = `<div class="lessonHead flex">${I("FolderGit2", 17)}${T("Пример карточки", "Sample card")}</div>
        <div class="skyWindow"><article class="card">
        <div class="intro flex">${brand(32, false)}<b class="repo-title grow">ZYNGIT</b><div class="flex ${actions ? "marked" : ""}" style="padding:6px;border-radius:9px">${I("Bell", 17)}${I("Ellipsis", 17)}</div></div>
        <p class="desc">README.md  ·  main</p><div class="metrics">${statDefs()
          .map(
            ([ic, c]) => `<span style="color:var(--${c})">${I(ic, 17)}</span>`,
          )
          .join("")}</div></article></div>`;
      } else layout();
    }
    tip.querySelector("[data-go=next]").focus({ preventScroll: true });
  }
  const controller = new AbortController();
  guide.addEventListener("close", () => controller.abort(), { once: true });
  window.addEventListener(
    "resize",
    () => {
      if (!steps[index].scene) show(index);
    },
    { signal: controller.signal },
  );
  guide.addEventListener("cancel", (e) => {
    e.preventDefault();
    finish();
  });
  guide.addEventListener("click", (e) => {
    e.stopPropagation();
    if (e.target.closest("a")) e.preventDefault();
    const el = e.target.closest("button");
    if (!el) return;
    const { go, chapter, mode, seasonIndex } = el.dataset;
    if (go === "skip") finish();
    if (go === "back") show(index - 1);
    if (go === "next") show(index + 1);
    if (chapter !== undefined)
      show(steps.findIndex((s) => s.group === +chapter));
    if (mode !== undefined)
      show(steps.findIndex((s) => s.scene === "editor") + +mode);
    if (seasonIndex !== undefined)
      show(steps.findIndex((s) => s.scene === "weather") + +seasonIndex);
  });
  guide.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.ctrlKey && e.code === "KeyS") e.preventDefault();
    if (e.target.closest("input,textarea,[contenteditable]")) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      show(index + (e.key === "ArrowRight" ? 1 : -1));
    }
  });
  show(0);
  watch();
}

// The only input is a built-in fixture. Never call popup, bridge, or the agent from a lesson.
function practiceAlerts(host) {
  const examples = [
    ["star", "@luna · lumen"],
    ["download", "+12 · harbor-cli"],
    ["comment", "@mia · #42 · atlas-ui"],
    ["fork", "@riley · quartz"],
  ];
  let index = 0;
  host.innerHTML = `<div class="lessonHead flex">${I("BellRing",18)}${T("Уведомления","Notifications")}<span class="grow"></span><small>${T("Пример","Preview")}</small></div>
    <div class="noticeStage" aria-live="polite"></div>
    <button class="btn full" data-next-sample>${I("RefreshCw",16)}${T("Другой пример","Try another sample")}</button>`;
  const stage = host.querySelector(".noticeStage");
  const advance = () => {
    const [type,text] = examples[index++ % examples.length];
    const [icon,color] = events[type];
    const title = eventTitle(type);
    stage.innerHTML = `<div class="toast"></div>
      <div class="sampleFlow"></div>
      <div class="chatSample">
        <div class="flex"><span class="sampleSend">${I("Send",18)}</span><b>Telegram</b>
        <span class="grow"></span><small>@zyngit_agent</small></div>
        <div class="sampleMsg"><b>${title}</b><p>${text}</p><small>@orbit-lab</small></div>
      </div>`;
    renderNotice(stage.querySelector(".toast"), {icon,color,who:"@orbit-lab",title,text,en:prefs.en}, advance);
  };
  host.querySelector("[data-next-sample]").onclick = advance;
  advance();
}
