/* ------------------------------------------------------------------ *
 * PRODUCTS — a moving strip of product cards; clicking a card pops it
 * out into a detail panel.
 *
 * - The cards are cloned so the strip loops seamlessly. It pauses on
 *   hover/focus and while the pop-up is open. With reduced motion it
 *   is a plain row you can swipe instead.
 * - The pop-up grows out of the clicked card and shrinks back into it.
 *   Its description and feature list come from /products/ (the same
 *   section ids as data-product), so there's one place to edit them.
 * - Launch follows product-status.js: a card only has an href while
 *   PRODUCTS_ONLINE is true.
 * ------------------------------------------------------------------ */
(function () {
  "use strict";

  const marquee = document.getElementById("productsMarquee");
  const track = document.getElementById("productsTrack");
  if (!marquee || !track) return;

  const originals = Array.from(track.querySelectorAll(".product-card"));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SPEED = 45; // px per second

  /* Cards open the pop-up: make them keyboard-reachable buttons */
  originals.forEach((card) => {
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.removeAttribute("aria-disabled");
    const name = card.querySelector("h3");
    if (name) card.setAttribute("aria-label", name.textContent.trim() + " — view details");
  });

  /* ============================ STRIP ============================ */
  function build() {
    track.querySelectorAll("[data-clone]").forEach((n) => n.remove());

    if (reduce.matches) {
      marquee.classList.add("is-static");
      return;
    }
    marquee.classList.remove("is-static");

    // Width of one set of cards (each card carries its own right margin)
    const setWidth = originals.reduce((w, c) => {
      const cs = getComputedStyle(c);
      return w + c.getBoundingClientRect().width + parseFloat(cs.marginRight);
    }, 0);
    if (!setWidth) return;

    // Half the track must be at least as wide as the view, then the track is doubled
    const sets = Math.max(1, Math.ceil(marquee.clientWidth / setWidth));
    const total = sets * 2;
    for (let i = 1; i < total; i++) {
      originals.forEach((card) => {
        const clone = card.cloneNode(true);
        clone.setAttribute("data-clone", "");
        clone.setAttribute("aria-hidden", "true");
        clone.setAttribute("tabindex", "-1");
        clone.removeAttribute("aria-label");
        track.appendChild(clone);
      });
    }
    const dist = setWidth * sets;
    track.style.setProperty("--marquee-dist", dist + "px");
    track.style.setProperty("--marquee-time", dist / SPEED + "s");
  }

  let lastWidth = 0;
  let resizeTimer = 0;
  function onResize() {
    if (marquee.clientWidth === lastWidth) return;
    lastWidth = marquee.clientWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(build, 150);
  }
  build();
  lastWidth = marquee.clientWidth;
  window.addEventListener("resize", onResize);
  reduce.addEventListener("change", build);
  // Card widths depend on the web fonts: rebuild once they're in
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);

  /* ============================ DETAILS ============================ */
  // Description + features for each product, read once from /products/
  let detailsPromise = null;
  function loadDetails() {
    if (!detailsPromise) {
      detailsPromise = fetch("/products/")
        .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
        .then((html) => {
          const doc = new DOMParser().parseFromString(html, "text/html");
          const out = {};
          doc.querySelectorAll("section.product-detail[id]").forEach((sec) => {
            const desc = sec.querySelector(".detail-desc");
            out[sec.id] = {
              desc: desc ? desc.textContent.trim().replace(/\s+/g, " ") : "",
              features: Array.from(sec.querySelectorAll(".feature")).map((f) => ({
                title: (f.querySelector("h4") || {}).textContent || "",
                text: (f.querySelector("p") || {}).textContent || "",
              })),
            };
          });
          return out;
        })
        .catch(() => ({}));
    }
    return detailsPromise;
  }

  /* ============================ POP-UP ============================ */
  const modal = document.createElement("div");
  modal.className = "pmodal";
  modal.hidden = true;
  modal.innerHTML =
    '<div class="pmodal-backdrop" data-close></div>' +
    '<div class="pmodal-panel" role="dialog" aria-modal="true" aria-labelledby="pmodalTitle">' +
    '  <button type="button" class="pmodal-close" data-close aria-label="Close">×</button>' +
    '  <div class="pmodal-head">' +
    '    <div class="pmodal-icon"></div>' +
    '    <div><h3 id="pmodalTitle"></h3><div class="pmodal-tags"><span class="product-tag"></span>' +
    '      <span class="pmodal-status"><i></i><span></span></span></div></div>' +
    "  </div>" +
    '  <p class="pmodal-desc"></p>' +
    '  <div class="pmodal-features"></div>' +
    '  <div class="pmodal-actions">' +
    '    <a class="btn-primary pmodal-launch"></a>' +
    '    <a class="btn-ghost pmodal-more">Full details</a>' +
    "  </div>" +
    "</div>";
  document.body.appendChild(modal);

  const panel = modal.querySelector(".pmodal-panel");
  const q = (sel) => modal.querySelector(sel);
  let source = null; // the card the pop-up came from
  let busy = false;

  function fill(card) {
    const id = card.dataset.product;
    const online = card.hasAttribute("href");
    const icon = card.querySelector(".product-icon");
    q(".pmodal-icon").replaceChildren(icon ? icon.cloneNode(true) : "");
    q("#pmodalTitle").textContent = card.querySelector("h3").textContent;
    q(".pmodal-tags .product-tag").textContent = (card.querySelector(".product-tag") || {}).textContent || "";
    const status = q(".pmodal-status");
    status.classList.toggle("is-offline", !online);
    status.querySelector("span").textContent = online ? "Live" : "Offline";
    q(".pmodal-desc").textContent = (card.querySelector("p") || {}).textContent || "";
    q(".pmodal-features").replaceChildren();

    const launch = q(".pmodal-launch");
    if (online) {
      launch.href = card.getAttribute("href");
      launch.target = "_blank";
      launch.rel = "noopener";
      launch.textContent = "Launch " + q("#pmodalTitle").textContent + " ↗";
      launch.classList.remove("is-disabled");
      launch.removeAttribute("aria-disabled");
    } else {
      launch.removeAttribute("href");
      launch.textContent = "Temporarily offline";
      launch.classList.add("is-disabled");
      launch.setAttribute("aria-disabled", "true");
    }
    q(".pmodal-more").href = "/products/#" + id;

    // Richer text from /products/ when it arrives (still the same card open)
    loadDetails().then((all) => {
      const d = all[id];
      if (!d || source !== card) return;
      if (d.desc) q(".pmodal-desc").textContent = d.desc;
      q(".pmodal-features").replaceChildren(
        ...d.features.map((f) => {
          const el = document.createElement("div");
          el.className = "pmodal-feature";
          const h = document.createElement("h4");
          h.textContent = f.title.trim();
          const p = document.createElement("p");
          p.textContent = f.text.trim();
          el.append(h, p);
          return el;
        })
      );
    });
  }

  // The transform that puts the panel exactly over the card
  function fromCard(card) {
    const c = card.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    return `translate(${c.left - p.left}px, ${c.top - p.top}px) scale(${c.width / p.width}, ${c.height / p.height})`;
  }

  function open(card) {
    if (busy || !modal.hidden) return;
    source = card;
    fill(card);
    marquee.classList.add("is-paused");
    document.body.classList.add("pmodal-lock");
    modal.hidden = false;

    if (reduce.matches) {
      modal.classList.add("is-open");
      q(".pmodal-close").focus();
      return;
    }
    busy = true;
    panel.classList.remove("is-animating");
    panel.style.transform = fromCard(card);
    panel.style.opacity = "0.6";
    card.classList.add("is-source");
    panel.getBoundingClientRect(); // commit the start position
    panel.classList.add("is-animating");
    modal.classList.add("is-open");
    panel.style.transform = "";
    panel.style.opacity = "";
    setTimeout(() => {
      busy = false;
      panel.classList.remove("is-animating");
      q(".pmodal-close").focus();
    }, 430);
  }

  function close() {
    if (busy || modal.hidden) return;
    const card = source;
    const done = () => {
      modal.hidden = true;
      panel.classList.remove("is-animating");
      panel.style.transform = "";
      panel.style.opacity = "";
      document.body.classList.remove("pmodal-lock");
      marquee.classList.remove("is-paused");
      if (card) {
        card.classList.remove("is-source");
        // Clones aren't focusable: return focus to the matching original
        const target = card.hasAttribute("data-clone")
          ? originals.find((o) => o.dataset.product === card.dataset.product)
          : card;
        if (target) target.focus({ preventScroll: true });
      }
      source = null;
      busy = false;
    };
    modal.classList.remove("is-open");
    if (reduce.matches || !card) return done();
    busy = true;
    panel.classList.add("is-animating");
    panel.style.transform = fromCard(card);
    panel.style.opacity = "0";
    setTimeout(done, 430);
  }

  /* ============================ EVENTS ============================ */
  track.addEventListener("click", (e) => {
    const card = e.target.closest(".product-card");
    if (!card) return;
    e.preventDefault(); // the card opens the pop-up; Launch lives inside it
    open(card);
  });
  track.addEventListener("keydown", (e) => {
    const card = e.target.closest(".product-card");
    if (!card || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    open(card);
  });

  modal.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) close();
  });
  document.addEventListener("keydown", (e) => {
    if (modal.hidden) return;
    if (e.key === "Escape") {
      close();
      return;
    }
    // Keep Tab inside the pop-up
    if (e.key === "Tab") {
      const items = Array.from(panel.querySelectorAll("button, a[href]"));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
})();
