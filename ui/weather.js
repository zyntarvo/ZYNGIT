let stopWeather = () => {};
const seasonNames = ["winter", "spring", "summer", "autumn"];
function currentSeason(now = new Date()) {
  return seasonNames.includes(prefs.season)
    ? prefs.season
    : seasonNames[Math.floor(((now.getMonth() + 1) % 12) / 3)];
}
function weatherSettings() {
  const names = T(
    ["Авто", "Зима", "Весна", "Лето", "Осень"],
    ["Auto", "Winter", "Spring", "Summer", "Autumn"],
  );
  return (
    '<div class="season seg flex">' +
    ["auto", ...seasonNames]
      .map((v, i) =>
        btn(
          names[i],
          async () => {
            prefs.season = v;
            await persist();
            renderCards();
            settings();
          },
          "",
          "btn" + (prefs.season === v ? " active" : ""),
        ),
      )
      .join("") +
    "</div>"
  );
}
function startWeather(host) {
  stopWeather();
  stopWeather = prefs.weather ? mountWeather(host, currentSeason) : () => {};
}
function mountWeather(host, selected) {
  const active = new Map(),
    ctrl = new AbortController(),
    opts = { passive: true, signal: ctrl.signal };
  let pointer = null,
    request = 0,
    previous = 0,
    season = selected();
  const observer = new IntersectionObserver(
    (entries) => {
      if (ctrl.signal.aborted) return;
      for (const entry of entries) {
        const card = entry.target;
        if (entry.isIntersecting && !active.has(card)) {
          const canvas = document.createElement("canvas");
          canvas.className = "weather";
          canvas.ariaHidden = "true";
          card.prepend(canvas);
          active.set(card, {
            canvas,
            ctx: canvas.getContext("2d"),
            seed: Math.random() * 10,
            particles: [],
          });
        } else if (!entry.isIntersecting) {
          active.get(card)?.canvas.remove();
          active.delete(card);
        }
      }
      schedule();
    },
    { root: host },
  );
  for (const el of host.querySelectorAll(".card")) observer.observe(el);
  host.addEventListener(
    "pointermove",
    (e) => {
      pointer = { x: e.clientX, y: e.clientY };
    },
    opts,
  );
  host.addEventListener("pointerleave", () => (pointer = null), opts);
  function schedule() {
    if (active.size && !request && !document.hidden)
      request = requestAnimationFrame(frame);
  }
  document.addEventListener("visibilitychange", schedule, opts);
  function frame(ms) {
    request = 0;
    if (ms - previous >= 32) {
      const dt = Math.min(0.05, (ms - previous) / 1000);
      previous = ms;
      const next = selected();
      for (const state of active.values()) {
        let { canvas, ctx, seed } = state;
        const rect = canvas.getBoundingClientRect(),
          w = rect.width,
          h = rect.height,
          scale = Math.min(2, devicePixelRatio);
        if (w < 1 || h < 1) continue;
        if (
          canvas.width !== Math.round(w * scale) ||
          canvas.height !== Math.round(h * scale) ||
          next !== season
        ) {
          canvas.width = Math.round(w * scale);
          canvas.height = Math.round(h * scale);
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          state.particles = [];
        }
        canvas.dataset.season = next;
        ctx.clearRect(0, 0, w, h);
        const x = pointer ? pointer.x - rect.left : -200,
          y = pointer ? pointer.y - rect.top : -200;
        const t = ms / 1000 + seed;
        const close = x >= 0 && x <= w && y >= 0 && y <= h + 18;
        const target =
          w * 0.69 +
          (close ? (x - w * 0.55) * 0.17 : Math.sin(t * 0.35) * w * 0.025);
        state.sun =
          (state.sun ?? target) + (target - (state.sun ?? target)) * dt * 3;
        if (next === "summer") summer(ctx, w, h, t, state.sun, close);
        if (next === "spring") spring(ctx, w, h, t, x, y);
        floaters(ctx, w, h, t, dt, state.particles, x, y, next);
      }
      season = next;
    }
    schedule();
  }
  return () => {
    ctrl.abort();
    observer.disconnect();
    cancelAnimationFrame(request);
    for (const st of active.values()) st.canvas.remove();
    active.clear();
  };
}
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function summer(c, w, h, t, x, close) {
  c.save();
  const radius =
    Math.min(13, h * 0.19) *
    (1 + 0.035 * Math.cos(t * 1.8) + (close ? 0.035 : 0));
  const y = h * 0.28 + Math.sin(t * 0.78) * 1.8;
  glow(c, x, y, radius * 6.6, close ? "#ffab4650" : "#ff932635");
  glow(c, x, y, radius * 2.35, "#ffba4d82");
  const sun = c.createLinearGradient(x, y - radius, x, y + radius);
  sun.addColorStop(0, "#fffbd4");
  sun.addColorStop(0.4, "#ffdd7d");
  sun.addColorStop(1, "#ff884a");
  c.fillStyle = sun;
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#fffac36b";
  c.lineWidth = 0.8;
  c.stroke();
  // Stagger the flights so a few birds are always approaching the horizon.
  for (let i = 0; i < 6; i++) {
    const p = (t / 9.6 + [0, 0.11, 0.21, 0.5, 0.62, 0.73][i]) % 1;
    const bx = x - (1 - p) * Math.min(w * 0.324, 218);
    const by =
      y +
      (1 - p) * (h * [-0.15, -0.04, -0.115][i % 3]) +
      Math.sin(t * 1.55 + i * 4 + p * 4) * 2.4;
    const wing = -2.3 - 2.4 * Math.sin(t * 6.1 + i * 2.7);
    const size = Math.min(1, h / 82) * (1.1 - 0.69 * p);
    c.save();
    c.translate(bx, by);
    c.scale(size, size);
    c.rotate(0.11 * Math.sin(i + t * 1.4));
    c.globalAlpha = 0.93 * Math.min(1, p * 11, (1 - p) * 20);
    const silhouette = Math.max(0, Math.min(1, (bx - x + radius * 2) / radius));
    c.fillStyle =
      "rgb(" +
      [
        255 - 222 * silhouette,
        238 - 209 * silhouette,
        204 - 159 * silhouette,
      ].join(",") +
      ")";
    c.beginPath();
    c.moveTo(-8, wing);
    c.quadraticCurveTo(-3.2, wing - 1, 0, -0.6);
    c.quadraticCurveTo(3.2, wing - 1, 8, wing + 0.6);
    c.quadraticCurveTo(3.9, wing + 0.9, 0, 1.75);
    c.quadraticCurveTo(-3.8, wing + 0.7, -8, wing);
    c.fill();
    c.restore();
  }
  // Each crest occludes the disc. Fade the water into the original card tint.
  const horizon = h * 0.336,
    span = Math.min(w * 0.32, 220);
  const crest = (d, i) =>
    horizon +
    i * 3.35 +
    Math.sin(d * 0.044 + t * (0.77 + i * 0.11) + i * 2) * 1.85 +
    Math.sin(d * 0.023 - t * 0.81 + i * 2.5) *
      Math.min(7, 1.6 + Math.abs(d) * 0.05);
  const sea = c.createLinearGradient(x - span, 0, x + span, 0);
  sea.addColorStop(0, "#24395600");
  sea.addColorStop(0.38, "#284560");
  sea.addColorStop(0.5, "#463b58");
  sea.addColorStop(0.66, "#1c4153");
  sea.addColorStop(1, "#15374c00");
  const edge = c.createLinearGradient(x - span, 0, x + span, 0);
  edge.addColorStop(0, "#73ccff00");
  edge.addColorStop(0.34, "#8bcdf378");
  edge.addColorStop(0.48, "#ffc693");
  edge.addColorStop(0.52, "#ffe8ae");
  edge.addColorStop(0.7, "#75e2f591");
  edge.addColorStop(1, "#73ccff00");
  for (let i = 0; i < 6; i++) {
    const path = new Path2D();
    for (let d = -span; d <= span; d += 3) path.lineTo(x + d, crest(d, i));
    c.globalAlpha = 1 - i * 0.12;
    c.lineWidth = i === 0 ? 1.25 : 0.85;
    c.strokeStyle = edge;
    c.stroke(path);
    path.lineTo(x + span, h);
    path.lineTo(x - span, h);
    c.fillStyle = sea;
    c.fill(path);
  }
  for (let i = 0; i < 10; i++) {
    const phase = t * 1.7 + i * 4.9;
    const dx = Math.sin(phase) * radius * 0.62;
    c.globalAlpha = (0.72 + 0.24 * Math.sin(phase)) * (1 - i / 11);
    c.fillStyle = "#ffe1a5";
    c.beginPath();
    c.ellipse(
      x + dx,
      horizon + 3 + i * 2.05 + Math.cos(phase),
      radius * (0.7 + 0.35 * Math.sin(phase * 1.5)),
      0.65,
      0,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  const fade = c.createLinearGradient(
    0,
    horizon,
    0,
    horizon + Math.min(h * 0.5, 38),
  );
  fade.addColorStop(0, "black");
  fade.addColorStop(0.36, "#000b");
  fade.addColorStop(1, "transparent");
  c.globalCompositeOperation = "destination-in";
  c.globalAlpha = 1;
  c.fillStyle = fade;
  c.fillRect(0, 0, w, h);
  c.restore();
}
function leaf(c, x, y, a, s, color) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, s);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(3, -5, 9, -4, 13, 0);
  c.bezierCurveTo(9, 4, 5, 5, 0, 0);
  c.fill();
  c.strokeStyle = "#ffe4b04a";
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(10, 0);
  c.stroke();
  c.restore();
}
function spring(c, w, h, t, mx, my) {
  c.save();
  const cycle = (t % 14) / 14,
    progress = Math.min(1, cycle * 2.4);
  c.globalAlpha = Math.min(0.82, (1 - cycle) * 7);
  const span = Math.min(w * 0.52, 340),
    base = w * 0.92;
  const pt = (u) => [
    base - span * u,
    2 + 18 * Math.sin(u * 2.9) + Math.sin(u * 9 + t) * 3,
  ];
  c.strokeStyle = "#a6c992a0";
  c.lineWidth = 1.7;
  c.beginPath();
  for (let i = 0; i <= 50 * progress; i++) c.lineTo(...pt(i / 50));
  c.stroke();
  for (let i = 0; i < 12; i++) {
    const u = (i + 1) / 13,
      [x, y] = pt(u),
      a = (i % 2 ? 1 : -1) * 0.7 + Math.sin(t * 1.7 + i) * 0.1;
    const k = Math.max(0, Math.min(1, (progress - u) * 9)),
      dx = x - 13 * k,
      dy = y + Math.sin(a) * 16 * k;
    if (!k) continue;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(dx, y, dx, dy);
    c.stroke();
    const near = Math.max(0, 1 - Math.hypot(mx - dx, my - dy) / 70);
    leaf(
      c,
      dx,
      dy,
      Math.PI - a - near * 0.7,
      k * (1.15 + near * 0.4),
      i % 3 ? "#78c9a6" : "#c2db88",
    );
    leaf(c, dx + 4, dy, Math.PI + a, k * 0.76, "#63a6a1");
    if (i % 3 === 0) glow(c, dx, dy, 6, "#ffcceadb");
  }
  c.restore();
}
function floaters(c, w, h, t, dt, ps, mx, my, season) {
  const snow = season === "winter",
    fall = season === "autumn",
    warm = season === "summer";
  const count = Math.ceil(w / (snow ? 16 : fall ? 23 : 47));
  while (ps.length < count) {
    let z = Math.random();
    ps.push({
      x: Math.random() * w,
      y: Math.random() * h,
      z,
      vx: 0,
      vy: 0,
      drop: fall && Math.random() > 0.21,
    });
  }
  c.save();
  for (const p of ps) {
    let dx = p.x - mx,
      dy = p.y - my,
      d = Math.hypot(dx, dy) || 1;
    if (d < 70) {
      const f = ((1 - d / 70) * 820 * dt) / d;
      p.vx += dx * f;
      p.vy += dy * f;
    }
    const damp = Math.exp(-3.4 * dt);
    p.vx *= damp;
    p.vy *= damp;
    const z = p.z,
      phase = z * 90 + t;
    p.x +=
      dt * (p.vx + (p.drop ? -46 : Math.sin(phase) * 11 + (fall ? 13 : 4)));
    p.y +=
      dt *
      (p.vy + (p.drop ? 155 + z * 100 : (snow ? 14 : fall ? 9 : -4) * (1 + z)));
    if (p.x > w + 10) p.x = -9;
    if (p.x < -10) p.x = w + 9;
    if (p.y > h + 6) {
      p.y = -5;
      p.x = Math.random() * w;
    }
    if (p.y < -6) {
      p.y = h + 4;
      p.x = Math.random() * w;
    }
    const x = p.x,
      y = p.y;
    c.globalAlpha = (0.32 + 0.45 * z) * (0.86 + 0.14 * Math.sin(phase));
    if (p.drop) {
      c.strokeStyle = "#9abfe985";
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 2.4, y - 10);
      c.stroke();
    } else if (fall)
      leaf(
        c,
        x,
        y,
        phase * 0.8,
        0.55 + z * 0.4,
        z > 0.5 ? "#ea9d59" : "#e67253",
      );
    else {
      c.fillStyle = snow ? "#e5f6ff" : warm ? "#ffe298" : "#ffd6f1";
      c.beginPath();
      c.arc(x, y, 0.6 + z * 1.25, 0, Math.PI * 2);
      c.fill();
      if (z > 0.83) glow(c, x, y, 6, snow ? "#bddfff88" : "#ffe7ba80");
    }
  }
  c.restore();
}
