/* ==========================================================================
   Homepage behaviour. Sections follow the page from top to bottom.
   The live widgets and the products strip have their own files
   (widgets.js, products-carousel.js).
   ========================================================================== */

import {
  reducedMotion,
  hasMouse,
  revealOnScroll,
  showScrollProgress,
  makeMagnetic,
  numberItems,
  setupBackToTop,
  canShow3D,
} from "./site.js";
import {
  initSiteEffects,
  scrambleOnReveal,
  revealWordsOnScroll,
  speedUpOnScroll,
} from "./effects.js?v=4";

revealOnScroll();
showScrollProgress();
setupBackToTop();
makeMagnetic(document.querySelectorAll(".btn-primary, .btn-ghost, .nav-cta"));
numberItems(document.querySelectorAll(".stack-pill"), "--pill-index");
numberItems(document.querySelectorAll(".client-logo"), "--logo-index");

initSiteEffects();
scrambleOnReveal(document.querySelectorAll(".hero-tag, .section-label"));
revealWordsOnScroll(document.querySelectorAll(".section-title, .pw-header h2, .cta-section h2"));
// The ticker and the products strip (built by products-carousel.js) race while you scroll
speedUpOnScroll(document.querySelectorAll(".ticker-inner, .products-track"));


/* ---------- Mobile menu ---------- */

const nav = document.querySelector("nav");
const menuButton = document.getElementById("navToggle");
const menu = document.getElementById("navLinks");
const menuBackdrop = document.getElementById("navBackdrop");

function setMenuOpen(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  menu.classList.toggle("open", open);
  menuBackdrop.classList.toggle("open", open);
  document.body.classList.toggle("nav-open", open);
}

function isMenuOpen() {
  return menuButton.getAttribute("aria-expanded") === "true";
}

menuButton.addEventListener("click", () => setMenuOpen(!isMenuOpen()));
menuBackdrop.addEventListener("click", () => setMenuOpen(false));
menu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => setMenuOpen(false));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isMenuOpen()) {
    setMenuOpen(false);
    menuButton.focus();
  }
});

// Close the panel if the window is widened to the desktop layout
window.matchMedia("(min-width: 901px)").addEventListener("change", (event) => {
  if (event.matches) setMenuOpen(false);
});


/* ---------- Navigation bar ---------- */

// Solid background once the page has scrolled a little
function updateNavBackground() {
  nav.classList.toggle("scrolled", window.scrollY > 40);
}
window.addEventListener("scroll", updateNavBackground, { passive: true });
updateNavBackground();

// Highlight the menu link of the section in the middle of the screen
const sectionLinks = menu.querySelectorAll('a[href^="#"]');

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    sectionLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === "#" + entry.target.id);
    });
  });
}, { rootMargin: "-45% 0px -50% 0px" });

sectionLinks.forEach((link) => {
  const section = document.getElementById(link.getAttribute("href").slice(1));
  if (section) sectionObserver.observe(section);
});


/* ---------- Links to sections, without "#…" in the address bar ---------- */
// Links like href="#contact" scroll to their section but leave the URL as "/".
// Arriving from another page at /#contact still lands on the section; the
// hash is then removed.

function removeHashFromUrl() {
  if (location.hash) {
    history.replaceState(null, "", location.pathname + location.search);
  }
}

document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  // Let the browser handle ctrl/cmd-click (open in new tab) and similar
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const target = document.getElementById(link.getAttribute("href").slice(1));
  if (!target) return;

  event.preventDefault();
  target.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth" });
  removeHashFromUrl();
});

if (location.hash) {
  // Give the browser time to jump to the section first. The timeout covers
  // the case where a slow embed (the footer map) delays the load event.
  window.addEventListener("load", removeHashFromUrl, { once: true });
  setTimeout(removeHashFromUrl, 1500);
}


/* ---------- Hero: scrolling away and following the mouse ---------- */

const hero = document.querySelector(".hero");
const heroArt = document.querySelector(".hero-art");

// --hero-scroll goes from 0 (top of the page) to 1 (hero scrolled out);
// CSS uses it to slide the headline lines apart and turn the illustration.
if (!reducedMotion.matches) {
  let frameRequested = false;

  function updateHeroScroll() {
    frameRequested = false;
    const progress = Math.min(1, window.scrollY / hero.offsetHeight);
    hero.style.setProperty("--hero-scroll", progress.toFixed(3));
  }

  window.addEventListener("scroll", () => {
    if (!frameRequested) {
      frameRequested = true;
      requestAnimationFrame(updateHeroScroll);
    }
  }, { passive: true });
}

// The 3D factory scene replaces the illustration where WebGL works.
// The <head> script has already hidden the illustration (html.hero-3d-coming)
// and started downloading three.js, so the old picture never flashes up first.
// If the scene cannot start, the illustration is shown after all.
function showIllustration() {
  document.documentElement.classList.remove("hero-3d-coming");
}

if (canShow3D()) {
  import("./hero-scene.js?v=3")
    .then(({ startHeroScene }) => startHeroScene(hero, heroArt))
    .then((started) => { if (!started) showIllustration(); })
    .catch(showIllustration);
} else {
  showIllustration();
}

// The illustration drifts against the mouse

if (hasMouse.matches && !reducedMotion.matches) {
  hero.addEventListener("pointermove", (event) => {
    const box = hero.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;   // -0.5 … 0.5
    const y = (event.clientY - box.top) / box.height - 0.5;
    heroArt.style.translate = `${(-x * 24).toFixed(1)}px ${(-y * 18).toFixed(1)}px`;
  });
  hero.addEventListener("pointerleave", () => {
    heroArt.style.translate = "";
  });
}


/* ---------- About: the numbers count up the first time they are seen ---------- */
// "17+" counts 0+ → 17+, "100%" counts 0% → 100%. Text without a number (∞) is left alone.

const COUNT_DURATION = 1400; // ms

function countUp(element) {
  const finalText = element.textContent;
  const match = finalText.match(/^(\D*)(\d+)(.*)$/);
  if (!match) return;

  const [, before, number, after] = match;
  const target = Number(number);
  const start = performance.now() + 250; // start once the box has popped in

  function frame(now) {
    const progress = Math.min(1, Math.max(0, (now - start) / COUNT_DURATION));
    const eased = 1 - Math.pow(1 - progress, 3); // ease-out: fast, then settling
    element.textContent = before + Math.round(target * eased) + after;

    if (progress < 1) requestAnimationFrame(frame);
    else element.textContent = finalText;
  }

  element.textContent = before + "0" + after;
  requestAnimationFrame(frame);
}

if (!reducedMotion.matches) {
  const statObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        statObserver.unobserve(entry.target);
        countUp(entry.target);
      }
    });
  }, { threshold: 0.6 });

  document.querySelectorAll(".stat-num").forEach((stat) => statObserver.observe(stat));
}


/* ---------- Services: cards tilt toward the cursor, with a spotlight ---------- */

const MAX_TILT = 7; // degrees at the card's edge

document.querySelectorAll(".service-card").forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    const box = card.getBoundingClientRect();

    // Spotlight position (works for touch too)
    card.style.setProperty("--mx", event.clientX - box.left + "px");
    card.style.setProperty("--my", event.clientY - box.top + "px");

    // Tilt for mouse only, and not while the card is being dragged
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    if (card.classList.contains("is-dragging")) return;
    const x = (event.clientX - box.left) / box.width - 0.5;   // -0.5 … 0.5
    const y = (event.clientY - box.top) / box.height - 0.5;
    const angle = MAX_TILT * 2 * Math.hypot(x, y);
    if (angle > 0.01) card.style.rotate = `${-y} ${x} 0 ${angle}deg`;
  });

  card.addEventListener("pointerleave", () => {
    card.style.rotate = "";
  });
});


/* ---------- Services: drag a card onto another to swap them ---------- */
// Mouse: press and drag. Touch: press and hold for a moment, then drag
// (a quick swipe still scrolls the page). When the card is dropped on another
// card the two trade places, gliding from where they were to their new spots.

const servicesGrid = document.querySelector(".services-grid");
const DRAG_THRESHOLD = 6;  // px the mouse must move before a drag starts
const TOUCH_HOLD = 350;    // ms a finger must rest before a drag starts
const SWAP_DURATION = 600; // ms for the glide into place

if (servicesGrid) {
  // The float phase is set by position (nth-child) in CSS; pin it to each card
  // so it doesn't jump when the card moves.
  servicesGrid.querySelectorAll(".service-card").forEach((card, i) => {
    card.style.setProperty("--float-index", i);
  });

  let press = null;   // { card, pointerId, startX, startY, holdTimer }
  let drag = null;    // { card, startX, startY, target }

  function swapElements(a, b) {
    const marker = document.createComment("");
    a.replaceWith(marker);
    b.replaceWith(a);
    marker.replaceWith(b);
  }

  // Animate each card from the box it was in (`from`) to where it is now
  function glideFrom(card, from) {
    if (reducedMotion.matches) return;
    const to = card.getBoundingClientRect();
    // Compare centres, so a card dropped while slightly enlarged still lines up
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    card.classList.add("is-moving");
    card.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
      { duration: SWAP_DURATION, easing: "cubic-bezier(.2,.8,.2,1)" }
    ).finished.finally(() => card.classList.remove("is-moving"));
  }

  function startDrag(event) {
    const { card } = press;
    drag = { card, startX: press.startX, startY: press.startY, target: null };
    card.style.rotate = "";
    card.classList.add("is-dragging");
    servicesGrid.classList.add("is-sorting");
    moveDrag(event);
  }

  function moveDrag(event) {
    const { card } = drag;
    card.style.transform =
      `translate(${event.clientX - drag.startX}px, ${event.clientY - drag.startY}px) scale(1.04)`;

    // The dragged card ignores the pointer (CSS), so this finds what is beneath it
    const below = document.elementFromPoint(event.clientX, event.clientY);
    const target = below && below.closest(".service-card");
    const next = target && target !== card && servicesGrid.contains(target) ? target : null;
    if (next !== drag.target) {
      if (drag.target) drag.target.classList.remove("is-drop-target");
      if (next) next.classList.add("is-drop-target");
      drag.target = next;
    }
  }

  function endDrag() {
    const { card, target } = drag;
    drag = null;
    servicesGrid.classList.remove("is-sorting");

    const cardFrom = card.getBoundingClientRect(); // where it was dropped
    const targetFrom = target && target.getBoundingClientRect();

    // Drop the drag offset while .is-dragging still turns off the transform
    // transition, so the card doesn't also slide back on its own
    card.style.transform = "";
    card.getBoundingClientRect();
    card.classList.remove("is-dragging");
    if (target) {
      target.classList.remove("is-drop-target");
      swapElements(card, target);
      glideFrom(target, targetFrom);
    }
    glideFrom(card, cardFrom); // into its new place, or back home
  }

  function clearPress() {
    if (!press) return;
    clearTimeout(press.holdTimer);
    press = null;
  }

  servicesGrid.addEventListener("pointerdown", (event) => {
    const card = event.target.closest(".service-card");
    if (!card || !event.isPrimary || event.button !== 0 || drag) return;
    if (!card.classList.contains("visible")) return;

    press = { card, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
    if (event.pointerType === "mouse") {
      event.preventDefault(); // no text selection while dragging
    } else {
      press.holdTimer = setTimeout(() => {
        if (press) startDrag(press.lastEvent || event);
      }, TOUCH_HOLD);
    }
  });

  window.addEventListener("pointermove", (event) => {
    if (drag) { moveDrag(event); return; }
    if (!press || event.pointerId !== press.pointerId) return;
    press.lastEvent = event;
    const moved = Math.hypot(event.clientX - press.startX, event.clientY - press.startY);
    if (event.pointerType === "mouse") {
      if (moved > DRAG_THRESHOLD) startDrag(event);
    } else if (moved > 10) {
      clearPress(); // the finger moved before the hold finished: it's a scroll
    }
  });

  function onRelease() {
    if (drag) endDrag();
    clearPress();
  }
  window.addEventListener("pointerup", onRelease);
  window.addEventListener("pointercancel", onRelease);

  // Once a touch drag has started, stop the page from scrolling under it
  servicesGrid.addEventListener("touchmove", (event) => {
    if (drag) event.preventDefault();
  }, { passive: false });

  // A long press on touch would otherwise open the browser's context menu
  servicesGrid.addEventListener("contextmenu", (event) => {
    if (drag || press) event.preventDefault();
  });
}


/* ---------- Contact form → email ---------- */
// Web3Forms emails every message to support@shreeachyutam.in (the key only allows sending to that inbox).

const FORM_ENDPOINT = "https://api.web3forms.com/submit";
const FORM_ACCESS_KEY = "beff2321-69a0-402b-b7c4-df1632b5bc19";
const FORM_TIMEOUT_MS = 15000;

const contactForm = document.getElementById("contactForm");
const submitButton = document.getElementById("submitBtn");
const submitLabel = document.getElementById("btnText");
const sendingLabel = document.getElementById("btnLoading");
const formStatus = document.getElementById("formStatus");
const successOverlay = document.getElementById("formOverlay");
const successDialog = document.getElementById("formSuccess");
const successClose = document.getElementById("closeSuccess");
let focusBeforeDialog = null;

function setStatus(message, isError = false) {
  formStatus.textContent = message;
  formStatus.classList.toggle("error", isError);
}

function setSending(sending) {
  submitButton.disabled = sending;
  submitLabel.hidden = sending;
  sendingLabel.hidden = !sending;
}

function closeOnEscape(event) {
  if (event.key === "Escape") hideSuccess();
}

function showSuccess() {
  focusBeforeDialog = document.activeElement;
  successOverlay.hidden = false;
  successDialog.hidden = false;
  successClose.focus();
  document.addEventListener("keydown", closeOnEscape);
}

function hideSuccess() {
  successOverlay.hidden = true;
  successDialog.hidden = true;
  document.removeEventListener("keydown", closeOnEscape);
  if (focusBeforeDialog) focusBeforeDialog.focus();
}

successClose.addEventListener("click", hideSuccess);
successOverlay.addEventListener("click", hideSuccess);

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  // Spam trap: real visitors never fill the hidden botcheck field
  const spamTrap = contactForm.elements.botcheck;
  if (spamTrap.value) return;

  const field = (id) => document.getElementById(id).value.trim();
  const email = field("email");

  const payload = {
    access_key: FORM_ACCESS_KEY,
    subject: "New Project Inquiry from Shree Achyutam Website",
    replyto: email,
    from_name: "Shree Achyutam Website",
    botcheck: spamTrap.value,
    Name: field("name"),
    Organization: field("org"),
    "Work Email": email,
    Phone: field("phone") || "-",
    Message: field("message"),
    Page: location.pathname,
  };

  setSending(true);
  setStatus("Sending…");

  try {
    const response = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(FORM_TIMEOUT_MS),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) {
      throw new Error(result.message || "Email service rejected the submission");
    }

    setStatus("");
    contactForm.reset();
    showSuccess();
  } catch (error) {
    console.error("Contact form error:", error);
    setStatus("Something went wrong. Please try again, or email support@shreeachyutam.in directly.", true);
  } finally {
    setSending(false);
  }
});
