/* ==========================================================================
   Products page: a small 3D model in each product's detail panel.

   - ERP:            stacked data disks turning, with stock crates in orbit.
   - Ghost Jobs:     a job posting is scanned, eight checks light up one by
                     one, then a ghost rises out of it.
   - CBM Calculator: a container with its three measurements fills up with
                     boxes, layer by layer.
   - Sign:           a pen writes a signature on a document; a check appears.

   Each model stands on the same hexagon base and leans toward the mouse.
   products.js loads this file only when WebGL works and motion is allowed;
   without it the panels look as they always did.
   ========================================================================== */

import {
  THREE, GREEN, BLUE,
  bodyMaterial, panelMaterial, glowMaterial,
  smooth, mix, clamp01, outline, hexPrism, glowDisc,
  createRenderer, fitToCanvas, addLights, prepareScene, animateWhileVisible,
} from "./three-kit.js?v=3";


/* ---------- Small helpers ---------- */

// A material of its own, so one part can glow without lighting up the rest
const ownGlow = (intensity = 1.2) => {
  const material = glowMaterial.clone();
  material.emissiveIntensity = intensity;
  return material;
};

// Flat strips that stand for lines of text on a card
function textLines(card, widths, top, gap, depth) {
  widths.forEach((width, i) => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.05), ownGlow(i === 0 ? 0.9 : 0.25));
    line.position.set(-0.5 + width / 2, top - i * gap, depth);
    card.add(line);
  });
}


/* ---------- ERP: the data core ---------- */

function buildErp(model) {
  const disks = [0.25, 0.6, 0.95].map((y, i) => {
    const disk = hexPrism(0.95 - i * 0.12, 0.16, i === 1 ? panelMaterial : bodyMaterial);
    disk.position.y = y;
    model.add(disk);
    return disk;
  });

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 16), glowMaterial);
  core.position.y = 0.75;
  model.add(core);

  const crates = Array.from({ length: 6 }, (_, i) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), panelMaterial);
    outline(crate, 0.8);
    crate.userData.angle = (i / 6) * Math.PI * 2;
    model.add(crate);
    return crate;
  });

  return (time) => {
    disks.forEach((disk, i) => { disk.rotation.y = time * (i % 2 ? -0.6 : 0.4); });
    core.material.emissiveIntensity = 1 + 0.4 * Math.sin(time * 3);
    crates.forEach((crate, i) => {
      const angle = crate.userData.angle + time * 0.5;
      crate.position.set(Math.cos(angle) * 1.45, 0.6 + Math.sin(time * 2 + i) * 0.12, Math.sin(angle) * 1.45);
      crate.rotation.set(time * 0.7, time, 0);
    });
  };
}


/* ---------- Ghost Jobs: scan, check, ghost ---------- */

const GHOST_CYCLE = 6;       // seconds
const CHECK_EVERY = 0.4;     // seconds between the eight checks

function ghostShape() {
  // A bell outline turned round its axis, with a wavy hem
  const profile = [];
  for (let i = 0; i <= 10; i++) {
    const angle = (i / 10) * (Math.PI / 2);
    profile.push(new THREE.Vector2(Math.sin(angle) * 0.42, 0.55 + Math.cos(angle) * 0.42));
  }
  profile.push(new THREE.Vector2(0.42, 0), new THREE.Vector2(0.001, 0));
  const geometry = new THREE.LatheGeometry(profile.reverse(), 24);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    if (positions.getY(i) < 0.02) {
      const angle = Math.atan2(positions.getZ(i), positions.getX(i));
      positions.setY(i, 0.06 * Math.sin(angle * 6));
    }
  }
  return geometry;
}

function buildGhostJobs(model) {
  const card = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.45, 0.05), panelMaterial);
  card.position.y = 0.95;
  outline(card, 0.7);
  textLines(card, [0.7, 0.95, 0.8, 0.9, 0.55], 0.5, 0.2, 0.03);
  model.add(card);

  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 0.05),
    new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.9 })
  );
  beam.position.z = 0.06;
  card.add(beam);

  // Eight checks around the card
  const checks = Array.from({ length: 8 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 2;
    const check = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), ownGlow(0.1));
    check.position.set(Math.cos(angle) * 1.05, 0.95 + Math.sin(angle) * 1.05, 0);
    model.add(check);
    return check;
  });

  const ghost = new THREE.Mesh(ghostShape(), new THREE.MeshBasicMaterial({
    color: GREEN, wireframe: true, transparent: true, depthWrite: false,
  }));
  ghost.position.z = -0.25;
  model.add(ghost);

  return (time) => {
    const t = time % GHOST_CYCLE;
    beam.position.y = 0.65 * Math.sin(time * 2.2);
    beam.visible = t < 8 * CHECK_EVERY + 0.3;

    checks.forEach((check, i) => {
      const lit = t > (i + 1) * CHECK_EVERY && t < GHOST_CYCLE - 0.4;
      check.material.emissiveIntensity = mix(check.material.emissiveIntensity, lit ? 1.6 : 0.1, 0.2);
    });

    // After the eighth check the ghost floats up out of the card, then fades
    const rise = clamp01((t - 8 * CHECK_EVERY - 0.2) / 1.6);
    const fade = clamp01((GHOST_CYCLE - 0.5 - t) / 0.6);
    ghost.position.y = 0.4 + smooth(rise) * 1.1 + Math.sin(time * 3) * 0.04;
    ghost.material.opacity = smooth(rise) * fade * 0.85;
    ghost.rotation.y = time * 0.8;
    ghost.visible = ghost.material.opacity > 0.01;
  };
}


/* ---------- CBM Calculator: a container filling up ---------- */

const CBM_CYCLE = 7;        // seconds
const CONTAINER = 1.5;      // edge length
const CELLS = 3;            // boxes per edge

function measurementLine(from, to) {
  const ticks = to.clone().sub(from).normalize().cross(new THREE.Vector3(0, 1, 0.3)).normalize().multiplyScalar(0.08);
  // Pairs of points: a tick at each end and the line between them
  const points = [
    from.clone().add(ticks), from.clone().sub(ticks),
    from, to,
    to.clone().add(ticks), to.clone().sub(ticks),
  ];
  return new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: BLUE })
  );
}

function buildCbm(model) {
  const half = CONTAINER / 2;
  const container = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(CONTAINER, CONTAINER, CONTAINER)),
    new THREE.LineBasicMaterial({ color: GREEN })
  );
  container.position.y = half + 0.02;
  model.add(container);

  // Length, width and height, just outside the container
  const out = half + 0.2;
  container.add(
    measurementLine(new THREE.Vector3(-half, -half, out), new THREE.Vector3(half, -half, out)),
    measurementLine(new THREE.Vector3(out, -half, half), new THREE.Vector3(out, -half, -half)),
    measurementLine(new THREE.Vector3(-out, -half, out), new THREE.Vector3(-out, half, out))
  );

  // 27 boxes, filled bottom layer first
  const cell = CONTAINER / CELLS;
  const boxes = [];
  for (let y = 0; y < CELLS; y++) {
    for (let z = 0; z < CELLS; z++) {
      for (let x = 0; x < CELLS; x++) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(cell * 0.86, cell * 0.86, cell * 0.86), panelMaterial);
        outline(box, 0.45);
        box.position.set((x + 0.5) * cell - half, (y + 0.5) * cell - half, (z + 0.5) * cell - half);
        container.add(box);
        boxes.push(box);
      }
    }
  }

  return (time) => {
    const t = time % CBM_CYCLE;
    const filled = (t / (CBM_CYCLE - 2)) * boxes.length;     // fills over the first 5 seconds
    const emptying = clamp01((t - (CBM_CYCLE - 1)) / 0.8);    // and empties at the end
    boxes.forEach((box, i) => {
      const grow = clamp01(filled - i) * (1 - emptying);
      box.scale.setScalar(Math.max(0.001, smooth(grow)));
      box.visible = grow > 0;
    });
    model.rotation.y = time * 0.35;
  };
}


/* ---------- Sign: pen, signature, check ---------- */

const SIGN_CYCLE = 5;       // seconds
const WRITE_TIME = 2.2;     // seconds to write the signature

function buildSign(model) {
  const page = new THREE.Group();
  page.position.y = 0.9;
  page.rotation.x = -0.55;   // leaning back, like a page on a stand
  model.add(page);

  const paper = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.55, 0.04), panelMaterial);
  outline(paper, 0.7);
  textLines(paper, [0.6, 1, 0.95, 1, 0.7], 0.58, 0.17, 0.025);
  page.add(paper);

  // The signature: a loopy curve near the bottom of the page
  const scribble = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    scribble.push(new THREE.Vector3(
      -0.42 + t * 0.84 + Math.sin(t * Math.PI * 6) * 0.06,
      -0.42 + Math.sin(t * Math.PI * 3) * 0.1 + Math.cos(t * Math.PI * 6) * 0.05,
      0.035
    ));
  }
  const curve = new THREE.CatmullRomCurve3(scribble);
  const SEGMENTS = 160;
  const ink = new THREE.Mesh(new THREE.TubeGeometry(curve, SEGMENTS, 0.014, 6, false), glowMaterial);
  page.add(ink);
  const indicesPerSegment = 6 * 6;   // two triangles for each of the tube's six sides

  // The pen: a body and a glowing tip, leaning over the page
  const pen = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.7, 12), bodyMaterial);
  body.position.y = 0.45;
  outline(body, 0.5);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 12), glowMaterial);
  tip.rotation.x = Math.PI;
  tip.position.y = 0.06;
  pen.add(body, tip);
  pen.rotation.set(0.5, 0, -0.45);
  page.add(pen);

  // A check mark in a ring, once it is signed
  const stamp = new THREE.Group();
  stamp.position.set(0.32, 0.12, 0.05);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 32), ownGlow(1.4));
  const tick = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.09, 0, 0), new THREE.Vector3(-0.02, -0.07, 0), new THREE.Vector3(0.1, 0.08, 0),
    ], false, "catmullrom", 0), 12, 0.022, 6, false),
    glowMaterial
  );
  stamp.add(ring, tick);
  page.add(stamp);

  return (time) => {
    const t = time % SIGN_CYCLE;
    const written = clamp01(t / WRITE_TIME);
    ink.geometry.setDrawRange(0, Math.floor(written * SEGMENTS) * indicesPerSegment);
    ink.visible = t < SIGN_CYCLE - 0.4;

    // The pen follows the end of the ink, then lifts away
    const lifted = clamp01((t - WRITE_TIME) / 0.5);
    const point = curve.getPointAt(Math.max(0.001, written));
    pen.position.set(point.x + lifted * 0.3, point.y + lifted * 0.2, point.z + lifted * 0.35);

    const pop = clamp01((t - WRITE_TIME - 0.3) / 0.35);
    const gone = clamp01((t - (SIGN_CYCLE - 0.6)) / 0.4);
    stamp.scale.setScalar(Math.max(0.001, smooth(pop) * (1 - gone) * (1 + 0.15 * Math.sin(pop * Math.PI))));
    model.rotation.y = Math.sin(time * 0.6) * 0.25;
  };
}


/* ---------- Start ---------- */

const MODELS = {
  erp: buildErp,
  ghostjobs: buildGhostJobs,
  cbm: buildCbm,
  sign: buildSign,
};

async function startPanelScene(panel, buildModel) {
  const canvas = document.createElement("canvas");
  canvas.className = "detail-3d";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = createRenderer(canvas);
  if (!renderer) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  camera.position.set(0, 2.1, 6);
  camera.lookAt(0, 0.75, 0);
  addLights(scene, new THREE.Vector3(1.2, 2.5, 1.5));

  // The hexagon base every model stands on
  const base = hexPrism(1.35, 0.14, bodyMaterial);
  base.position.y = -0.07;
  const glow = glowDisc(4);
  glow.position.y = -0.16;
  scene.add(base, glow);

  // `holder` leans toward the mouse; the model inside it does its own moves
  const holder = new THREE.Group();
  const model = new THREE.Group();
  holder.add(model);
  scene.add(holder);
  const update = buildModel(model);

  const lean = { x: 0, y: 0, targetX: 0, targetY: 0 };
  panel.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const box = canvas.getBoundingClientRect();
    lean.targetX = THREE.MathUtils.clamp((event.clientX - (box.left + box.width / 2)) / box.width, -1, 1);
    lean.targetY = THREE.MathUtils.clamp((event.clientY - (box.top + box.height / 2)) / box.height, -1, 1);
  });
  panel.addEventListener("pointerleave", () => { lean.targetX = lean.targetY = 0; });

  await prepareScene(renderer, scene, camera);   // shaders first, so showing it never stutters
  panel.querySelector(".detail-head").after(canvas);
  panel.classList.add("has-3d");
  fitToCanvas(renderer, camera);

  animateWhileVisible(canvas, (time) => {
    lean.x += (lean.targetX - lean.x) * 0.06;
    lean.y += (lean.targetY - lean.y) * 0.06;
    holder.rotation.set(lean.y * 0.25, lean.x * 0.6, 0);
    base.rotation.y = holder.rotation.y;
    update(time);
    renderer.render(scene, camera);
  }, renderer);
}

/** Add a model to each product panel that has one in MODELS (by its id). */
export function startProductScenes(panels) {
  panels.forEach((panel) => {
    const buildModel = MODELS[panel.id];
    if (buildModel) startPanelScene(panel, buildModel);
  });
}
