let tgDevice = null,
  tgError = "",
  tgBusy = false;
const telegram = (action, payload = {}) => call("bridge", { action, payload });
function tgReason(e) {
  return (
    {
      tg_code: T(
        "Код не найден. Отправьте /connect боту для нового кода.",
        "Code not found. Send /connect to the bot for a new code.",
      ),
      tg_format: T("Введите 16 символов кода.", "Enter the 16-character code."),
      tg_used: T(
        "Этот код уже использован. Запросите новый через /connect.",
        "Code already used. Send /connect for a new one.",
      ),
      tg_expired: T(
        "Прошло 5 минут. Откройте Telegram ещё раз или отправьте /connect.",
        "Five minutes have passed. Open Telegram again or send /connect.",
      ),
      tg_revoked: T(
        "Привязка отозвана. Подключитесь заново.",
        "Device disconnected. Connect again.",
      ),
      tg_network: T(
        "Сервер Telegram недоступен. Проверьте связь.",
        "Telegram relay unavailable. Check your connection.",
      ),
      tg_rate: T(
        "Слишком много запросов. Повторите через минуту.",
        "Too many requests. Try again in a minute.",
      ),
      tg_offline: T(
        "Привязка удалена с ПК. Отправьте /stop боту для отключения на сервере.",
        "Removed locally. Send /stop to the bot to disconnect on the server.",
      ),
      tg_exists: T(
        "Устройство уже подключено.",
        "This device is already linked.",
      ),
    }[String(e)] || errorText(e)
  );
}
async function mirrorNotice(data) {
  if (!tgDevice?.active) return;
  try {
    await telegram("notify", {
      title: data.title,
      text: data.text,
      who: data.who,
    });
    tgError = "";
    if (data.test) msg(T("Отправлено в Telegram", "Sent to Telegram"));
  } catch (e) {
    if (e === "tg_revoked") tgDevice = null;
    if (tgError !== String(e) || data.test) msg(tgReason(e));
    tgError = String(e);
  }
}
function telegramLine() {
  const note = tgError
    ? T("Проверить", "Check")
    : tgDevice?.active
      ? tgDevice.label
      : tgDevice
        ? T("Пауза", "Paused")
        : T("Подключить", "Connect");
  return `<button class="nav full" ${act(telegramSettings)}>${I("Send")} Telegram <span class="tgLabel cut">${esc(note)}</span>${I("ArrowRight", 15)}</button>`;
}
let linking = null;
async function followStart(session) {
  if (session !== linking || tgDevice) return;
  if (tgBusy) {
    setTimeout(() => followStart(session), 600);
    return;
  }
  if (Date.now() >= session.until) {
    finish("tg_expired");
    return;
  }
  function finish(reason) {
    linking = null;
    tgError = reason;
    if ($("pairCode")) telegramSettings();
    else {
      const badge = document.querySelector(".tgLabel");
      if (badge && tgDevice) badge.textContent = tgDevice.label;
      msg(
        reason
          ? tgReason(reason)
          : T("Telegram подключён", "Telegram connected"),
      );
    }
  }
  try {
    const result = await telegram("check");
    if (session !== linking) return;
    if (result) {
      tgDevice = result;
      finish("");
      return;
    }
    session.delay = 1550;
  } catch (e) {
    if (session !== linking) return;
    if (e !== "tg_network" && e !== "tg_rate") {
      finish(String(e));
      return;
    }
    session.delay = e === "tg_rate" ? 15000 : 4000;
  }
  setTimeout(() => followStart(session), session.delay);
}
function telegramSettings() {
  async function update(op) {
    if (tgBusy) return;
    const payload = {};
    if (op === "pair") {
      payload.code = clean($("pairCode").value);
      if (!/^[a-f0-9]{16}$/i.test(payload.code)) {
        msg(tgReason("tg_format"));
        return;
      }
      linking = null;
      $("verifyBox").inert = true;
      $("pairCode").value = "";
      $("pairCode").disabled = true;
      $("pairCode").placeholder = T("Проверяем код…", "Verifying code…");
    }
    const seq = dialogSeq;
    tgBusy = true;
    tgError = "";
    try {
      tgDevice = await telegram(op, payload);
      if (tgDevice) linking = null;
    } catch (e) {
      tgError = String(e);
      tgDevice = await telegram("status").catch(() => null);
    } finally {
      tgBusy = false;
    }
    if (seq === dialogSeq) telegramSettings();
  }
  const label = tgDevice?.label || "";
  const intro = `<div class="tgIntro flex"><div>${I("Send", 25)}</div><div class="grow"><b>@zyngit_agent</b><small>${T("Оповещения ZYNGIT", "ZYNGIT notifications")}</small></div></div>`;
  const clean = (text) => text.replace(/[\s\u200B\uFEFF-]/g, "");
  const openBot = async (copy = false) => {
    if (tgBusy) return;
    let seq = dialogSeq;
    tgBusy = true;
    const area = $("verifyBox");
    area.inert = true;
    try {
      if (!linking || linking.until <= Date.now()) {
        const result = await telegram("begin", { lang: T("ru", "en") });
        if (!result.href) {
          tgDevice = result;
          if (seq === dialogSeq) telegramSettings();
          return;
        }
        if (seq !== dialogSeq) return;
        linking = { href: result.href, until: Date.now() + 300000 };
        const session = linking;
        setTimeout(() => followStart(session), 950);
      }
      const href = linking.href;
      tgError = "";
      if (seq === dialogSeq) telegramSettings();
      try {
        if (copy) {
          await navigator.clipboard.writeText(href);
          msg(T("Личная ссылка скопирована", "Personal link copied"));
        } else await call("external", { href });
      } catch (e) {
        const link = $("botLink");
        if (link) {
          link.hidden = false;
          link.value = href;
          link.select();
        }
        if (!copy) msg(errorText(e));
      }
    } catch (e) {
      tgError = String(e);
      if (seq === dialogSeq) telegramSettings();
    } finally {
      tgBusy = false;
      area.inert = false;
    }
  };
  const disclosure = box(
    T(
      "После подтверждения через сервер ZYNGIT в этот чат будут отправляться тексты всплывающих уведомлений всех подключённых аккаунтов, включая названия приватных проектов и задач. Токены GitHub не передаются.",
      "After confirmation, the ZYNGIT relay sends popup text from all connected accounts to this chat, including private project and issue names. GitHub tokens stay on this PC.",
    ),
  );
  const connect = `<div class="stack" id="verifyBox">
  <p>${T("Нажмите «Запустить» в Telegram. Этот ПК подключится автоматически. Не пересылайте личную ссылку.", "Press Start in Telegram to connect this PC automatically. Keep your personal link private.")}</p>
  <div class="flex">${btn(T("Открыть Telegram", "Open Telegram"), () => openBot(), "ExternalLink", "btn grow primary")}${ib("Copy", T("Скопировать ссылку", "Copy link"), () => openBot(true))}</div>
  <input id="botLink" class="field" readonly hidden>
  ${linking ? `<div role="status" class="tgWait flex"><span></span>${T("Ждём нажатия «Запустить»…", "Waiting for you to press Start…")}</div>` : ""}
  <small>${T("В этот чат будут приходить уведомления всех аккаунтов, включая названия приватных проектов и задач.", "This chat will receive alerts for all accounts, including private project and issue names.")}</small>
  <details class="manualPair" ${tgError && !linking ? "open" : ""}><summary>${T("Ввести код вручную", "Enter code manually")}</summary>
  <p>${T("Отправьте /connect боту и вставьте код в течение 5 минут.", "Send /connect to the bot and paste the code within 5 minutes.")}</p>
  <div class="flex"><input id="pairCode" type="password" autocomplete="off" class="field grow" placeholder="${T("Одноразовый код", "One-time code")}">
  ${btn(T("Проверить код", "Verify code"), () => update("pair"), "KeyRound")}</div>
  </details></div>`;
  const on = tgDevice?.active;
  const controls = `<div class="box"><small>${T("Получатель", "Recipient")}</small><h2 class="cut">${esc(label)}</h2></div>
 ${on ? box(T("Дублируются оповещения всех аккаунтов, пока ZYNGIT работает. Команда /stop отключает все устройства чата.", "Popups from all accounts are mirrored while ZYNGIT runs. Use /stop to disconnect all devices.")) : disclosure}
 ${!prefs.notices ? box(T("Уведомления ZYNGIT выключены в настройках.", "ZYNGIT notifications are disabled in Settings.")) : ""}
 ${on ? btn(T("Отправить тест", "Send test"), () => testPopup(), "BellRing", "btn primary") : ""}
 ${btn(on ? T("Приостановить", "Pause") : T("Подтвердить и включить", "Confirm and enable"), () => update(on ? "pause" : "activate"), "Send", on ? "btn" : "btn primary")}
 ${btn(T("Отключить этот ПК", "Disconnect this PC"), () => update("unlink"), "X")}`;
  dlg(
    "Telegram",
    '<div class="stack">' +
      intro +
      (tgError ? box(tgReason(tgError)) : "") +
      (tgDevice ? controls : connect) +
      "</div>",
    false,
    settings,
  );
  const field = $("pairCode");
  if (field) {
    field.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void update("pair");
      }
    };
    field.onpaste = (e) => {
      const code = clean(e.clipboardData?.getData("text/plain") || "");
      if (/^[a-f0-9]{16}$/i.test(code)) {
        e.preventDefault();
        field.value = code;
        void update("pair");
      }
    };
  }
}
