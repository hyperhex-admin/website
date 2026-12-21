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
  rippleDotField,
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
// A dot-matrix field behind the technology stack that reacts to the mouse
rippleDotField(document.querySelectorAll(".stack"));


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

    // Tilt for mouse only
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    const x = (event.clientX - box.left) / box.width - 0.5;   // -0.5 … 0.5
    const y = (event.clientY - box.top) / box.height - 0.5;
    const angle = MAX_TILT * 2 * Math.hypot(x, y);
    if (angle > 0.01) card.style.rotate = `${-y} ${x} 0 ${angle}deg`;
  });

  card.addEventListener("pointerleave", () => {
    card.style.rotate = "";
  });
});


/* ---------- Contact form → email ---------- */
// FormSubmit emails every message to support@shreeachyutam.in.
// No backend or API key is needed (see README for the one-time activation).

const FORM_ENDPOINT = "https://formsubmit.co/ajax/support@shreeachyutam.in";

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

  // Spam trap: real visitors never fill the hidden _gotcha field
  const spamTrap = contactForm.elements._gotcha;
  if (spamTrap.value) return;

  const field = (id) => document.getElementById(id).value.trim();
  const email = field("email");

  const payload = {
    _subject: "New Project Inquiry from Shree Achyutam Website",
    _replyto: email,
    _gotcha: spamTrap.value,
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
    });
    if (!response.ok) throw new Error("Email service returned " + response.status);

    const result = await response.json().catch(() => ({}));
    if (String(result.success) === "false") {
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
