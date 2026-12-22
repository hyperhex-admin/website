/* ------------------------------------------------------------------ *
 * LIVE WIDGETS — seven smoked-glass factory widgets.
 * Plain-JS port of the "Paper Widgets (Cables)" motion spec.
 *
 * Every frame is a pure function of time t (seconds): each widget
 * registers a writer that sets its own elements from t. The intro and the
 * one-off moments (toggle, calendar roll) play once, in the first ~7 s;
 * after that t keeps growing and only the live details move (equaliser,
 * timer, counters, shimmer, the products player skipping through all four
 * products every few seconds), so nothing restarts. The clock
 * runs while the section is in view and pauses when it leaves.
 * window.__render(t) draws any moment (for frame-by-frame export).
 *
 * To change the words and numbers, edit CONTENT below.
 * ------------------------------------------------------------------ */
(function () {
  "use strict";

  const root = document.getElementById("pwStage");
  const frameEl = document.getElementById("pwFrame");
  if (!root || !frameEl) return;

  /* ============================ CONTENT ============================ */
  const today = new Date();
  const CONTENT = {
    // Track record (About stats): counts up to 17+, the arc runs Discover → Deploy
    gauge: {
      label: "Track record",
      range: "8 industry verticals",
      temp: 17, // counts up from 0
      suffix: "+",
      status: "Projects delivered",
      from: "Discover",
      to: "Deploy",
    },
    // Our products: the player skips through all four, round and round.
    // icon is a key of PRODUCT_ICONS (the same symbols as the Products section).
    line: {
      label: "Our products",
      jobs: [
        { title: "ERP", icon: "erp", detail: "ERPNext-powered · Enterprise", length: 228, from: 72 },
        { title: "Ghost Jobs", icon: "ghost", detail: "AI job-post checker · Beta", length: 196, from: 0 },
        { title: "CBM Calculator", icon: "cbm", detail: "Freight volume · Free", length: 174, from: 0 },
        { title: "Sign", icon: "sign", detail: "Documenso-powered · E-Signature", length: 245, from: 0 },
      ],
    },
    // Build step: iterative sprints with weekly demos
    // a live clock: the visitor's current time shifted by offsetHours
    timer: { label: "Next demo", offsetHours: -5, caption: "Weekly sprint demo" },
    // Custom ERP: a production dashboard
    output: {
      label: "ERP · Production",
      count: 8240,
      goal: "units of 10,000 target · 82%",
      days: ["M", "T", "W", "T", "F", "S", "S"], // the last one is today
      heights: [0.62, 0.84, 0.48, 0.92, 0.7, 0.36, 0.82],
    },
    // Industrial protocols from the tech stack
    machines: {
      label: "Live connections",
      devices: [
        { icon: "cog", name: "OPC-UA", level: 0.64, active: true },
        { icon: "press", name: "MQTT", level: 0.38, active: false },
        { icon: "arm", name: "Modbus", level: 0.91, active: false },
      ],
    },
    // How We Work: the four delivery steps
    schedule: {
      weekday: today.toLocaleDateString("en-US", { weekday: "long" }),
      day: String(today.getDate()),
      month: today.toLocaleDateString("en-US", { month: "long" }),
      summary: "Your project plan",
      events: [
        { time: "Wk 1", title: "Discover", detail: "Flow & pain points" },
        { time: "Wk 2", title: "Architect", detail: "Design & roadmap" },
        { time: "Wk 3", title: "Build", detail: "Sprints · weekly demos" },
        { time: "Wk 8", title: "Deploy & Own", detail: "Go-live, training, support" },
      ],
      chips: ["this week", "next week"],
    },
    // Factory automation service
    auto: {
      label: "Factory automation",
      off: { state: "Off", caption: "Tap to automate" },
      on: { state: "On", caption: "Node-RED · PLCs in sync" },
    },
  };

  /* ============================ MOTION ============================ */
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const inOut = (t) => {
    t = clamp(t);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };
  const out = (t) => {
    t = clamp(t);
    return 1 - Math.pow(1 - t, 3);
  };
  const back = (t) => {
    t = clamp(t);
    const c = 1.5;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  };
  const seg = (t, a, b, f = inOut) => f((t - a) / (b - a));
  const clock = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

  /* =========================== TIMELINE =========================== */
  const STILL_AT = 5.3;
  const ENTER_START = 0.1, ENTER_END = 0.75, ENTER_STAGGER = 0.08;
  const ENTER_RISE = 22, ENTER_SCALE = 0.955, ENTER_GROW = 0.045;
  const TEMP_COUNT = [1.0, 2.2], SUN_RISE = [1.2, 2.8], SUN_SHOW = [1.2, 1.4], SUN_SHARE = 0.62;
  const GLOW_R = 12, GLOW_PULSE = 3, GLOW_SPEED = 3;
  const EQ_ON = 1.2, EQ_REST = 3, EQ_MIN = 4, EQ_RANGE = 10, EQ_SPEED = 5, EQ_SPREAD = 1.7;
  const PROGRESS_IN = [1.1, 1.6], PLAY_FROM = 1.2, SKIP = 6.0, SKIP_EVERY = 5;
  const COVER_SHIFT = -40, COVER_SHRINK = 0.06, COVER_FADE = 0.9, PRESS_SCALE = 0.12, PRESS_WASH = 0.07;
  const TIMER_START = 1.4, TICKS_IN = [0.9, 1.6], TICK_FADE = 60, TICK_LAG = 0.6;
  const STEPS_COUNT = [1.3, 2.7], STEPS_BARS = [1.4, 2.0], STEPS_BAR_STAGGER = 0.08, STEPS_WALK = 6, STEPS_RATE = 3;
  const BATTERY_FILL = [1.5, 2.5], BATTERY_STAGGER = 0.12, CHARGE_FROM = 2.6, CHARGE_RATE = 0.004;
  const SHIMMER_SPEED = 0.55, SHIMMER_FROM = -30, SHIMMER_SPAN = 130;
  const BOLT_FROM = 2.4, BOLT_BASE = 0.6, BOLT_PULSE = 0.4, BOLT_SPEED = 4;
  const EVENTS_IN = [1.5, 2.1], EVENTS_STAGGER = 0.1, EVENTS_RISE = 12, ROLL = 6.6, CHIP_IN = [2.2, 2.5];
  const FOCUS_ON = 4.4, MOON_TURN = -40, MOON_SWELL = 0.08, TOGGLE_DIP = 0.06;

  /* ============================ LAYOUT ============================ */
  const STAGE = 1080;
  const ARC = "M8 76 C 60 -14, 188 -14, 240 76";
  const PROGRESS_X = 300, PROGRESS_W = 288, COVER_W = 248;
  const DIAL = 200, TICK_IN = 86, TICK_OUT = 96, TICK_OUT_MAJOR = 99, TICK_W = 1.4, TICK_W_MAJOR = 2;
  const ROW_PITCH = 76, CHIP_TOP = 16, KNOB_TRAVEL = 26;

  /* ============================ HELPERS =========================== */
  const writers = [];
  const onFrame = (fn) => writers.push(fn);
  const draw = (t) => {
    for (const w of writers) w(t);
  };

  function h(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const NS = "http://www.w3.org/2000/svg";
  function s(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* Small icons on a 24-unit grid, in currentColor */
  const solid = (d) => `<path d="${d}" fill="currentColor"/>`;
  const stroke = (d) =>
    `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ICONS = {
    prev: solid("M7 6h2v12H7zM20 6v12l-9-6z"),
    pause: solid("M7 5h4v14H7zM13 5h4v14h-4z"),
    next: solid("M15 6h2v12h-2zM4 6v12l9-6z"),
    bolt: solid("M13 2 4 14h7l-1 8 9-12h-7z"),
    cog:
      '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      stroke("M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"),
    press: stroke("M5 3h14v4H5zM12 7v6M8 13h8M7 21v-4h10v4M4 21h16"),
    arm:
      stroke("M5 21h9M9.5 21v-4l3.5-6 5 2.5M13 11l-1.5-5") +
      '<circle cx="13" cy="11" r="1.6" fill="currentColor"/><circle cx="9.5" cy="17" r="1.6" fill="currentColor"/>',
    gear: solid(
      "M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L14.9 3h-4l-.4 2.9a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.4 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.9h4l.4-2.9a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM12.9 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"
    ),
  };
  /* Product symbols on a 48-unit grid, copied from the Products section */
  const PRODUCT_ICONS = {
    erp:
      '<rect x="4" y="8" width="40" height="32" rx="2" stroke="currentColor" stroke-width="2"/>' +
      '<path d="M14 20h20M14 28h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="36" cy="28" r="3" stroke="currentColor" stroke-width="2"/>',
    ghost:
      '<path d="M24 6C14 6 8 14 8 22v16l4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3V22c0-8-6-16-16-16z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="19" cy="20" r="2" fill="currentColor"/><circle cx="29" cy="20" r="2" fill="currentColor"/>',
    cbm:
      '<path d="M24 5l16 9v20L24 43 8 34V14L24 5z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M8 14l16 9 16-9M24 23v20" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    sign:
      '<path d="M6 42l3-9 24-24 6 6L15 39l-9 3z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M30 12l6 6M24 20l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  };
  function productIcon(name, size, parent) {
    const wrap = document.createElementNS(NS, "svg");
    wrap.setAttribute("width", size);
    wrap.setAttribute("height", size);
    wrap.setAttribute("viewBox", "0 0 48 48");
    wrap.setAttribute("fill", "none");
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = PRODUCT_ICONS[name];
    parent.appendChild(wrap);
    return wrap;
  }

  function icon(name, size, parent) {
    const wrap = document.createElementNS(NS, "svg");
    wrap.setAttribute("width", size);
    wrap.setAttribute("height", size);
    wrap.setAttribute("viewBox", "0 0 24 24");
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = ICONS[name];
    parent.appendChild(wrap);
    return wrap;
  }

  /* A glass tile on the 3 × 3 grid that rises in, in turn */
  function tile(index, col, row, opts = {}) {
    const el = h(
      "div",
      "pw-tile" + (opts.wide ? " pw-wide" : "") + (opts.open ? " pw-open" : "") + (opts.cls ? " " + opts.cls : ""),
      root
    );
    el.style.setProperty("--col", col);
    el.style.setProperty("--row", row);
    onFrame((t) => {
      const k = seg(t, ENTER_START + index * ENTER_STAGGER, ENTER_END + index * ENTER_STAGGER, out);
      el.style.opacity = String(k);
      el.style.transform = `translateY(${(1 - k) * ENTER_RISE}px) scale(${ENTER_SCALE + ENTER_GROW * k})`;
    });
    return el;
  }

  function label(parent, text) {
    const l = h("div", "pw-label", parent);
    h("i", "pw-dot", l);
    l.appendChild(document.createTextNode(text));
    return l;
  }

  /* ===================== 1. GAUGE (weather) ====================== */
  (function () {
    const C = CONTENT.gauge;
    const T = tile(0, 0, 0);
    label(T, C.label);
    h("div", "pw-w-range", T, C.range);
    const temp = h("div", "pw-w-temp", T);
    h("div", "pw-w-sky", T, C.status);
    const svg = s("svg", { class: "pw-w-arc", width: 248, height: 86, viewBox: "0 0 248 86", "aria-hidden": "true" }, T);
    const path = s("path", { d: ARC, class: "pw-w-dotted", "stroke-width": 1.6, "stroke-dasharray": "2 4" }, svg);
    s("line", { x1: 0, x2: 248, y1: 76, y2: 76, class: "pw-w-horizon" }, svg);
    const arc = s(
      "path",
      { d: ARC, class: "pw-w-lit", "stroke-width": 2.4, pathLength: 1, "stroke-dasharray": 1, "stroke-dashoffset": 1 },
      svg
    );
    s("circle", { class: "pw-w-portlit", cx: 8, cy: 76, r: 4 }, svg);
    s("circle", { class: "pw-w-port", cx: 240, cy: 76, r: 4 }, svg);
    const glow = s("circle", { class: "pw-w-glow", r: 14 }, svg);
    const sun = s("circle", { class: "pw-w-sun", r: 6 }, svg);
    h("div", "pw-w-time pw-w-from", T, C.from);
    h("div", "pw-w-time pw-w-to", T, C.to);
    const total = path.getTotalLength();

    onFrame((t) => {
      temp.textContent = Math.round(C.temp * seg(t, TEMP_COUNT[0], TEMP_COUNT[1], out)) + (C.suffix ?? "°");
      const k = SUN_SHARE * seg(t, SUN_RISE[0], SUN_RISE[1]);
      arc.setAttribute("stroke-dashoffset", String(1 - k));
      const p = path.getPointAtLength(total * k);
      sun.setAttribute("cx", p.x);
      sun.setAttribute("cy", p.y);
      glow.setAttribute("cx", p.x);
      glow.setAttribute("cy", p.y);
      glow.setAttribute("r", String(GLOW_R + GLOW_PULSE * Math.sin(t * GLOW_SPEED)));
      const show = String(seg(t, SUN_SHOW[0], SUN_SHOW[1]));
      sun.setAttribute("opacity", show);
      glow.setAttribute("opacity", show);
    });
  })();

  /* ================ 2. PRODUCTION LINE (now playing) ================ */
  (function () {
    const C = CONTENT.line;
    const JOBS = C.jobs;
    const N = JOBS.length;
    const T = tile(1, 1, 0, { wide: true, cls: "pw-player" });
    const cover = h("div", "pw-np-cover", T);
    // one cover per product: its symbol, big and glowing, plus "01 / 04 · ERP"
    const arts = JOBS.map((job, i) => {
      const art = h("div", "pw-np-art", cover);
      productIcon(job.icon, 104, h("div", "pw-np-symbol", art));
      h("div", "pw-np-aRule", art);
      h("div", "pw-np-aMark", art, `${String(i + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")} · ${job.title}`);
      return art;
    });
    // all four symbols in a row, the playing one lit
    const strip = h("div", "pw-np-strip", cover);
    const chips = JOBS.map((job) => {
      const chip = h("div", "pw-np-chip", strip);
      productIcon(job.icon, 16, chip);
      return chip;
    });
    label(T, C.label);
    const eqBox = h("div", "pw-np-eq", T);
    const eq = [0, 1, 2, 3, 4].map((i) => {
      const b = h("div", "pw-np-eqBar", eqBox);
      b.style.setProperty("--i", i);
      return b;
    });
    const title = h("div", "pw-np-title", T);
    const artist = h("div", "pw-np-artist", T);
    const progress = h("div", "pw-np-progress", T);
    const fill = h("div", "pw-np-fill", progress);
    const knob = h("div", "pw-np-knob", T);
    const elapsed = h("div", "pw-np-time pw-np-elapsed", T);
    const length = h("div", "pw-np-time pw-np-length", T);
    icon("prev", 20, h("div", "pw-np-button pw-np-prev", T));
    icon("pause", 20, h("div", "pw-np-play", T));
    const next = h("div", "pw-np-button pw-np-next", T);
    icon("next", 20, next);

    onFrame((t) => {
      const on = t > EQ_ON;

      // skips happen at SKIP, then every SKIP_EVERY seconds: ERP → Ghost Jobs → CBM → Sign → ERP …
      const n = t < SKIP ? -1 : Math.floor((t - SKIP) / SKIP_EVERY); // skips so far, minus one
      const since = n < 0 ? -1 : t - (SKIP + n * SKIP_EVERY); // seconds since the latest skip
      const toNext = SKIP + (n + 1) * SKIP_EVERY - t; // seconds until the next one
      const cur = (n + 1) % N;
      const prev = (n + N) % N;

      // the new cover slides in over the old one, which drifts left and fades
      const sw = n < 0 ? 1 : seg(since, 0.1, 0.6);
      arts.forEach((art, i) => {
        if (i === cur) {
          art.style.zIndex = "2";
          art.style.opacity = "1";
          art.style.transform = `translateX(${(1 - sw) * COVER_W}px)`;
        } else if (i === prev && n >= 0) {
          art.style.zIndex = "1";
          art.style.opacity = String(1 - sw * COVER_FADE);
          art.style.transform = `translateX(${COVER_SHIFT * sw}px) scale(${1 - COVER_SHRINK * sw})`;
        } else {
          art.style.zIndex = "0";
          art.style.opacity = "0";
        }
      });

      const showCur = n < 0 || since > 0.3;
      const job = JOBS[showCur ? cur : prev];
      chips.forEach((chip, i) => chip.classList.toggle("pw-np-chipOn", i === (showCur ? cur : prev)));
      title.textContent = job.title;
      artist.textContent = job.detail;
      const dip = String(1 - seg(since, 0.2, 0.32) * (1 - seg(since, 0.32, 0.55)));
      title.style.opacity = dip;
      artist.style.opacity = dip;
      length.textContent = clock(job.length);

      let pos;
      if (n < 0) pos = job.from + (t - PLAY_FROM); // first track, from the intro
      else if (showCur) pos = job.from + (since - 0.4); // new track, just started
      else pos = job.from + (n === 0 ? SKIP - PLAY_FROM : SKIP_EVERY - 0.4) + since; // old track, last moment
      pos = Math.max(0, pos) % job.length; // a track repeats instead of running past its end
      const f = clamp(pos / job.length) * seg(t, PROGRESS_IN[0], PROGRESS_IN[1]);
      fill.style.width = PROGRESS_W * f + "px";
      knob.style.left = PROGRESS_X + PROGRESS_W * f + "px";
      elapsed.textContent = clock(pos);

      eq.forEach((bar, i) => {
        const hgt = on ? EQ_MIN + EQ_RANGE * Math.abs(Math.sin(t * (EQ_SPEED + i * EQ_SPREAD) + i)) : EQ_REST;
        bar.style.height = hgt + "px";
      });

      // the next button presses down just before each skip and springs back just after
      const press = seg(0.1 - toNext, 0, 0.1, out);
      const release = n < 0 ? 0 : 1 - seg(since, 0.05, 0.25);
      const pr = Math.max(press, release);
      next.style.transform = `scale(${1 - PRESS_SCALE * pr})`;
      next.style.background = `rgb(var(--ink-rgb) / ${PRESS_WASH * pr})`;
    });
  })();

  /* ================== 3. BATCH TIMER (focus timer) ================== */
  (function () {
    const C = CONTENT.timer;
    const T = tile(2, 0, 1);
    label(T, C.label);
    const c = DIAL / 2;
    const svg = s("svg", { class: "pw-ft-dial", width: 200, height: 200, viewBox: "0 0 200 200", "aria-hidden": "true" }, T);
    const ticks = Array.from({ length: 60 }, (_, i) => {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const r2 = i % 5 ? TICK_OUT : TICK_OUT_MAJOR;
      return s(
        "line",
        {
          class: "pw-ft-tick",
          x1: c + Math.cos(a) * TICK_IN,
          y1: c + Math.sin(a) * TICK_IN,
          x2: c + Math.cos(a) * r2,
          y2: c + Math.sin(a) * r2,
          "stroke-width": i % 5 ? TICK_W : TICK_W_MAJOR,
        },
        svg
      );
    });
    const digits = h("div", "pw-ft-digits", T);
    const hhmm = h("span", "", digits);
    const ampm = h("span", "pw-ft-ampm", digits);
    h("div", "pw-ft-caption", T, C.caption);

    onFrame((t) => {
      // real time, shifted: the ticks fill up with the seconds like a clock
      const now = new Date(Date.now() + C.offsetHours * 3600 * 1000);
      const hours = now.getHours();
      hhmm.textContent = (hours % 12 || 12) + ":" + String(now.getMinutes()).padStart(2, "0");
      ampm.textContent = hours < 12 ? "AM" : "PM";
      const sec = now.getSeconds();
      const intro = seg(t, TICKS_IN[0], TICKS_IN[1]);
      ticks.forEach((line, i) => {
        line.classList.toggle("pw-ft-lit", t > TIMER_START && i <= sec);
        line.setAttribute("opacity", String(clamp(intro * TICK_FADE - i * TICK_LAG)));
      });
    });
  })();

  /* ===================== 4. UNITS PRODUCED (steps) ===================== */
  (function () {
    const C = CONTENT.output;
    const TODAY = C.days.length - 1;
    const T = tile(3, 1, 1);
    label(T, C.label);
    const count = h("div", "pw-st-count", T);
    h("div", "pw-st-goal", T, C.goal);
    const bars = C.days.map((d, i) => {
      const day = h("div", "pw-st-day", T);
      day.style.setProperty("--i", i);
      h("div", "pw-st-empty", day);
      const bar = h("div", "pw-st-bar" + (i === TODAY ? " pw-st-today" : ""), day);
      h("div", "pw-st-letter" + (i === TODAY ? " pw-st-todayLetter" : ""), day, d);
      return bar;
    });

    onFrame((t) => {
      const extra = t > STEPS_WALK ? Math.floor((t - STEPS_WALK) * STEPS_RATE) : 0;
      count.textContent = (Math.round(C.count * seg(t, STEPS_COUNT[0], STEPS_COUNT[1], out)) + extra).toLocaleString(
        "en-US"
      );
      bars.forEach((bar, i) => {
        const g = seg(t, STEPS_BARS[0] + i * STEPS_BAR_STAGGER, STEPS_BARS[1] + i * STEPS_BAR_STAGGER, back);
        bar.style.transform = `scaleY(${C.heights[i] * g})`;
      });
    });
  })();

  /* =================== 5. MACHINE LOAD (batteries) =================== */
  (function () {
    const C = CONTENT.machines;
    const T = tile(4, 2, 1);
    label(T, C.label);
    const rows = C.devices.map((device, i) => {
      const row = h("div", "pw-bt-row", T);
      row.style.setProperty("--i", i);
      icon(device.icon, 18, h("div", "pw-bt-well", row));
      h("div", "pw-bt-name", row, device.name);
      const level = h("div", "pw-bt-level", row);
      const bar = h("div", "pw-bt-bar", row);
      const fill = h("div", "pw-bt-fill" + (device.active ? " pw-bt-charging" : ""), bar);
      const shimmer = device.active ? h("div", "pw-bt-shimmer", fill) : null;
      let bolt = null;
      if (device.active) {
        bolt = h("div", "pw-bt-bolt", row);
        icon("bolt", 13, bolt);
      }
      return { device, level, fill, shimmer, bolt };
    });

    onFrame((t) => {
      rows.forEach(({ device, level, fill, shimmer, bolt }, i) => {
        let lv = device.level * seg(t, BATTERY_FILL[0] + i * BATTERY_STAGGER, BATTERY_FILL[1] + i * BATTERY_STAGGER, out);
        if (device.active) lv = Math.min(1, lv + (t > CHARGE_FROM ? (t - CHARGE_FROM) * CHARGE_RATE : 0));
        fill.style.width = lv * 100 + "%";
        level.textContent = Math.round(lv * 100) + "%";
        if (shimmer) {
          const k = (t * SHIMMER_SPEED) % 1;
          shimmer.style.left = k * SHIMMER_SPAN + SHIMMER_FROM + "%";
          shimmer.style.opacity = t > CHARGE_FROM ? "1" : "0";
        }
        if (bolt) {
          bolt.style.opacity = String(t > BOLT_FROM ? BOLT_BASE + BOLT_PULSE * Math.sin(t * BOLT_SPEED) : 0);
        }
      });
    });
  })();

  /* ===================== 6. SCHEDULE (calendar) ===================== */
  (function () {
    const C = CONTENT.schedule;
    const LAST = C.events.length - 1;
    const T = tile(5, 0, 2, { wide: true });
    label(T, C.weekday);
    h("div", "pw-cal-day", T, C.day);
    h("div", "pw-cal-month", T, C.month);
    h("div", "pw-cal-summary", T, C.summary);
    h("div", "pw-cal-divider", T);
    const list = h("div", "pw-cal-list", T);
    const rows = C.events.map((ev) => {
      const row = h("div", "pw-cal-row", list);
      h("div", "pw-cal-time", row, ev.time);
      h("div", "pw-cal-marker", row);
      const text = h("div", "", row);
      h("div", "pw-cal-title", text, ev.title);
      h("div", "pw-cal-detail", text, ev.detail);
      return row;
    });
    const chip = h("div", "pw-cal-chip", list);

    onFrame((t) => {
      const sh = seg(t, ROLL, ROLL + 0.6);
      rows.forEach((row, i) => {
        const intro = seg(t, EVENTS_IN[0] + i * EVENTS_STAGGER, EVENTS_IN[1] + i * EVENTS_STAGGER, out);
        const y = i * ROW_PITCH - ROW_PITCH * sh;
        const o = intro * (i === 0 ? 1 - sh : 1) * (i === LAST ? sh : 1);
        row.style.top = y + (1 - intro) * EVENTS_RISE + "px";
        row.style.opacity = String(o);
        row.classList.toggle("pw-cal-next", (i === 0 && sh < 0.5) || (i === 1 && sh >= 0.5));
      });
      chip.style.top = CHIP_TOP + "px";
      chip.textContent = t < ROLL + 0.3 ? C.chips[0] : C.chips[1];
      chip.style.opacity = String(
        seg(t, CHIP_IN[0], CHIP_IN[1]) * (1 - seg(t, ROLL, ROLL + 0.2) + seg(t, ROLL + 0.35, ROLL + 0.6))
      );
    });
  })();

  /* ===================== 7. AUTO MODE (focus mode) ===================== */
  (function () {
    const C = CONTENT.auto;
    const T = tile(6, 2, 2, { open: true });
    const face = h("div", "pw-fm-face", T);
    const dark = h("div", "pw-fm-dark", face);
    label(face, C.label);
    const well = h("div", "pw-fm-well", face);
    icon("gear", 26, well);
    const state = h("div", "pw-fm-state", face);
    const caption = h("div", "pw-fm-caption", face);
    const toggle = h("div", "pw-fm-toggle", face);
    const knob = h("div", "pw-fm-knob", toggle);

    onFrame((t) => {
      const k = seg(t, FOCUS_ON, FOCUS_ON + 0.45);
      const on = k > 0.5;
      dark.style.opacity = String(k);
      face.classList.toggle("pw-fm-on", on);
      const words = on ? C.on : C.off;
      state.textContent = words.state;
      caption.textContent = words.caption;
      well.style.transform = `rotate(${MOON_TURN * k}deg) scale(${1 + MOON_SWELL * Math.sin(Math.PI * k)})`;
      knob.style.transform = `translateX(${KNOB_TRAVEL * seg(t, FOCUS_ON, FOCUS_ON + 0.3, out)}px)`;
      const pr = seg(t, FOCUS_ON - 0.15, FOCUS_ON, out) * (1 - seg(t, FOCUS_ON + 0.05, FOCUS_ON + 0.25));
      toggle.style.transform = `scale(${1 - TOGGLE_DIP * pr})`;
    });
  })();

  /* ============================ STAGE FIT ============================ */
  const fit = () => root.style.setProperty("--s", String(frameEl.clientWidth / STAGE));
  fit();
  if ("ResizeObserver" in window) new ResizeObserver(fit).observe(frameEl);
  else window.addEventListener("resize", fit);

  /* ============================== LOOP ============================== */
  window.__render = draw;
  draw(0);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0;
  let t0 = null;
  let elapsedS = 0; // loop time already played, so scrolling away and back resumes
  let fontsReady = false;
  let visible = false;

  const tick = (now) => {
    if (t0 === null) t0 = now - elapsedS * 1000;
    elapsedS = (now - t0) / 1000;
    draw(elapsedS); // no wrap-around: the intro plays once, then only live details move
    raf = requestAnimationFrame(tick);
  };

  function update() {
    cancelAnimationFrame(raf);
    t0 = null;
    if (window.__RENDERING__) return;
    if (reduce.matches) {
      draw(STILL_AT);
      return;
    }
    if (fontsReady && visible) raf = requestAnimationFrame(tick);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        update();
      },
      { threshold: 0.2 }
    ).observe(frameEl);
  } else {
    visible = true;
  }

  const FACES = ['400 1em "Geist"', '500 1em "Geist"', '500 1em "Geist Mono"'];
  Promise.all(FACES.map((f) => (document.fonts ? document.fonts.load(f) : null)))
    .catch(() => undefined)
    .then(() => {
      fontsReady = true;
      update();
    });
  reduce.addEventListener("change", update);
})();
