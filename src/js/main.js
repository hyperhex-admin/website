/* ------------------------------------------------------------------ *
 * UI behaviour — runs immediately and never waits on a third party.
 * ------------------------------------------------------------------ */

/* The form is POSTed to FormSubmit, which emails every submission to
   support@shreeachyutam.in. No backend or API key is required. */
const FORM_ENDPOINT = "https://formsubmit.co/ajax/support@shreeachyutam.in";

/* SCROLL REVEAL */
const reveals = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  reveals.forEach((el) => observer.observe(el));
} else {
  reveals.forEach((el) => el.classList.add("visible"));
}

/* MOBILE NAV */
const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");
const navBackdrop = document.getElementById("navBackdrop");

if (navToggle && navLinks) {
  const setNav = (open) => {
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    navLinks.classList.toggle("open", open);
    document.body.classList.toggle("nav-open", open);
    if (navBackdrop) navBackdrop.classList.toggle("open", open);
  };
  const isOpen = () => navToggle.getAttribute("aria-expanded") === "true";

  navToggle.addEventListener("click", () => setNav(!isOpen()));
  navLinks.querySelectorAll("a, button").forEach((el) => {
    el.addEventListener("click", () => setNav(false));
  });
  if (navBackdrop) navBackdrop.addEventListener("click", () => setNav(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) {
      setNav(false);
      navToggle.focus();
    }
  });
  window.matchMedia("(min-width: 901px)").addEventListener("change", (e) => {
    if (e.matches) setNav(false);
  });
}

/* ------------------------------------------------------------------ *
 * CONTACT FORM
 * ------------------------------------------------------------------ */
const contactForm = document.getElementById("contactForm");
const submitBtn = document.getElementById("submitBtn");
const btnText = document.getElementById("btnText");
const btnLoading = document.getElementById("btnLoading");
const formOverlay = document.getElementById("formOverlay");
const formSuccess = document.getElementById("formSuccess");
const closeSuccess = document.getElementById("closeSuccess");
const formStatus = document.getElementById("formStatus");
let lastFocused = null;

function setStatus(message, isError = false) {
  if (!formStatus) return;
  formStatus.textContent = message;
  formStatus.classList.toggle("error", isError);
}

function openSuccess() {
  if (!formSuccess || !formOverlay) return;
  lastFocused = document.activeElement;
  formOverlay.style.display = "block";
  formSuccess.style.display = "block";
  if (closeSuccess) closeSuccess.focus();
  document.addEventListener("keydown", onSuccessKeydown);
}

function hideSuccess() {
  if (!formSuccess || !formOverlay) return;
  formOverlay.style.display = "none";
  formSuccess.style.display = "none";
  document.removeEventListener("keydown", onSuccessKeydown);
  if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
}

function onSuccessKeydown(e) {
  if (e.key === "Escape") hideSuccess();
}

if (contactForm) {
  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    // Honeypot: hidden field must stay empty.
    const gotcha = contactForm.querySelector('[name="_gotcha"]');
    if (gotcha && gotcha.value) return;

    btnText.style.display = "none";
    btnLoading.style.display = "inline";
    submitBtn.disabled = true;
    setStatus("Sending…");

    const formData = {
      type: "contact",
      name: document.getElementById("name").value.trim(),
      organization: document.getElementById("org").value.trim(),
      email: document.getElementById("email").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      message: document.getElementById("message").value.trim(),
      page: window.location.pathname
    };

    try {
      const payload = {
        _subject: "New Project Inquiry from Shree Achyutam Website",
        _replyto: formData.email,
        _gotcha: gotcha ? gotcha.value : "",
        Name: formData.name,
        Organization: formData.organization,
        "Work Email": formData.email,
        Phone: formData.phone || "-",
        Message: formData.message,
        Page: formData.page
      };

      const response = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error("Email service returned " + response.status);

      const result = await response.json().catch(() => ({}));
      if (result.success === "false" || result.success === false) {
        throw new Error(result.message || "Email service rejected the submission");
      }

      setStatus("");
      openSuccess();
      contactForm.reset();
    } catch (error) {
      console.error("Contact form error:", error);
      setStatus(
        "Something went wrong. Please try again, or email support@shreeachyutam.in directly.",
        true
      );
    } finally {
      btnText.style.display = "inline";
      btnLoading.style.display = "none";
      submitBtn.disabled = false;
    }
  });
}

if (closeSuccess) closeSuccess.addEventListener("click", hideSuccess);
if (formOverlay) formOverlay.addEventListener("click", hideSuccess);

/* SERVICE CARDS — on hover the card tilts toward the cursor and a spotlight follows it */
const tiltOff = window.matchMedia("(prefers-reduced-motion: reduce)");
const TILT = 7; // degrees at the card's edge
document.querySelectorAll(".service-card").forEach((card) => {
  card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", e.clientX - r.left + "px");
    card.style.setProperty("--my", e.clientY - r.top + "px");
    if (e.pointerType !== "mouse" || tiltOff.matches) return;
    const x = (e.clientX - r.left) / r.width - 0.5; // -0.5 … 0.5
    const y = (e.clientY - r.top) / r.height - 0.5;
    const angle = TILT * 2 * Math.hypot(x, y);
    if (angle > 0.01) card.style.rotate = `${-y} ${x} 0 ${angle}deg`;
  });
  card.addEventListener("pointerleave", () => {
    card.style.rotate = "";
  });
});
