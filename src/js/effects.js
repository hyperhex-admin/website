/* ==========================================================================
   Signature effects — imported by the page scripts, styled in effects.css.
   Every effect is skipped for visitors who prefer reduced motion, and the
   mouse effects are skipped on touch screens.
   ========================================================================== */

import { reducedMotion, hasMouse } from "./site.js";


/* ---------- Timing helpers ---------- */

// When the intro loader (or the page wipe) has cleared, in ms since the page
// started loading. Read from the --loader-time CSS variable (base.css).
function entranceEndsAt() {
  const seconds = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--loader-time"));
  return (seconds || 0) * 1000;
}

// An element's own reveal delay, from its --d CSS variable (e.g. "--d:.2s")
function revealDelayOf(element) {
  const seconds = parseFloat(getComputedStyle(element).getPropertyValue("--d"));
  return (seconds || 0) * 1000;
}

// Run `callback(element)` once each element has scrolled into view, the
// intro is over and the element's own --d delay has passed.
function whenRevealed(elements, callback) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);

      const waitForIntro = Math.max(0, entranceEndsAt() - performance.now());
      setTimeout(() => callback(entry.target), waitForIntro + revealDelayOf(entry.target));
    });
  }, { threshold: 0.3 });

  elements.forEach((el) => observer.observe(el));
}


/* ---------- 1. Hex-grid spotlight ---------- */
// A brighter copy of the hexagon background, shown only in a circle around the mouse.

function initHexSpotlight() {
  const grid = document.querySelector(".hex-bg");
  if (!grid) return;

  const glow = grid.cloneNode(true);
  glow.classList.add("hex-glow");
  glow.querySelector("defs")?.remove();   // the copy reuses the original's hexagon pattern
  grid.after(glow);

  let frame = 0, x = 0, y = 0;
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    x = event.clientX;
    y = event.clientY;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      glow.style.setProperty("--mx", x + "px");
      glow.style.setProperty("--my", y + "px");
    });
  }, { passive: true });
}


/* ---------- 2. Page transitions ---------- */
// Leaving: a dark panel with a green edge sweeps up over the page, then the
// next page opens. The inline script in each <head> sees the "sa-page-wipe"
// flag and starts the new page covered; CSS then sweeps the panel away.

const LEAVE_DURATION = 450; // ms, matches the wipeCover animation in effects.css

function initPageTransitions() {
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link || event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target === "_blank" || link.hasAttribute("download")) return;

    const url = new URL(link.href, location.href);
    const isOtherPageOnThisSite = url.origin === location.origin && url.pathname !== location.pathname;
    if (!isOtherPageOnThisSite) return;

    event.preventDefault();
    sessionStorage.setItem("sa-page-wipe", "1");
    document.documentElement.classList.add("page-leaving");
    setTimeout(() => { location.href = url.href; }, LEAVE_DURATION);
  });

  // Coming back with the browser's Back button can restore the covered page
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) document.documentElement.classList.remove("page-leaving");
  });
}


/** The effects every page gets: hex spotlight and page transitions. */
export function initSiteEffects() {
  if (reducedMotion.matches) return;
  initPageTransitions();
  if (hasMouse.matches) initHexSpotlight();
}


/* ---------- 3. Text scramble ---------- */
// Labels decode like a terminal: random characters settle into the real text
// from left to right. Use it on short, plain-text, monospace labels only, so
// the width never changes.

const SCRAMBLE_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+<>/";
const SCRAMBLE_DURATION = 800;  // ms
const SCRAMBLE_FRAME = 40;      // ms between character changes

function scramble(element) {
  const finalText = element.textContent;
  const start = performance.now();
  // Each character settles at its own moment, roughly left to right
  const settleAt = [...finalText].map((_, i) =>
    (i / finalText.length) * SCRAMBLE_DURATION * 0.7 + Math.random() * SCRAMBLE_DURATION * 0.3);
  let lastDrawn = 0;

  function frame(now) {
    const elapsed = now - start;
    if (elapsed >= SCRAMBLE_DURATION) {
      element.textContent = finalText;
      return;
    }
    if (now - lastDrawn >= SCRAMBLE_FRAME) {
      lastDrawn = now;
      element.textContent = [...finalText].map((char, i) => {
        if (char === " " || elapsed >= settleAt[i]) return char;
        return SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
      }).join("");
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

export function scrambleOnReveal(elements) {
  if (reducedMotion.matches) return;
  const plainText = [...elements].filter((el) => el.children.length === 0);
  whenRevealed(plainText, scramble);
}


/* ---------- 4. Word-by-word headings ---------- */
// Each word of a heading rises out of its own mask, one after another.
// splitIntoWords() wraps every word in <span class="word"><span>…</span></span>
// and keeps the heading's own markup (<br>, coloured <span>s) as it is.

function splitIntoWords(heading) {
  let wordIndex = 0;

  function wrapWordsIn(node) {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.tagName !== "BR") wrapWordsIn(child);
        return;
      }
      if (child.nodeType !== Node.TEXT_NODE) return;

      const pieces = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          pieces.append(part);          // keep the spaces between words
          return;
        }
        const mask = document.createElement("span");
        const word = document.createElement("span");
        mask.className = "word";
        word.textContent = part;
        word.style.setProperty("--word-index", wordIndex++);
        mask.append(word);
        pieces.append(mask);
      });
      child.replaceWith(pieces);
    });
  }

  wrapWordsIn(heading);
  heading.classList.add("split-words");
}

export function revealWordsOnScroll(headings) {
  if (reducedMotion.matches) return;
  headings.forEach(splitIntoWords);
  whenRevealed(headings, (heading) => heading.classList.add("words-in"));
}


/* ---------- 5. Scroll-reactive loops ---------- */
// Looping strips (the ticker, the products strip) speed up while the page is
// scrolled, then ease back to normal. Each strip also gets --scroll-skew, a
// lean in the scroll direction, which CSS can use.

const MAX_BOOST = 5;       // up to 6× normal speed
const BOOST_DECAY = 0.92;  // how quickly the strip calms down each frame

export function speedUpOnScroll(strips) {
  if (reducedMotion.matches) return;

  let boost = 0;
  let direction = 1;
  let lastY = window.scrollY;
  let frame = 0;

  function update() {
    boost *= BOOST_DECAY;
    const calm = boost < 0.01;
    if (calm) boost = 0;

    strips.forEach((strip) => {
      strip.getAnimations().forEach((animation) => { animation.playbackRate = 1 + boost; });
      strip.style.setProperty("--scroll-skew", (-direction * boost * 2).toFixed(2) + "deg");
    });

    frame = calm ? 0 : requestAnimationFrame(update);
  }

  window.addEventListener("scroll", () => {
    const moved = window.scrollY - lastY;
    lastY = window.scrollY;
    direction = Math.sign(moved) || direction;
    boost = Math.min(MAX_BOOST, boost + Math.abs(moved) * 0.02);
    if (!frame) frame = requestAnimationFrame(update);
  }, { passive: true });
}


/* ---------- 6. Dot field ---------- */
// A grid of small dots behind a section, like a dot-matrix display.
// - A slow wave of light rolls across it all the time.
// - Dots near the mouse swell, brighten and lean away from it.
// - A click or tap sends a ripple across the grid; one also starts on its
//   own every few seconds, so touch screens see the effect too.
// It only draws while the section is on screen.

const DOT_GAP = 26;           // px between dots
const MOUSE_REACH = 150;      // px around the mouse that reacts
const MOUSE_PUSH = 12;        // px the dots nearest the mouse move away
const RIPPLE_SPEED = 0.8;     // px per ms
const RIPPLE_WIDTH = 60;      // px, thickness of a ripple's ring
const AUTO_RIPPLE_EVERY = 4500; // ms

function startDotField(section) {
  const canvas = document.createElement("canvas");
  canvas.className = "dot-field";
  canvas.setAttribute("aria-hidden", "true");
  section.prepend(canvas);
  section.classList.add("has-dot-field");
  const ctx = canvas.getContext("2d");

  let width = 0, height = 0;
  let mouse = null;           // { x, y } inside the section, or null
  let ripples = [];           // { x, y, start }
  let lastAutoRipple = 0;
  let onScreen = false;
  let frame = 0;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = section.clientWidth;
    height = section.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function pointIn(event) {
    const box = section.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  // How brightly one dot shines (0–1) and how far it is pushed, at time `now`
  function dotAt(x, y, now) {
    let glow = 0.12 + 0.12 * Math.sin(now / 900 - (x + y) / 150);  // the slow wave
    let pushX = 0, pushY = 0;

    if (mouse) {
      const dx = x - mouse.x, dy = y - mouse.y;
      const distance = Math.hypot(dx, dy) || 1;
      const closeness = 1 - distance / MOUSE_REACH;   // 1 at the mouse, 0 at the edge
      if (closeness > 0) {
        glow = Math.max(glow, closeness);
        pushX += (dx / distance) * closeness * MOUSE_PUSH;
        pushY += (dy / distance) * closeness * MOUSE_PUSH;
      }
    }

    const farthest = Math.hypot(width, height);
    for (const ripple of ripples) {
      const dx = x - ripple.x, dy = y - ripple.y;
      const distance = Math.hypot(dx, dy) || 1;
      const front = (now - ripple.start) * RIPPLE_SPEED;
      const onRing = 1 - Math.abs(distance - front) / RIPPLE_WIDTH;
      if (onRing > 0) {
        const strength = onRing * (1 - front / farthest);   // fades as it spreads
        glow = Math.max(glow, strength);
        pushX += (dx / distance) * strength * 6;
        pushY += (dy / distance) * strength * 6;
      }
    }
    return { glow, pushX, pushY };
  }

  function draw(now) {
    if (now - lastAutoRipple > AUTO_RIPPLE_EVERY) {
      lastAutoRipple = now;
      ripples.push({ x: Math.random() * width, y: Math.random() * height, start: now });
    }
    const farthest = Math.hypot(width, height);
    ripples = ripples.filter((ripple) => (now - ripple.start) * RIPPLE_SPEED < farthest);

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#00FFB2";
    for (let y = DOT_GAP / 2; y < height; y += DOT_GAP) {
      for (let x = DOT_GAP / 2; x < width; x += DOT_GAP) {
        const { glow, pushX, pushY } = dotAt(x, y, now);
        const size = 1.5 + glow * 3;
        ctx.globalAlpha = 0.12 + glow * 0.7;
        ctx.fillRect(x + pushX - size / 2, y + pushY - size / 2, size, size);
      }
    }

    frame = onScreen ? requestAnimationFrame(draw) : 0;
  }

  section.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") mouse = pointIn(event);
  });
  section.addEventListener("pointerleave", () => { mouse = null; });
  section.addEventListener("pointerdown", (event) => {
    ripples.push({ ...pointIn(event), start: performance.now() });
  });

  new ResizeObserver(resize).observe(section);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen && !frame) frame = requestAnimationFrame(draw);
  }).observe(section);
}

export function rippleDotField(sections) {
  if (reducedMotion.matches) return;
  sections.forEach(startDotField);
}
