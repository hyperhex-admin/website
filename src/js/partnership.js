/* ==========================================================================
   "Request a Website" page behaviour (/partnership/).
   ========================================================================== */

import { reducedMotion, setupBackToTop } from "./site.js";
import { initSiteEffects, scrambleOnReveal } from "./effects.js?v=4";

setupBackToTop();
initSiteEffects();
scrambleOnReveal(document.querySelectorAll(".hero-tag, .section-label"));

const form = document.getElementById("partnerForm");
// The option cards sit above the <form>, so they are not part of form.elements
const perks = document.querySelectorAll(".perk");
const perkInputs = document.querySelectorAll('input[name="websiteType"]');

function chosenWebsiteType() {
  const checked = document.querySelector('input[name="websiteType"]:checked');
  return checked ? checked.value : "";
}


/* ---------- Typing headline: "Let's build your website. / catalog. / …" ---------- */

const TYPED_WORDS = ["website.", "catalog.", "online store.", "brand."];
const TYPE_SPEED = 95;      // ms per letter typed
const DELETE_SPEED = 45;    // ms per letter deleted
const HOLD_WORD = 2200;     // ms a finished word stays on screen
const PAUSE_BETWEEN = 350;  // ms of empty line before the next word

function startTypingHeadline() {
  const typed = document.querySelector(".h1-type");
  let wordIndex = 0;
  let letters = TYPED_WORDS[0].length;   // the page loads showing the first word in full
  let deleting = true;

  function step() {
    const word = TYPED_WORDS[wordIndex];

    if (deleting) {
      letters--;
      typed.textContent = word.slice(0, letters);
      if (letters > 0) return setTimeout(step, DELETE_SPEED);

      deleting = false;
      wordIndex = (wordIndex + 1) % TYPED_WORDS.length;
      return setTimeout(step, PAUSE_BETWEEN);
    }

    letters++;
    typed.textContent = word.slice(0, letters);
    if (letters < word.length) return setTimeout(step, TYPE_SPEED);

    deleting = true;
    setTimeout(step, HOLD_WORD);
  }

  step();
}

if (!reducedMotion.matches) {
  // Start once the headline has slid in (after the intro loader on a first visit)
  const loaderShown = !document.documentElement.classList.contains("loader-skip");
  const headlineIn = loaderShown ? 2650 : 1200;
  setTimeout(startTypingHeadline, headlineIn + HOLD_WORD);
}


/* ---------- "What do you need?" option cards ---------- */

function markSelectedPerk() {
  perks.forEach((perk) => {
    perk.classList.toggle("selected", perk.querySelector("input").checked);
  });
}

perkInputs.forEach((input) => {
  input.addEventListener("change", () => {
    markSelectedPerk();
    updateProgress();
  });
});


/* ---------- Brief progress: website type + the five main fields ---------- */

const progressBox = document.getElementById("briefProgress");
const progressFill = document.getElementById("bpFill");
const progressCount = document.getElementById("bpCount");
const requiredFields = ["name", "email", "company", "timeline", "message"].map((id) => document.getElementById(id));
const totalSteps = requiredFields.length + 1;

function updateProgress() {
  let done = chosenWebsiteType() ? 1 : 0;
  requiredFields.forEach((field) => {
    if (field.value.trim() && field.checkValidity()) done++;
  });

  progressFill.style.width = (done / totalSteps) * 100 + "%";
  progressCount.textContent = done + "/" + totalSteps;
  progressBox.classList.toggle("done", done === totalSteps);
}

form.addEventListener("input", updateProgress);
form.addEventListener("change", updateProgress);
updateProgress();

function clearForm() {
  form.reset();
  perkInputs.forEach((input) => { input.checked = false; });
  markSelectedPerk();
  updateProgress();
}


/* ---------- Celebration: the tick draws itself and green hexagons burst out ---------- */

const CONFETTI_COUNT = 36;
const CONFETTI_COLOURS = ["#00FFB2", "#00c887", "#7dffd6", "#EEF4FA"];

function celebrate(dialog) {
  // Restart the CSS animations (the tick) even if they ran before
  dialog.classList.remove("celebrate");
  void dialog.offsetWidth;
  dialog.classList.add("celebrate");

  if (reducedMotion.matches || !Element.prototype.animate) return;

  const layer = document.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  let remaining = CONFETTI_COUNT;

  for (let i = 0; i < CONFETTI_COUNT; i++) {
    const piece = document.createElement("i");
    piece.style.setProperty("--size", 6 + Math.random() * 10 + "px");
    piece.style.setProperty("--colour", CONFETTI_COLOURS[i % CONFETTI_COLOURS.length]);
    layer.appendChild(piece);

    // Fly outward in a ring, spinning, then fall and fade
    const angle = (i / CONFETTI_COUNT) * Math.PI * 2 + Math.random() * 0.4;
    const distance = 160 + Math.random() * 220;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    const spin = (Math.random() - 0.5) * 720;

    const flight = piece.animate([
      { transform: "translate(0, 0) rotate(0) scale(.4)", opacity: 1 },
      { transform: `translate(${x * 0.8}px, ${y * 0.8}px) rotate(${spin * 0.7}deg) scale(1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${x}px, ${y + 120}px) rotate(${spin}deg) scale(.8)`, opacity: 0 },
    ], {
      duration: 1300 + Math.random() * 600,
      delay: Math.random() * 120,
      easing: "cubic-bezier(.15,.7,.3,1)",
    });

    flight.onfinish = () => {
      remaining--;
      if (remaining === 0) layer.remove();
    };
  }
}


/* ---------- "Request sent" pop-up ---------- */

const successOverlay = document.getElementById("successOverlay");
const successDialog = document.getElementById("successModal");
const successClose = document.getElementById("closeModal");
let focusBeforeDialog = null;

function closeOnEscape(event) {
  if (event.key === "Escape") hideSuccess();
}

function showSuccess() {
  focusBeforeDialog = document.activeElement;
  successOverlay.hidden = false;
  successDialog.hidden = false;
  celebrate(successDialog);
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


/* ---------- Sending the form → email ---------- */
// Web3Forms emails every request to support@shreeachyutam.in (the key only allows sending to that inbox).

const FORM_ENDPOINT = "https://api.web3forms.com/submit";
const FORM_ACCESS_KEY = "beff2321-69a0-402b-b7c4-df1632b5bc19";
const FORM_TIMEOUT_MS = 15000;

const submitButton = document.getElementById("submitBtn");
const formStatus = document.getElementById("formStatus");

function setStatus(message, isError = false) {
  formStatus.textContent = message;
  formStatus.classList.toggle("error", isError);
}

function setSending(sending) {
  submitButton.disabled = sending;
  submitButton.textContent = sending ? "Sending..." : "Send Website Request";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  // Spam trap: real visitors never fill the hidden botcheck field
  const spamTrap = form.elements.botcheck;
  if (spamTrap.value) return;

  const field = (id) => document.getElementById(id).value.trim();
  const email = field("email");

  const payload = {
    access_key: FORM_ACCESS_KEY,
    subject: "New Website Request from Shree Achyutam Website",
    replyto: email,
    from_name: "Shree Achyutam Website",
    botcheck: spamTrap.value,
    Name: field("name"),
    "Work Email": email,
    Company: field("company"),
    Phone: field("phone") || "-",
    "Current Website": field("website") || "-",
    Timeline: field("timeline"),
    "Website Type": chosenWebsiteType(),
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
    clearForm();
    showSuccess();
  } catch (error) {
    console.error("Website request error:", error);
    setStatus("Something went wrong. Please try again, or email support@shreeachyutam.in directly.", true);
  } finally {
    setSending(false);
  }
});
