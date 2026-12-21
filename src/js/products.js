/* ==========================================================================
   Products page behaviour (/products/).
   ========================================================================== */

import {
  reducedMotion,
  revealOnScroll,
  showScrollProgress,
  makeMagnetic,
  numberItems,
  setupBackToTop,
  canShow3D,
  whenPageSettled,
} from "./site.js";
import { initSiteEffects, scrambleOnReveal, revealWordsOnScroll } from "./effects.js?v=4";

revealOnScroll();
showScrollProgress();
setupBackToTop();
// product-status.js has already marked offline buttons, so only live ones lean
makeMagnetic(document.querySelectorAll(".detail-launch:not(.is-offline)"));
document.querySelectorAll(".feature-grid").forEach((grid) => {
  numberItems(grid.querySelectorAll(".feature"), "--feature-index");
});

initSiteEffects();
scrambleOnReveal(document.querySelectorAll(".hero-tag"));
revealWordsOnScroll(document.querySelectorAll(".products-hero h1, .detail-head h2, .product-cta h2"));

// A small 3D model in each product panel (product-scenes.js), where WebGL
// works. three.js is large, so it is only fetched once the page has settled.
if (canShow3D()) {
  whenPageSettled(() => {
    import("./product-scenes.js?v=2")
      .then(({ startProductScenes }) => startProductScenes(document.querySelectorAll(".product-detail")))
      .catch(() => {});   // the panels simply stay as they are
  });
}


/* ---------- Hero: the stack of product cards ---------- */
// The stack rolls upward every few seconds and pauses on hover or focus.
// Clicking the front card scrolls to its details; clicking a card above or
// below brings it to the front.

const ROLL_EVERY = 3000; // ms

const stack = document.getElementById("pstack");
const cards = Array.from(stack.querySelectorAll(".pcard"));
let frontIndex = 0;
let rollTimer = 0;
let paused = false;

numberItems(cards, "--card-index");

// Each card's place relative to the front one: 0 front, 1 below, -1 above, 2 hidden behind
function positionOf(cardIndex) {
  const offset = (cardIndex - frontIndex + cards.length) % cards.length;
  if (offset === cards.length - 1) return -1;
  if (offset > 1) return 2;
  return offset;
}

function placeCards() {
  cards.forEach((card, index) => {
    const position = positionOf(index);
    const hidden = position === 2;
    card.dataset.pos = position;
    card.tabIndex = hidden ? -1 : 0;
    card.setAttribute("aria-hidden", String(hidden));
  });
}

function rollToNext() {
  frontIndex = (frontIndex + 1) % cards.length;
  placeCards();
}

function startRolling() {
  clearInterval(rollTimer);
  if (!paused && !reducedMotion.matches) {
    rollTimer = setInterval(rollToNext, ROLL_EVERY);
  }
}

function setPaused(value) {
  paused = value;
  if (paused) clearInterval(rollTimer);
  else startRolling();
}

cards.forEach((card, index) => {
  card.addEventListener("click", () => {
    if (card.dataset.pos === "0") {
      const details = document.getElementById(card.dataset.target);
      details.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
    } else {
      frontIndex = index;
      placeCards();
      startRolling();
    }
  });
});

stack.addEventListener("mouseenter", () => setPaused(true));
stack.addEventListener("mouseleave", () => setPaused(false));
stack.addEventListener("focusin", () => setPaused(true));
stack.addEventListener("focusout", () => setPaused(false));

// No rolling while the tab is in the background
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearInterval(rollTimer);
  else startRolling();
});
reducedMotion.addEventListener("change", startRolling);

placeCards();
startRolling();


/* ---------- Product sections: a spotlight follows the cursor ---------- */

document.querySelectorAll(".product-detail").forEach((section) => {
  section.addEventListener("pointermove", (event) => {
    const box = section.getBoundingClientRect();
    section.style.setProperty("--mx", event.clientX - box.left + "px");
    section.style.setProperty("--my", event.clientY - box.top + "px");
  });
});
