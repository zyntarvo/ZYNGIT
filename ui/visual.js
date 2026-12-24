// Keep raw source per block. A switch between views alone must never rewrite a file.
function mountVisual(
  r,
  branch,
  onEdit = () => {
    dirty = true;
  },
) {
  const root = $("rich"),
    source = $("src"),
    bar = $("formatBar"),
    picker = $("insertPanel");
  const md = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    emDelimiter: "*",
  });
  md.addRule("strike", {
    filter: ["del", "s", "strike"],
    replacement: (t) => "~~" + t + "~~",
  });
  let originals = new WeakMap(),
    base = null,
    saved = null,
    changed = false;
  const html = (body) => renderMD(body, r, $("file").value, branch, true, true);
  // Asynchronous image recovery must not turn an untouched block into a source edit.
  const snapshot = (node) => {
    if (node.nodeType !== 1) return node.textContent;
    if (
      !node.matches("img[data-asset]") &&
      !node.querySelector("img[data-asset]")
    )
      return node.outerHTML;
    const clone = node.cloneNode(true);
    for (const img of [clone, ...clone.querySelectorAll("img[data-asset]")]) {
      if (!img.matches("img[data-asset]")) continue;
      img.removeAttribute("src");
      img.removeAttribute("class");
    }
    return clone.outerHTML;
  };
  function load() {
    if (base === source.value) return;
    base = source.value;
    changed = false;
    saved = null;
    root.replaceChildren();
    originals = new WeakMap();
    let gap = "",
      tokens = marked.lexer(base);
    for (const token of tokens) {
      if (token.type === "space") {
        gap += token.raw;
        continue;
      }
      let holder = document.createElement("div");
      const raw = token.raw;
      holder.innerHTML = html(marked.parser([token]));
      const part = holder.firstElementChild;
      if (!part.children.length && !part.textContent.trim()) {
        part.innerHTML =
          '<span contenteditable="false" class="preserved">' +
          T("Исходный блок", "Source block") +
          "</span>";
      }
      const nodes = Array.from(part.childNodes).filter(
        (n) => n.nodeType === 1 || n.textContent.trim(),
      );
      const group = {
        nodes,
        raw,
        gap,
        html: token.type === "html" || /<[a-z][^>]*>/i.test(raw),
        before: nodes.map(snapshot),
      };
      for (const n of nodes) {
        originals.set(n, group);
        root.append(n);
      }
      gap = "";
    }
    if (!root.firstChild) root.innerHTML = "<p><br></p>";
    root.scrollTop = 0;
  }
  function serialize(n, asHTML) {
    if (n.nodeType !== 1) return esc(n.textContent);
    const copy = n.cloneNode(true);
    for (const el of [copy, ...copy.querySelectorAll("*")]) {
      if (el.dataset.original !== undefined)
        el.setAttribute(
          el.tagName === "IMG" ? "src" : "href",
          el.dataset.original,
        );
      if (
        el.style.textAlign &&
        ["left", "center", "right"].includes(el.style.textAlign)
      )
        el.setAttribute("align", el.style.textAlign);
      for (const a of Array.from(el.attributes)) {
        if (
          ![
            "align",
            "src",
            "href",
            "alt",
            "title",
            "height",
            "width",
            "start",
            "colspan",
            "rowspan",
          ].includes(a.name)
        )
          el.removeAttribute(a.name);
      }
    }
    const clean = DOMPurify.sanitize(copy.outerHTML, {
      ALLOW_DATA_ATTR: false,
      USE_PROFILES: { html: true },
      FORBID_TAGS: [
        "style",
        "script",
        "form",
        "input",
        "iframe",
        "object",
        "embed",
      ],
    });
    if (
      asHTML ||
      copy.matches("[align],table,details,pre,blockquote") ||
      copy.querySelector("[align],img[width],table,details")
    )
      return clean;
    return md.turndown(clean);
  }
  function sync() {
    if (!changed) return;
    let parts = Array.from(root.childNodes),
      out = "",
      previousSame = false;
    for (let i = 0; i < parts.length; i++) {
      const n = parts[i],
        g = originals.get(n);
      const same =
        g &&
        g.nodes.every(
          (node, j) => parts[i + j] === node && g.before[j] === snapshot(node),
        );
      const raw = same ? g.raw : serialize(n, g?.html);
      if (same) i += g.nodes.length - 1;
      if (!raw) continue;
      let sep = g?.nodes[0] === n ? g.gap : "";
      if (out && !(out + sep).endsWith("\n\n") && (!same || !previousSame))
        sep = out.endsWith("\n") ? "\n" : "\n\n";
      out += sep + raw;
      previousSame = same;
    }
    if (base?.endsWith("\n") && !out.endsWith("\n")) out += "\n";
    source.value = out;
    changed = false;
    base = null;
  }
  const remember = () => {
    const sel = getSelection();
    if (
      sel.rangeCount &&
      root.contains(sel.anchorNode) &&
      root.contains(sel.focusNode)
    )
      saved = sel.getRangeAt(0).cloneRange();
  };
  function restore() {
    root.focus();
    const sel = getSelection();
    if (saved && root.contains(saved.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(saved);
    } else {
      const range = document.createRange();
      range.selectNodeContents(root);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }
  const changedNow = () => {
    changed = true;
    onEdit();
    remember();
    paint();
  };
  function command(cmd, value = null) {
    restore();
    document.execCommand("styleWithCSS", false, false);
    document.execCommand(cmd, false, value);
    remember();
    paint();
  }
  function paint() {
    for (let b of bar.querySelectorAll("[data-format]"))
      b.classList.toggle(
        "active",
        document.queryCommandState(b.dataset.format),
      );
  }
  function tool(label, title, fn, cmd = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = label;
    b.onmousedown = (e) => e.preventDefault();
    b.onclick = fn;
    if (cmd) b.dataset.format = cmd;
    bar.append(b);
  }
  function divider() {
    bar.insertAdjacentHTML("beforeend", '<span class="separator"></span>');
  }
  const icons = {
    image:
      '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.6"/><path d="m4 18 5-5 3 3 4-5 5 5"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',
    list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>',
    ordered:
      '<path d="M10 5h11M10 12h11M10 19h11M2 4l2-1v5m-2 6c0-3 5-2 3 1l-3 4h4"/>',
    center: '<path d="M3 5h18M7 10h10M3 15h18M7 20h10"/>',
    left: '<path d="M3 5h18M3 10h10M3 15h18M3 20h10"/>',
  };
  const svg = (name) =>
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">' +
    icons[name] +
    "</svg>";
  function insert(image, existing = null) {
    remember();
    const selection = getSelection().toString();
    if (!existing && !image)
      existing = saved?.startContainer.parentElement?.closest("a");
    const src = existing?.dataset.original || "",
      alt = image ? existing?.alt : existing?.textContent || selection;
    picker.hidden = false;
    picker.innerHTML = `<input class="field" id="assetUrl" placeholder="${image ? T("Путь в репозитории или HTTPS", "Repository path or HTTPS") : T("Ссылка или путь", "URL or path")}" value="${esc(src)}">
  <input class="field" id="assetName" placeholder="${image ? T("Описание", "Alt text") : T("Текст", "Link text")}" value="${esc(alt)}">
  ${image ? '<input type="number" min="1" max="4096" class="field" id="assetWidth" placeholder="px" value="' + esc(existing?.getAttribute("width")) + '">' : ""}
  <button class="btn primary" id="insertApply">${T("Применить", "Apply")}</button>
  <button class="ib" id="insertCancel">${I("X")}</button>`;
    $("assetUrl").focus();
    $("insertCancel").onclick = () => {
      picker.hidden = true;
      restore();
    };
    $("insertApply").onclick = () => {
      const url = $("assetUrl").value.trim(),
        name = $("assetName").value,
        width = $("assetWidth")?.value;
      if (
        !url ||
        (/^[a-z][a-z\d+.-]*:/i.test(url) && !/^https:\/\//i.test(url)) ||
        (width && !(Number(width) > 0 && Number(width) <= 4096))
      ) {
        msg(errorText("invalid"));
        return;
      }
      const tmp = document.createElement("div");
      tmp.innerHTML = html(
        image
          ? '<img src="' +
              esc(url) +
              '" alt="' +
              esc(name) +
              '"' +
              (width ? ' width="' + Number(width) + '"' : "") +
              ">"
          : '<a href="' + esc(url) + '">' + esc(name || url) + "</a>",
      );
      let el = tmp.querySelector(image ? "img" : "a");
      if (!el?.dataset.original || (image && !el.hasAttribute("src"))) {
        msg(
          T(
            "Укажите путь в репозитории или адрес изображения GitHub.",
            "Use a repository path or a GitHub image URL.",
          ),
        );
        return;
      }
      picker.hidden = true;
      if (existing && root.contains(existing)) {
        saved = document.createRange();
        saved.selectNode(existing);
      }
      command("insertHTML", el.outerHTML);
      changedNow();
    };
    picker.onkeydown = (e) => {
      if (e.key === "Enter") $("insertApply").click();
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        $("insertCancel").click();
      }
    };
  }
  tool("↶", T("Отменить", "Undo"), () => command("undo"));
  tool("↷", T("Повторить", "Redo"), () => command("redo"));
  divider();
  for (let [t, v] of [
    ["¶", "p"],
    ["H1", "h1"],
    ["H2", "h2"],
    ["H3", "h3"],
  ])
    tool(t, v === "p" ? T("Абзац", "Paragraph") : t, () =>
      command("formatBlock", v),
    );
  divider();
  for (let [label, title, c] of [
    ["<b>B</b>", T("Полужирный", "Bold"), "bold"],
    ["<i>I</i>", T("Курсив", "Italic"), "italic"],
    ["<s>S</s>", T("Зачёркнутый", "Strikethrough"), "strikeThrough"],
    [svg("list"), T("Список", "Bullets"), "insertUnorderedList"],
    [svg("ordered"), T("Нумерация", "Numbered list"), "insertOrderedList"],
    [svg("left"), T("По левому краю", "Align left"), "justifyLeft"],
    [svg("center"), T("По центру", "Center"), "justifyCenter"],
  ])
    tool(label, title, () => command(c), c);
  divider();
  tool("❞", T("Цитата", "Quote"), () => command("formatBlock", "blockquote"));
  tool("&lt;/&gt;", T("Блок кода", "Code block"), () =>
    command("formatBlock", "pre"),
  );
  tool(svg("link"), T("Ссылка", "Link"), () => insert(false));
  tool(svg("image"), T("Изображение", "Image"), () => insert(true));
  tool("T×", T("Убрать форматирование", "Clear formatting"), () =>
    command("removeFormat"),
  );
  root.oninput = changedNow;
  root.onkeyup = root.onmouseup = () => {
    remember();
    paint();
  };
  root.onpaste = (e) => {
    e.preventDefault();
    remember();
    command("insertText", e.clipboardData.getData("text/plain"));
  };
  root.ondrop = (e) => e.preventDefault();
  root.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.target.tagName === "IMG") insert(true, e.target);
    else if (e.target.closest("a")) insert(false, e.target.closest("a"));
  };
  return { sync, load };
}
