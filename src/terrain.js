// =====================================================================
//  terrain.js — Ground plain, Margalla Hills and Rawal Lake.
// =====================================================================
import * as THREE from 'three';
import { COLORS, HILLS } from './config.js';

// ---- Deterministic value noise (no external deps) ------------------
function hash(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function smooth(t) { return t * t * (3 - 2 * t); }
function valueNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = hash(xi, yi), b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  const u = smooth(xf), v = smooth(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, octaves = 4) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.0;
  }
  return sum / norm;
}

// ---- Ground plain --------------------------------------------------
export function createGround(scene) {
  const size = 6000;
  const geo = new THREE.PlaneGeometry(size, size, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: COLORS.ground, roughness: 1 });
  const ground = new THREE.Mesh(geo, mat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.5;
  ground.receiveShadow = true;
  ground.name = 'ground';
  scene.add(ground);
  return ground;
}

// ---- Margalla Hills ------------------------------------------------
// A displaced plane rising toward the north edge, masked so it fades
// into the city. Vertex colours blend scrub-green → dry rock.
export function createHills(scene) {
  const segX = 160, segZ = 90;
  const geo = new THREE.PlaneGeometry(HILLS.width, HILLS.depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color(COLORS.hill);
  const cRock = new THREE.Color(COLORS.hillRock);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) + HILLS.zCenter; // shift plane to hill band
    // Normalised position across the hill band (0 = city side, 1 = deep north)
    const tZ = THREE.MathUtils.clamp((HILLS.zCenter - z) / (HILLS.depth * 0.5) * 0.5 + 0.5, 0, 1);
    // Fade at the east/west ends
    const tX = 1 - Math.pow(Math.abs(x) / (HILLS.width * 0.5), 2);
    // Rises quickly from the foothills (pow < 1) so the range reads as
    // a real wall of hills behind the city instead of a flat smudge.
    const mask = Math.pow(Math.max(0, tZ), 0.6) * Math.max(0, tX);

    const n = fbm(x * 0.004, z * 0.004, 5);
    const ridge = Math.pow(n, 1.15);
    const h = ridge * HILLS.height * mask;
    pos.setZ(i, z);
    pos.setY(i, h);

    // Colour: low = green scrub, high = dry rock
    const t = THREE.MathUtils.clamp(h / HILLS.height, 0, 1);
    tmp.copy(cLow).lerp(cRock, Math.pow(t, 0.8));
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: false });
  const hills = new THREE.Mesh(geo, mat);
  hills.receiveShadow = true;
  hills.castShadow = false;
  hills.name = 'hills';
  scene.add(hills);
  return hills;
}

// ---- Rawal Lake ----------------------------------------------------
export function createLake(scene) {
  // Irregular lake shape from a circle with noise-perturbed radius.
  const shape = new THREE.Shape();
  const R = 190;
  const pts = 48;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const r = R * (0.75 + 0.25 * fbm(Math.cos(a) * 2 + 10, Math.sin(a) * 2 + 10, 3));
    const x = Math.cos(a) * r * 1.3;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  const geo = new THREE.ShapeGeometry(shape, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: COLORS.water, roughness: 0.25, metalness: 0.1,
    transparent: true, opacity: 0.92,
  });
  const lake = new THREE.Mesh(geo, mat);
  lake.position.set(760, 0.6, 640);
  lake.receiveShadow = true;
  lake.name = 'rawal-lake';
  lake.userData = { landmarkId: 'rawal-lake' };
  scene.add(lake);
  return lake;
}

// ---- Sky dome (gradient) ------------------------------------------
export function createSky(scene) {
  const geo = new THREE.SphereGeometry(4000, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x4a90d9) },
      bottom: { value: new THREE.Color(0xcfe6f5) },
      offset: { value: 0.0 },
      exponent: { value: 0.7 },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPosition = wp.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 top; uniform vec3 bottom; uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        float t = pow(max(h, 0.0), exponent);
        gl_FragColor = vec4(mix(bottom, top, t), 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.name = 'sky';
  scene.add(sky);
  return sky;
}
