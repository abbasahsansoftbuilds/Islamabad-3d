// =====================================================================
//  main.js — Entry point: renderer, scene, lights, controls, interaction.
// =====================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CSS2DRenderer, CSS2DObject,
} from 'three/addons/renderers/CSS2DRenderer.js';
import { COLORS, LANDMARKS, VIEWS } from './config.js';
import { createGround, createHills, createLake, createSky } from './terrain.js';
import { createCity } from './city.js';
import { createLandmarks } from './landmarks.js';

// ---- Renderer -------------------------------------------------------
const container = document.getElementById('app');

// Probe WebGL step by step so we can report exactly where it fails.
function probeWebGL() {
  const steps = [];
  const c = document.createElement('canvas');
  const gl2 = c.getContext('webgl2');
  steps.push(`webgl2: ${gl2 ? 'OK' : 'null'}`);
  if (gl2) return { ok: true, steps, ctx: gl2 };
  const gl1 = c.getContext('webgl') || c.getContext('experimental-webgl');
  steps.push(`webgl: ${gl1 ? 'OK' : 'null'}`);
  return { ok: !!gl1, steps, ctx: gl1 };
}

// If the browser cannot create a WebGL context (hardware acceleration off,
// GPU blocklisted, VM / remote session), show actionable guidance instead
// of a raw stack trace on the loading overlay.
function showFatalWebGLError(err) {
  const loading = document.getElementById('loading');
  if (!loading) return;
  const probe = probeWebGL();
  loading.innerHTML = `
    <div class="fatal-card">
      <h2>This browser can’t start WebGL</h2>
      <p class="fatal-msg">${(err && err.message) || 'Unknown error'}</p>
      <p class="fatal-msg">Probe — ${probe.steps.join(' · ')} · UA: ${navigator.userAgent}</p>
      <ul>
        <li>Test <a href="https://get.webgl.org" target="_blank" rel="noopener">get.webgl.org</a> in this browser.</li>
        <li><strong>Chrome / Edge:</strong> check <code>chrome://gpu</code> and
            <code>chrome://settings/system</code> → “Use graphics acceleration when available”.</li>
        <li>Remote / VM sessions usually have no GPU — run the browser on the host machine.</li>
      </ul>
    </div>`;
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (err) {
  showFatalWebGLError(err);
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

// Label renderer (CSS2D overlay)
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = 'fixed';
labelRenderer.domElement.style.inset = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
labelRenderer.domElement.style.zIndex = '5';
document.body.appendChild(labelRenderer.domElement);

// ---- Scene & camera -------------------------------------------------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(COLORS.fog, 1400, 4200);

const camera = new THREE.PerspectiveCamera(
  55, window.innerWidth / window.innerHeight, 1, 9000
);
camera.position.set(...VIEWS.overview.pos);

// ---- Controls -------------------------------------------------------
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(...VIEWS.overview.target);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.49; // don't go below ground
controls.minDistance = 120;
controls.maxDistance = 3800;

// ---- Lights ---------------------------------------------------------
const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x59684a, 0.9);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
sun.position.set(-900, 1400, -600); // from the north-west, like the afternoon sun
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -1600;
sun.shadow.camera.right = 1600;
sun.shadow.camera.top = 1600;
sun.shadow.camera.bottom = -1600;
sun.shadow.camera.near = 100;
sun.shadow.camera.far = 4200;
sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(sun.target);

// ---- World ----------------------------------------------------------
const sky = createSky(scene);
const skyMaterial = sky.material;
createGround(scene);
createHills(scene);
const lake = createLake(scene);

const city = createCity(scene, true);
const landmarks = createLandmarks(scene, true);

// Make the lake clickable too, with its landmark info.
const lakeInfo = LANDMARKS.find((l) => l.id === 'rawal-lake');
if (lakeInfo) {
  lake.userData = {
    kind: 'landmark', id: lakeInfo.id, name: lakeInfo.name,
    desc: lakeInfo.desc, chips: lakeInfo.chips, sector: lakeInfo.sector,
  };
}

const allClickables = [...city.clickables, ...landmarks.clickables, lake];

// Reference to the instanced building material (for the night glow toggle).
const buildingMesh = scene.getObjectByName('buildings');
const buildingMaterial = buildingMesh ? buildingMesh.material : null;

// ---- Labels ---------------------------------------------------------
const labelObjects = [];
for (const { el, object3D } of [...city.labels, ...landmarks.labels]) {
  const label = new CSS2DObject(el);
  object3D.add(label);
  labelObjects.push(label);
}

// ---- Info panel -----------------------------------------------------
const infoPanel = document.getElementById('infopanel');
const infoTag = document.getElementById('info-tag');
const infoName = document.getElementById('info-name');
const infoDesc = document.getElementById('info-desc');
const infoMeta = document.getElementById('info-meta');
document.getElementById('infoclose').addEventListener('click', () => {
  infoPanel.classList.add('hidden');
  setSelected(null);
});

function showInfo(data) {
  infoTag.textContent = data.kind === 'landmark' ? 'Landmark' : (data.band === 'CBD' ? 'Business District' : 'Sector');
  infoName.textContent = data.name || data.label;
  infoDesc.textContent = data.desc;
  infoMeta.innerHTML = '';
  const chips = data.chips || [];
  if (data.sector) chips.unshift(data.sector);
  for (const c of chips) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = c;
    infoMeta.appendChild(chip);
  }
  infoPanel.classList.remove('hidden');
}

// ---- Raycasting (hover highlight + click) ---------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovered = null;
let selected = null;

const highlightMat = new THREE.MeshStandardMaterial({
  color: 0x4da3ff, transparent: true, opacity: 0.35, depthWrite: false,
});
const hoverOutline = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), highlightMat);
hoverOutline.visible = false;
scene.add(hoverOutline);

function pick(clientX, clientY) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(allClickables, false);
  return hits.length ? hits[0].object : null;
}

function setSelected(obj) {
  selected = obj;
}

renderer.domElement.addEventListener('pointermove', (e) => {
  const obj = pick(e.clientX, e.clientY);
  if (obj !== hovered) {
    hovered = obj;
    if (hovered) {
      renderer.domElement.style.cursor = 'pointer';
      const box = new THREE.Box3().setFromObject(hovered);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      hoverOutline.scale.set(
        Math.max(size.x, 6) + 4, Math.max(size.y, 6) + 4, Math.max(size.z, 6) + 4
      );
      hoverOutline.position.copy(center);
      hoverOutline.visible = true;
    } else {
      renderer.domElement.style.cursor = '';
      hoverOutline.visible = false;
    }
  }
});

let downPos = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = [e.clientX, e.clientY];
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const moved = Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]);
  downPos = null;
  if (moved > 6) return; // it was a drag, not a click
  const obj = pick(e.clientX, e.clientY);
  if (obj) {
    const d = obj.userData;
    showInfo(d);
    setSelected(obj);
    // Fly the camera towards the clicked object
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    flyTo(
      new THREE.Vector3(center.x + 260, Math.max(220, center.y + 200), center.z + 340),
      center
    );
  }
});

// ---- Camera fly-to ---------------------------------------------------
let flight = null;
function flyTo(pos, target) {
  flight = {
    t: 0,
    fromPos: camera.position.clone(),
    toPos: pos.clone(),
    fromTarget: controls.target.clone(),
    toTarget: target.clone(),
  };
}
function updateFlight(dt) {
  if (!flight) return;
  flight.t = Math.min(1, flight.t + dt / 1.2);
  const e = 1 - Math.pow(1 - flight.t, 3); // ease-out cubic
  camera.position.lerpVectors(flight.fromPos, flight.toPos, e);
  controls.target.lerpVectors(flight.fromTarget, flight.toTarget, e);
  if (flight.t >= 1) flight = null;
}

// ---- View bar buttons -------------------------------------------------
const viewButtons = document.querySelectorAll('#viewbar button[data-view]');
viewButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    viewButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const v = VIEWS[btn.dataset.view];
    flyTo(new THREE.Vector3(...v.pos), new THREE.Vector3(...v.target));
  });
});

// ---- Day / night ------------------------------------------------------
let night = false;
const btnDayNight = document.getElementById('btn-daynight');
btnDayNight.addEventListener('click', () => {
  night = !night;
  btnDayNight.textContent = night ? '☀️ Day' : '🌙 Night';
  btnDayNight.classList.toggle('toggled', night);

  if (night) {
    scene.fog.color.setHex(COLORS.fogNight);
    scene.fog.near = 900;
    scene.fog.far = 3600;
    hemi.intensity = 0.25;
    hemi.color.setHex(0x33415e);
    sun.intensity = 0.35;
    sun.color.setHex(0x8fa8ff);
    sun.position.set(800, 900, 500);
    renderer.toneMappingExposure = 0.85;
    skyMaterial.uniforms.top.value.setHex(0x060b1c);
    skyMaterial.uniforms.bottom.value.setHex(0x16233f);
    // Warm window glow on buildings
    buildingMaterial.emissive.setHex(0x2a2410);
    buildingMaterial.emissiveIntensity = 1.0;
  } else {
    scene.fog.color.setHex(COLORS.fog);
    scene.fog.near = 1400;
    scene.fog.far = 4200;
    hemi.intensity = 0.9;
    hemi.color.setHex(0xbfd9ff);
    sun.intensity = 2.2;
    sun.color.setHex(0xfff2dd);
    sun.position.set(-900, 1400, -600);
    renderer.toneMappingExposure = 1.05;
    skyMaterial.uniforms.top.value.setHex(0x4a90d9);
    skyMaterial.uniforms.bottom.value.setHex(0xcfe6f5);
    buildingMaterial.emissive.setHex(0x000000);
    buildingMaterial.emissiveIntensity = 0;
  }
});

// ---- Label toggle ------------------------------------------------------
let labelsOn = true;
const btnLabels = document.getElementById('btn-labels');
btnLabels.classList.add('toggled');
btnLabels.addEventListener('click', () => {
  labelsOn = !labelsOn;
  btnLabels.classList.toggle('toggled', labelsOn);
  document.body.classList.toggle('labels-off', !labelsOn);
});

// ---- Auto-rotate -------------------------------------------------------
const btnRotate = document.getElementById('btn-rotate');
btnRotate.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  controls.autoRotateSpeed = 0.5;
  btnRotate.classList.toggle('toggled', controls.autoRotate);
});

// ---- Legend -------------------------------------------------------------
const legendList = document.getElementById('legend-list');
const legendColorById = {
  'faisal-mosque': '#f5f2e8', parliament: '#e8e2d2', secretariat: '#e0d8c4',
  'aiwan-e-sadr': '#efe8d8', centaurus: '#9fb6c9', 'f-9-park': '#5c9a4e',
  zoo: '#6aa85a', 'lok-virsa': '#c9a86a', iiui: '#d8cfc0', nust: '#cfd6da',
  qau: '#d6cec2', 'rawal-lake': '#2f6f8f',
};
for (const lm of LANDMARKS) {
  const li = document.createElement('li');
  li.innerHTML = `<span class="dot" style="background:${legendColorById[lm.id] || '#ccc'}"></span>${lm.name}`;
  li.addEventListener('click', () => {
    const obj = landmarks.byId[lm.id] || (lm.id === 'rawal-lake' ? lake : null);
    if (!obj) return;
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    flyTo(
      new THREE.Vector3(center.x + 240, Math.max(200, center.y + 180), center.z + 320),
      center
    );
    showInfo({ kind: 'landmark', name: lm.name, desc: lm.desc, chips: lm.chips, sector: lm.sector });
  });
  legendList.appendChild(li);
}

// ---- Resize --------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- Animation loop -------------------------------------------------------
let lastTime = performance.now();
function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.1); // clamp to avoid jumps
  lastTime = now;
  updateFlight(dt);
  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}
animate();

// Hide loading overlay
const loading = document.getElementById('loading');
requestAnimationFrame(() => requestAnimationFrame(() => loading.classList.add('done')));