/* ==========================================================================
   Hero 3D scene: a small smart-factory floor, built with three.js.

   - A robot arm picks boxes off a conveyor and sets them on a shipping pad,
     where they sink away ("shipped").
   - Three tiles around the platform: turning gears (automation), live bars
     (analytics) and a beacon sending out signal rings (IoT). Data pulses run
     along cables from each tile to the platform.
   - The camera leans toward the mouse and swings round as the hero scrolls
     away. Hovering a tile lights it up and pops it out.

   home.js loads this file only when WebGL works and motion is allowed;
   otherwise the SVG illustration (assets/hero-scene.svg) stays.
   Everything that moves is worked out from the clock (see the timeline),
   so nothing can drift out of step.
   ========================================================================== */

import {
  THREE, GREEN, BLUE,
  bodyMaterial, panelMaterial, glowMaterial,
  smooth, mix, outline, hexPrism, glowDisc,
  createRenderer, fitToCanvas, addLights, prepareScene, animateWhileVisible,
} from "./three-kit.js?v=3";


/* ---------- Layout (world units; y is up, the platform top is y = 0) ---------- */

const BELT_TOP = 0.42;            // height of the conveyor surface
const BOX_SIZE = 0.45;
const PICK_POINT = new THREE.Vector3(0.35, 0, 1.75);   // where the arm takes a box off the belt
const PAD_POINT = new THREE.Vector3(1.75, 0, -0.85);   // the shipping pad
const PAD_TOP = 0.16;
const BELT_START_X = -5;

const SHOULDER_Y = 0.75;          // the arm's shoulder joint, above its base
const UPPER_ARM = 1.45;
const FOREARM = 1.25;
const HAND = 0.3;                 // wrist to palm
const LIFT_Y = 1.9;               // palm height while carrying


/* ---------- Timeline ---------- */

const CYCLE = 4.2;                // seconds per pick-and-place
const BELT_TRAVEL = 6.5;          // seconds a box rides the belt
const RELEASE_AT = 0.63;          // point in the cycle where the box is let go
const BELT_SPEED = (PICK_POINT.x - BELT_START_X) / BELT_TRAVEL;


/* ---------- Gears ---------- */

function gearGeometry(radius, teeth, thickness) {
  const shape = new THREE.Shape();
  const steps = teeth * 4;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const r = i % 4 < 2 ? radius : radius * 0.8;   // two points on a tooth, two in the gap
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.holes.push(new THREE.Path().absarc(0, 0, radius * 0.3, 0, Math.PI * 2, true));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);   // lie flat
  return geometry;
}

/* ---------- The factory floor ---------- */

function buildPlatform(scene) {
  const platform = hexPrism(3.3, 0.36, bodyMaterial);
  platform.position.y = -0.18;
  scene.add(platform);

  // A glowing hexagon ring set into the top
  const ringPoints = [];
  for (let i = 0; i <= 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    ringPoints.push(new THREE.Vector3(Math.sin(angle) * 2.7, 0.01, Math.cos(angle) * 2.7));
  }
  const ring = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(ringPoints),
    new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.6 })
  );
  scene.add(ring);

  const glow = glowDisc(16);
  glow.position.y = -0.4;
  scene.add(glow);

  return { ring };
}

function buildConveyor(scene) {
  const length = PICK_POINT.x - BELT_START_X + 0.6;
  const centerX = BELT_START_X + length / 2 - 0.3;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(length, 0.16, 0.8), panelMaterial);
  frame.position.set(centerX, BELT_TOP - 0.08, PICK_POINT.z);
  outline(frame, 0.35);
  scene.add(frame);

  // Legs
  for (let x = BELT_START_X + 0.4; x < PICK_POINT.x; x += 1.6) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, BELT_TOP - 0.16, 0.6), bodyMaterial);
    leg.position.set(x, (BELT_TOP - 0.16) / 2, PICK_POINT.z);
    scene.add(leg);
  }

  // Slats that slide along the belt, so you can see it running
  const slatGap = 0.45;
  const slats = [];
  for (let i = 0; i < Math.floor(length / slatGap); i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.74), glowMaterial);
    slat.material = slat.material.clone();
    slat.material.emissiveIntensity = 0.35;
    slat.position.set(0, BELT_TOP + 0.005, PICK_POINT.z);
    scene.add(slat);
    slats.push(slat);
  }

  // End stop where the arm picks
  const stop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.8), glowMaterial);
  stop.position.set(PICK_POINT.x + BOX_SIZE / 2 + 0.06, BELT_TOP + 0.12, PICK_POINT.z);
  scene.add(stop);

  function update(time) {
    slats.forEach((slat, i) => {
      const travelled = (time * BELT_SPEED + i * slatGap) % (slats.length * slatGap);
      slat.position.x = BELT_START_X - 0.3 + travelled;
    });
  }
  return { update };
}

function buildPad(scene) {
  const pad = hexPrism(0.55, PAD_TOP, panelMaterial);
  pad.position.set(PAD_POINT.x, PAD_TOP / 2, PAD_POINT.z);
  scene.add(pad);
  const light = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 6), glowMaterial.clone());
  light.position.set(PAD_POINT.x, PAD_TOP + 0.01, PAD_POINT.z);
  scene.add(light);
  return { light };
}

// The arm: base → shoulder → elbow → wrist → hand with two fingers.
// pose(state) places the palm at a point using two-joint inverse kinematics.
function buildArm(scene) {
  const base = new THREE.Group();
  scene.add(base);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.35, 24), bodyMaterial);
  pedestal.position.y = 0.175;
  outline(pedestal, 0.3);
  base.add(pedestal);

  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.4, 24), panelMaterial);
  turret.position.y = 0.55;
  base.add(turret);
  const turretRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 8, 32), glowMaterial);
  turretRing.rotation.x = Math.PI / 2;
  turretRing.position.y = 0.38;
  base.add(turretRing);

  function link(length, thickness) {
    const geometry = new THREE.BoxGeometry(length, thickness, thickness);
    geometry.translate(length / 2, 0, 0);   // extends along +x from its joint
    const mesh = new THREE.Mesh(geometry, panelMaterial);
    outline(mesh, 0.4);
    return mesh;
  }
  function joint(radius) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.34, 20), bodyMaterial);
    mesh.rotation.x = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.75, 0.02, 6, 20), glowMaterial);
    cap.position.y = 0.175;
    cap.rotation.x = Math.PI / 2;
    mesh.add(cap);
    return mesh;
  }

  const shoulder = new THREE.Group();
  shoulder.position.y = SHOULDER_Y;
  base.add(shoulder);
  shoulder.add(joint(0.2), link(UPPER_ARM, 0.24));

  const elbow = new THREE.Group();
  elbow.position.x = UPPER_ARM;
  shoulder.add(elbow);
  elbow.add(joint(0.16), link(FOREARM, 0.19));

  const wrist = new THREE.Group();
  wrist.position.x = FOREARM;
  elbow.add(wrist);
  wrist.add(joint(0.12), link(HAND, 0.16));

  // Palm, two fingers and a light that shows when it is holding something
  const palm = new THREE.Group();
  palm.position.x = HAND;
  wrist.add(palm);
  const palmPlate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.62), bodyMaterial);
  palm.add(palmPlate);
  const fingers = [-1, 1].map((side) => {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.04), panelMaterial);
    finger.position.set(0.17, 0, side * 0.3);
    outline(finger, 0.5);
    palm.add(finger);
    return { finger, side };
  });
  const gripLight = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), glowMaterial.clone());
  gripLight.position.set(-0.04, 0.12, 0);
  palm.add(gripLight);

  const palmWorld = new THREE.Vector3();

  // state: { yaw, reach, y, grip } — the palm at `reach` from the base, height y
  function pose(state) {
    base.rotation.y = state.yaw;

    // Wrist target in the arm's own plane, measured from the shoulder
    const r = state.reach;
    const h = state.y + HAND - SHOULDER_Y;
    const distance = Math.min(Math.hypot(r, h), UPPER_ARM + FOREARM - 0.001);
    const cosElbow = (distance ** 2 - UPPER_ARM ** 2 - FOREARM ** 2) / (2 * UPPER_ARM * FOREARM);
    const elbowAngle = -Math.acos(THREE.MathUtils.clamp(cosElbow, -1, 1));   // elbow up
    const shoulderAngle = Math.atan2(h, r)
      - Math.atan2(FOREARM * Math.sin(elbowAngle), UPPER_ARM + FOREARM * Math.cos(elbowAngle));

    shoulder.rotation.z = shoulderAngle;
    elbow.rotation.z = elbowAngle;
    wrist.rotation.z = -Math.PI / 2 - shoulderAngle - elbowAngle;   // hand points straight down

    const gap = mix(0.36, BOX_SIZE / 2 + 0.03, state.grip);
    fingers.forEach(({ finger, side }) => { finger.position.z = side * gap; });
    gripLight.material.emissiveIntensity = 0.3 + state.grip * 1.5;

    palm.updateWorldMatrix(true, false);
    return palm.getWorldPosition(palmWorld);
  }

  return { pose };
}

// Where the palm sits for a point on the floor
function armTarget(point, y, grip) {
  return { yaw: Math.atan2(-point.z, point.x), reach: Math.hypot(point.x, point.z), y, grip };
}

const PICK_DOWN = BELT_TOP + BOX_SIZE;
const DROP_DOWN = PAD_TOP + BOX_SIZE;
const POSES = {
  pickOpen:   armTarget(PICK_POINT, PICK_DOWN, 0),
  pickClosed: armTarget(PICK_POINT, PICK_DOWN, 1),
  pickUp:     { ...armTarget(PICK_POINT, LIFT_Y, 1), reach: Math.hypot(PICK_POINT.x, PICK_POINT.z) * 0.85 },
  dropUp:     { ...armTarget(PAD_POINT, LIFT_Y, 1), reach: Math.hypot(PAD_POINT.x, PAD_POINT.z) * 0.85 },
  dropClosed: armTarget(PAD_POINT, DROP_DOWN, 1),
  dropOpen:   armTarget(PAD_POINT, DROP_DOWN, 0),
};
POSES.dropUpOpen = { ...POSES.dropUp, grip: 0 };
POSES.pickUpOpen = { ...POSES.pickUp, grip: 0 };

// [start, end, from, to] as parts of one cycle
const ARM_MOVES = [
  [0.00, 0.08, "pickOpen", "pickClosed"],   // grab
  [0.08, 0.25, "pickClosed", "pickUp"],     // lift
  [0.25, 0.48, "pickUp", "dropUp"],         // swing to the pad
  [0.48, 0.60, "dropUp", "dropClosed"],     // lower
  [0.60, 0.66, "dropClosed", "dropOpen"],   // let go
  [0.66, 0.78, "dropOpen", "dropUpOpen"],   // lift
  [0.78, 0.93, "dropUpOpen", "pickUpOpen"], // swing back
  [0.93, 1.00, "pickUpOpen", "pickOpen"],   // lower onto the next box
];

function armStateAt(phase) {
  const [start, end, from, to] = ARM_MOVES.find(([, end]) => phase <= end) || ARM_MOVES[ARM_MOVES.length - 1];
  const t = smooth((phase - start) / (end - start));
  const a = POSES[from], b = POSES[to];
  return { yaw: mix(a.yaw, b.yaw, t), reach: mix(a.reach, b.reach, t), y: mix(a.y, b.y, t), grip: mix(a.grip, b.grip, t) };
}

// Boxes: box number k is grabbed at k × CYCLE. Before that it rides the belt;
// after, the arm carries it, sets it on the pad, and it sinks away.
function buildBoxes(scene) {
  const pool = [];
  for (let i = 0; i < 4; i++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(BOX_SIZE, BOX_SIZE, BOX_SIZE), panelMaterial);
    outline(box, 0.8);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), glowMaterial);
    label.position.set(0, 0.06, BOX_SIZE / 2 + 0.001);
    box.add(label);
    scene.add(box);
    pool.push(box);
  }

  function update(time, palm) {
    const current = Math.floor(time / CYCLE);
    pool.forEach((box) => { box.visible = false; });

    for (let k = current - 1; k <= current + 2; k++) {
      const box = pool[((k % 4) + 4) % 4];
      const since = time - k * CYCLE;           // seconds since box k was grabbed
      box.scale.setScalar(1);
      box.rotation.set(0, 0, 0);

      if (since < -BELT_TRAVEL) continue;                         // not on the belt yet
      if (since < 0) {                                            // riding the belt
        box.position.set(PICK_POINT.x + since * BELT_SPEED, BELT_TOP + BOX_SIZE / 2, PICK_POINT.z);
        box.scale.setScalar(Math.min(1, (since + BELT_TRAVEL) / 0.4));   // appears at the start
      } else if (since < RELEASE_AT * CYCLE) {                    // in the hand, turning with the arm
        box.position.set(palm.x, palm.y - BOX_SIZE / 2, palm.z);
        box.rotation.y = Math.atan2(-palm.z, palm.x) - POSES.pickOpen.yaw;
      } else if (since < CYCLE * 1.25) {                          // on the pad, then sinking
        const sinking = smooth(THREE.MathUtils.clamp((since - CYCLE * 0.95) / (CYCLE * 0.3), 0, 1));
        box.position.set(PAD_POINT.x, PAD_TOP + BOX_SIZE / 2 - sinking * BOX_SIZE, PAD_POINT.z);
        box.rotation.y = POSES.dropOpen.yaw - POSES.pickOpen.yaw;
        box.scale.setScalar(1 - sinking);
      } else continue;
      box.visible = true;
    }
  }
  return { update };
}


/* ---------- Tiles around the platform ---------- */

function buildTile(scene, position) {
  const group = new THREE.Group();
  group.position.copy(position);
  scene.add(group);
  const tile = hexPrism(1.05, 0.26, bodyMaterial);
  tile.position.y = -0.13;
  group.add(tile);
  const edges = tile.children[0];
  edges.material = edges.material.clone();   // its own copy, so hovering lights only this tile
  return { group, tile, edges, hover: 0 };
}

function buildGearsTile(scene) {
  const tile = buildTile(scene, new THREE.Vector3(-4.3, -0.1, -1.7));
  const big = new THREE.Mesh(gearGeometry(0.5, 12, 0.14), panelMaterial);
  const small = new THREE.Mesh(gearGeometry(0.32, 8, 0.14), glowMaterial);
  outline(big, 0.6);
  big.position.set(-0.22, 0.02, 0.1);
  small.position.set(0.52, 0.02, -0.18);
  tile.group.add(big, small);
  tile.update = (time, speed) => {
    big.rotation.y = time * 0.8 * speed;
    small.rotation.y = -time * 0.8 * speed * (12 / 8) + 0.2;   // meshes with the big one
  };
  return tile;
}

function buildBarsTile(scene) {
  const tile = buildTile(scene, new THREE.Vector3(0.4, -0.1, -4.7));
  const bars = [-0.45, -0.15, 0.15, 0.45].map((x, i) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.2), i === 3 ? glowMaterial : panelMaterial);
    bar.geometry.translate(0, 0.5, 0);   // grows upward from the tile
    bar.position.set(x, 0, 0);
    if (i !== 3) outline(bar, 0.5);
    tile.group.add(bar);
    return bar;
  });
  tile.update = (time, speed) => {
    bars.forEach((bar, i) => {
      bar.scale.y = 0.35 + 0.35 * (i / 3) + 0.22 * Math.sin(time * 1.6 * speed + i * 1.3);
    });
  };
  return tile;
}

function buildBeaconTile(scene) {
  const tile = buildTile(scene, new THREE.Vector3(4.6, -0.1, -1.4));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1, 10), panelMaterial);
  mast.position.y = 0.5;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), glowMaterial);
  lamp.position.y = 1.08;
  tile.group.add(mast, lamp);

  const rings = [0, 1, 2].map(() => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.012, 6, 48),
      new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.08;
    tile.group.add(ring);
    return ring;
  });
  tile.update = (time, speed) => {
    rings.forEach((ring, i) => {
      const t = (time * 0.45 * speed + i / 3) % 1;   // 0 → 1 as a ring spreads out
      ring.scale.setScalar(0.15 + t * 1.1);
      ring.material.opacity = (1 - t) * 0.8;
    });
    lamp.scale.setScalar(1 + 0.15 * Math.sin(time * 4 * speed));
  };
  return tile;
}

// A cable from a tile to the platform's rim with pulses of data running in
function buildCable(scene, from) {
  const direction = new THREE.Vector3(from.x, 0, from.z).normalize();
  const start = new THREE.Vector3(from.x, 0, from.z).addScaledVector(direction, -0.95);
  start.y = from.y + 0.02;
  const end = direction.clone().multiplyScalar(3.1);
  end.y = 0.02;
  const middle = start.clone().lerp(end, 0.5);
  middle.y -= 0.5;                                  // it sags
  const curve = new THREE.QuadraticBezierCurve3(start, middle, end);

  scene.add(new THREE.Mesh(
    new THREE.TubeGeometry(curve, 32, 0.03, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x0d3a2f, emissive: GREEN, emissiveIntensity: 0.12 })
  ));
  const pulses = [0, 0.5].map(() => {
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glowMaterial);
    scene.add(pulse);
    return pulse;
  });
  return (time, speed) => {
    pulses.forEach((pulse, i) => {
      pulse.position.copy(curve.getPointAt((time * 0.35 * speed + i * 0.5) % 1));
    });
  };
}

// Specks of light drifting up
function buildSpecks(scene) {
  const count = 140;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1 + Math.random() * 6;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = Math.random() * 4;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const specks = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: GREEN, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false,
  }));
  scene.add(specks);
  return (time) => { specks.position.y = -((time * 0.15) % 1); specks.rotation.y = time * 0.03; };
}


/* ---------- Start ---------- */

/**
 * Put the scene into the hero in place of `fallback` (the SVG <img>).
 * Resolves to false, and leaves the SVG, if WebGL cannot start.
 */
export async function startHeroScene(hero, fallback) {
  const canvas = document.createElement("canvas");
  canvas.className = "hero-art hero-3d";
  canvas.setAttribute("aria-hidden", "true");

  const renderer = createRenderer(canvas);
  if (!renderer) return false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x060a0f, 16, 30);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  addLights(scene, new THREE.Vector3(0.6, 2.4, 0.4));   // the green glow sits over the arm

  const { ring } = buildPlatform(scene);
  const conveyor = buildConveyor(scene);
  const pad = buildPad(scene);
  const arm = buildArm(scene);
  const boxes = buildBoxes(scene);
  const tiles = [buildGearsTile(scene), buildBarsTile(scene), buildBeaconTile(scene)];
  const cables = tiles.map((tile) => buildCable(scene, tile.group.position));
  const specks = buildSpecks(scene);

  // Mouse: the camera leans toward it, and tiles under it light up
  const mouse = { x: 0, y: 0 };          // -0.5 … 0.5 across the hero
  const lean = { x: 0, y: 0 };           // eased copy of `mouse`
  const pointer = new THREE.Vector2(9, 9);   // over the canvas, in -1 … 1 (9 = off it)
  const raycaster = new THREE.Raycaster();

  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const heroBox = hero.getBoundingClientRect();
    mouse.x = (event.clientX - heroBox.left) / heroBox.width - 0.5;
    mouse.y = (event.clientY - heroBox.top) / heroBox.height - 0.5;
    const box = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
  });
  hero.addEventListener("pointerleave", () => { mouse.x = mouse.y = 0; pointer.set(9, 9); });

  function placeCamera(time) {
    lean.x += (mouse.x - lean.x) * 0.05;
    lean.y += (mouse.y - lean.y) * 0.05;
    const scrolled = Math.min(1, window.scrollY / hero.offsetHeight);   // 0 at the top, 1 when the hero is gone

    const around = 0.62 + lean.x * 0.5 + Math.sin(time * 0.12) * 0.1 + scrolled * 1.1;
    const up = 0.58 - lean.y * 0.2 + scrolled * 0.25;
    const distance = 19.5 - scrolled * 4;
    camera.position.set(
      Math.sin(around) * Math.cos(up) * distance,
      Math.sin(up) * distance + 0.6,
      Math.cos(around) * Math.cos(up) * distance
    );
    camera.lookAt(0.2, 0.3, -0.5);
  }

  function hoveredTile() {
    if (pointer.x > 1) return null;
    raycaster.setFromCamera(pointer, camera);
    return tiles.find((tile) => raycaster.intersectObject(tile.group, true).length > 0) || null;
  }

  function frame(time) {
    placeCamera(time);

    const phase = (time % CYCLE) / CYCLE;
    const palm = arm.pose(armStateAt(phase));
    boxes.update(time, palm);
    conveyor.update(time);

    const hovered = hoveredTile();
    tiles.forEach((tile, i) => {
      tile.hover += ((tile === hovered ? 1 : 0) - tile.hover) * 0.1;
      tile.update(time, 1);
      cables[i](time, 1);
      tile.edges.material.opacity = 0.45 + tile.hover * 0.55;
      // pop out: lift up and grow a little, animations keep their normal pace
      tile.group.position.y = -0.1 + tile.hover * 0.4;
      tile.group.scale.setScalar(1 + tile.hover * 0.12);
    });
    ring.material.opacity = 0.35 + 0.3 * Math.sin(time * 1.5);
    pad.light.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(time * 3);
    specks(time);

    renderer.render(scene, camera);
  }

  // Get the shaders ready first, then swap the canvas in for the SVG
  await prepareScene(renderer, scene, camera);
  fallback.before(canvas);
  fallback.remove();
  fitToCanvas(renderer, camera);
  animateWhileVisible(hero, frame, renderer);
  return true;
}
