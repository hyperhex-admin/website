/* ==========================================================================
   Shared behaviour — imported by the page scripts (home.js, products.js,
   partnership.js). Nothing runs on import; each page calls what it needs.
   ========================================================================== */

export const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
export const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)");


/* Add .visible to each .reveal element the first time it scrolls into view.
   The fade itself is CSS (base.css). */
export function revealOnScroll() {
  const elements = document.querySelectorAll(".reveal");

  if (!("IntersectionObserver" in window)) {
    elements.forEach((el) => el.classList.add("visible"));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });

  elements.forEach((el) => observer.observe(el));
}


/* A thin green bar along the top of the window that fills as you scroll. */
export function showScrollProgress() {
  const bar = document.createElement("div");
  bar.className = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);

  let frameRequested = false;

  function update() {
    frameRequested = false;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0;
    bar.style.setProperty("--p", progress);
  }

  window.addEventListener("scroll", () => {
    if (!frameRequested) {
      frameRequested = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });

  update();
}


/* Buttons that lean toward the mouse and settle back when it leaves.
   The CSS for each button transitions `translate`. */
export function makeMagnetic(elements) {
  if (!hasMouse.matches || reducedMotion.matches) return;

  elements.forEach((el) => {
    el.addEventListener("pointermove", (event) => {
      const box = el.getBoundingClientRect();
      const x = (event.clientX - box.left - box.width / 2) * 0.18;
      const y = (event.clientY - box.top - box.height / 2) * 0.3;
      el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.translate = "";
    });
  });
}


/* Give each element its position in the list as a CSS variable, e.g.
   numberItems(pills, "--pill-index"), so CSS can stagger their animations. */
export function numberItems(elements, property) {
  elements.forEach((el, index) => el.style.setProperty(property, index));
}


/* The "Back to top" button in the footer. */
export function setupBackToTop() {
  document.querySelectorAll(".back-to-top").forEach((button) => {
    button.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
    });
  });
}


/* Whether to show the three.js scenes: WebGL works, motion is allowed and
   the visitor has not asked to save data. */
export function canShow3D() {
  if (reducedMotion.matches || navigator.connection?.saveData) return false;
  return Boolean(document.createElement("canvas").getContext("webgl2"));
}

/* Run `callback` once, after the page has loaded, or after 2s if something
   slow (like the footer map) is holding up the load event. Used to fetch
   heavy extras such as three.js without slowing the first view. */
export function whenPageSettled(callback) {
  let done = false;
  const runOnce = () => {
    if (done) return;
    done = true;
    callback();
  };
  if (document.readyState === "complete") runOnce();
  else window.addEventListener("load", runOnce, { once: true });
  setTimeout(runOnce, 2000);
}
