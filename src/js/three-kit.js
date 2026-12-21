/* ==========================================================================
   Shared pieces for the 3D scenes (hero-scene.js, product-scenes.js):
   the site's materials, a few building helpers and the render loop.
   ========================================================================== */

import * as THREE from "../vendor/three.module.min.js";

export { THREE };


/* ---------- Look ---------- */

export const GREEN = 0x00ffb2;
export const BLUE = 0x19b8ff;

export const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x0f2420, roughness: 0.55, metalness: 0.35 });
export const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x163a32, roughness: 0.5, metalness: 0.3 });
export const glowMaterial = new THREE.MeshStandardMaterial({ color: GREEN, emissive: GREEN, emissiveIntensity: 1.2 });
const edgeMaterial = new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.5 });


/* ---------- Easing ---------- */

export const smooth = (t) => t * t * (3 - 2 * t);
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp01 = (t) => Math.min(1, Math.max(0, t));


/* ---------- Building helpers ---------- */

// Thin green outline along a mesh's hard edges
export function outline(mesh, opacity = 0.5) {
  const material = opacity === 0.5 ? edgeMaterial : edgeMaterial.clone();
  material.opacity = opacity;
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), material);
  mesh.add(lines);
  return lines;
}

export function hexPrism(radius, height, material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 6), material);
  outline(mesh);
  return mesh;
}

// A flat, soft round glow to put under things
export function glowDisc(size) {
  const pixels = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = pixels;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(pixels / 2, pixels / 2, 0, pixels / 2, pixels / 2, pixels / 2);
  gradient.addColorStop(0, "rgba(0,255,178,.55)");
  gradient.addColorStop(0.5, "rgba(0,255,178,.12)");
  gradient.addColorStop(1, "rgba(0,255,178,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, pixels, pixels);

  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false })
  );
  disc.rotation.x = -Math.PI / 2;
  return disc;
}


/* ---------- Rendering ---------- */

// A renderer on `canvas`, or null if WebGL cannot start
export function createRenderer(canvas) {
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    return renderer;
  } catch {
    return null;
  }
}

// Keep the renderer and camera matched to the canvas's size on the page
export function fitToCanvas(renderer, camera) {
  const canvas = renderer.domElement;
  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
}

// The usual lights: a soft sky, a sun and a green glow near the model
export function addLights(scene, glowAt) {
  scene.add(new THREE.HemisphereLight(0x9fffe6, 0x05100d, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(5, 9, 6);
  scene.add(sun);
  const glow = new THREE.PointLight(GREEN, 6, 7, 2);
  glow.position.copy(glowAt);
  scene.add(glow);
}

// Call frame(seconds) on every animation frame while `element` is on screen
export function animateWhileVisible(element, frame) {
  const clock = new THREE.Clock();
  let running = false;

  function tick() {
    if (!running) return;
    frame(clock.getElapsedTime());
    requestAnimationFrame(tick);
  }

  new IntersectionObserver(([entry]) => {
    const wasRunning = running;
    running = entry.isIntersecting;
    if (running && !wasRunning) requestAnimationFrame(tick);
  }).observe(element);
}
