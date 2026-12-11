// =====================================================================
//  landmarks.js — Detailed 3D models of Islamabad's key landmarks.
// =====================================================================
import * as THREE from 'three';
import { LANDMARKS } from './config.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.8,
    metalness: opts.metalness ?? 0.05,
    ...opts,
  });
}

// Deterministic RNG (same LCG as city.js) for repeatable landmark detail.
function makeRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createLandmarks(scene, labelContainer) {
  const group = new THREE.Group();
  group.name = 'landmarks';
  scene.add(group);

  const clickables = [];
  const labels = [];
  const byId = {};

  for (const lm of LANDMARKS) {
    if (lm.type === 'water') continue; // lake handled in terrain.js
    let obj = null;
    switch (lm.type) {
      case 'mosque':      obj = buildFaisalMosque(lm); break;
      case 'govt':        obj = buildGovt(lm); break;
      case 'commercial':  obj = buildCommercial(lm); break;
      case 'park':        obj = buildPark(lm); break;
      case 'museum':      obj = buildMuseum(lm); break;
      case 'institution': obj = buildInstitution(lm); break;
      default:            obj = buildMarker(lm); break;
    }
    if (!obj) continue;
    // Parks/zoo sit on top of the raised sector pad (pad top = y 2).
    obj.position.set(lm.x, lm.type === 'park' ? 2 : 0, lm.z);
    obj.traverse((o) => {
      if (o.isMesh) {
        o.userData = {
          kind: 'landmark', id: lm.id, name: lm.name,
          desc: lm.desc, chips: lm.chips, sector: lm.sector,
        };
        o.castShadow = true;
        o.receiveShadow = true;
        clickables.push(o);
      }
    });
    group.add(obj);
    byId[lm.id] = obj;

    if (labelContainer) {
      const el = document.createElement('div');
      el.className = 'landmark-label';
      // Zero-size anchor element: the dot lands exactly on the projected
      // point and the text hangs to the right of it.
      el.innerHTML = `<span class="lm-inner"><span class="lm-dot"></span>${lm.name}</span>`;
      const anchor = new THREE.Object3D();
      anchor.position.set(lm.x, labelHeight(lm), lm.z);
      scene.add(anchor);
      labels.push({ el, object3D: anchor });
    }
  }

  return { group, clickables, labels, byId };
}

function labelHeight(lm) {
  switch (lm.type) {
    case 'mosque': return 120;
    case 'commercial': return 160;
    case 'institution': return 55;
    case 'govt': return 60;
    case 'park': return 30;
    default: return 45;
  }
}

// ---- Faisal Mosque -------------------------------------------------
// Tent-like roof, four 88 m minarets, triangular entrance portal.
function buildFaisalMosque(lm) {
  const g = new THREE.Group();
  const white = mat(0xf5f2e8, { roughness: 0.6 });
  const white2 = mat(0xeae6da, { roughness: 0.7 });

  // Courtyard platform
  const base = new THREE.Mesh(new THREE.BoxGeometry(150, 4, 150), mat(0xdcd8cc));
  base.position.y = 2;
  g.add(base);

  // Prayer hall block under the tent
  const hall = new THREE.Mesh(new THREE.BoxGeometry(92, 22, 92), white);
  hall.position.y = 15;
  g.add(hall);

  // Tent roof: 4-sided cone rotated to align with the square hall
  const tent = new THREE.Mesh(new THREE.ConeGeometry(66, 46, 4, 1), white2);
  tent.rotation.y = Math.PI / 4;
  tent.position.y = 49;
  g.add(tent);

  // Apex finial
  const finial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 14, 8),
    mat(0xc9a24a, { metalness: 0.6, roughness: 0.3 })
  );
  finial.position.y = 78;
  g.add(finial);

  // Four minarets at the courtyard corners (88 m tall)
  const minGeo = new THREE.CylinderGeometry(2.6, 3.2, 88, 12);
  const balcGeo = new THREE.CylinderGeometry(4.2, 4.2, 2.4, 12);
  const capGeo = new THREE.SphereGeometry(3.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const off = 62;
  for (const [mx, mz] of [[-off, -off], [off, -off], [-off, off], [off, off]]) {
    const min = new THREE.Mesh(minGeo, white);
    min.position.set(mx, 48, mz);
    g.add(min);
    for (const by of [64, 80]) {
      const b = new THREE.Mesh(balcGeo, white2);
      b.position.set(mx, by, mz);
      g.add(b);
    }
    const cap = new THREE.Mesh(capGeo, mat(0x9fb6c9, { metalness: 0.4 }));
    cap.position.set(mx, 92, mz);
    g.add(cap);
  }

  // Triangular entrance portal (piyta-i-kaba) on the south face
  const portal = new THREE.Mesh(new THREE.BoxGeometry(30, 52, 6), white);
  portal.position.set(0, 30, 74);
  g.add(portal);
  const tri = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 6, 3, 1), white2);
  tri.rotation.x = Math.PI / 2;
  tri.rotation.y = Math.PI;
  tri.position.set(0, 56, 74);
  g.add(tri);

  return g;
}

// ---- Parliament House ----------------------------------------------
// Octagonal brutalist building with a low central dome ring.
function buildParliament(lm) {
  const g = new THREE.Group();
  const stone = mat(0xe8e2d2, { roughness: 0.75 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(34, 38, 22, 8), stone);
  body.position.y = 11;
  g.add(body);

  // Colonnade ring
  const colGeo = new THREE.CylinderGeometry(1.4, 1.4, 14, 8);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const c = new THREE.Mesh(colGeo, mat(0xf0ead8));
    c.position.set(Math.cos(a) * 36, 7, Math.sin(a) * 36);
    g.add(c);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(36, 1.6, 8, 32), stone);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 15;
  g.add(ring);

  // Low dome over the chamber
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(0xcfd6da, { roughness: 0.5 })
  );
  dome.position.y = 22;
  g.add(dome);

  // Flagpole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 30, 6), mat(0xdddddd));
  pole.position.set(0, 38, 0);
  g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), mat(0x01411f, { side: THREE.DoubleSide }));
  flag.position.set(5, 49, 0);
  g.add(flag);

  return g;
}

// ---- Long low government blocks (Secretariat, Aiwan-e-Sadr) --------
function buildGovtBlock(lm) {
  const g = new THREE.Group();
  const stone = mat(lm.color, { roughness: 0.8 });

  // Main long block
  const main = new THREE.Mesh(new THREE.BoxGeometry(120, 18, 34), stone);
  main.position.y = 9;
  g.add(main);
  // Wing blocks
  for (const sx of [-52, 52]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(26, 22, 26), stone);
    wing.position.set(sx, 11, 0);
    g.add(wing);
  }
  // Central portico
  const port = new THREE.Mesh(new THREE.BoxGeometry(30, 24, 10), mat(0xf0ead8));
  port.position.set(0, 12, 18);
  g.add(port);
  // Green lawns in front
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(150, 1, 40), mat(0x5c9a4e));
  lawn.position.set(0, 0.5, 42);
  g.add(lawn);

  return g;
}

// ---- Government dispatcher (Secretariat vs Aiwan-e-Sadr) -----------
function buildGovt(lm) {
  if (lm.id === 'parliament') return buildParliament(lm);
  if (lm.id === 'supreme-court') return buildSupremeCourt(lm);
  if (lm.id === 'diplomatic-enclave') return buildDiplomaticEnclave(lm);
  return buildGovtBlock(lm);
}

// ---- Supreme Court: modernist courtyard complex ---------------------
function buildSupremeCourt(lm) {
  const g = new THREE.Group();
  const stone = mat(lm.color, { roughness: 0.75 });

  // Courtyard ring of blocks around an open square
  const blockGeo = new THREE.BoxGeometry(46, 16, 14);
  for (const [bx, bz, ry] of [[0, -26, 0], [0, 26, 0], [-30, 0, Math.PI / 2], [30, 0, Math.PI / 2]]) {
    const b = new THREE.Mesh(blockGeo, stone);
    b.position.set(bx, 8, bz);
    b.rotation.y = ry;
    g.add(b);
  }
  // Central lawn + flag
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(44, 0.8, 38), mat(0x5c9a4e));
  lawn.position.y = 0.4;
  g.add(lawn);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 22, 6), mat(0xdddddd));
  pole.position.y = 11;
  g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), mat(0x01411f, { side: THREE.DoubleSide }));
  flag.position.set(4, 19, 0);
  g.add(flag);
  return g;
}

// ---- Diplomatic Enclave (G-5/4): embassy blocks behind a wall -------
function buildDiplomaticEnclave(lm) {
  const g = new THREE.Group();
  const wallMat = mat(0xcfc4ae, { roughness: 0.9 });

  // Perimeter wall (thin ring of boxes)
  const W = 150, D = 96, t = 2;
  const wallGeoX = new THREE.BoxGeometry(W, 6, t);
  const wallGeoZ = new THREE.BoxGeometry(t, 6, D);
  for (const [wx, wz, geo] of [
    [0, -D / 2, wallGeoX], [0, D / 2, wallGeoX],
    [-W / 2, 0, wallGeoZ], [W / 2, 0, wallGeoZ],
  ]) {
    const wl = new THREE.Mesh(geo, wallMat);
    wl.position.set(wx, 3, wz);
    g.add(wl);
  }

  // Embassy blocks inside, each with a small flag pole
  const rng = makeRng(31337);
  const palette = [0xd9cdb8, 0xcfc4ae, 0xe0d8c4, 0xc8bfa8];
  for (let i = 0; i < 8; i++) {
    const ex = -55 + (i % 4) * 37 + (rng() - 0.5) * 6;
    const ez = -22 + Math.floor(i / 4) * 44 + (rng() - 0.5) * 6;
    const bw = 18 + rng() * 8, bd = 14 + rng() * 6, bh = 8 + rng() * 6;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat(palette[i % palette.length]));
    b.position.set(ex, bh / 2, ez);
    g.add(b);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 12, 5), mat(0xdddddd));
    pole.position.set(ex + bw / 2 + 3, 6, ez);
    g.add(pole);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 2.5),
      mat([0x01411f, 0x003893, 0xde2910, 0x000000][i % 4], { side: THREE.DoubleSide })
    );
    flag.position.set(ex + bw / 2 + 5, 10.5, ez);
    g.add(flag);
  }
  return g;
}

// ---- Commercial tower (Centaurus-style) ----------------------------
function buildCommercial(lm) {
  const g = new THREE.Group();
  const glass = mat(0x8fb4d9, { roughness: 0.25, metalness: 0.55 });
  const frame = mat(0xdfe6ec, { roughness: 0.6 });

  // Podium (mall)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(90, 16, 70), frame);
  podium.position.y = 8;
  g.add(podium);

  // Main tower with setbacks
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(38, 90, 38), glass);
  t1.position.y = 16 + 45;
  g.add(t1);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(30, 40, 30), glass);
  t2.position.y = 16 + 90 + 20;
  g.add(t2);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), frame);
  crown.position.y = 16 + 130 + 5;
  g.add(crown);

  // Second shorter tower (hotel)
  const hotel = new THREE.Mesh(new THREE.BoxGeometry(26, 60, 26), mat(0xa9c4dd, { roughness: 0.3, metalness: 0.4 }));
  hotel.position.set(34, 16 + 30, 10);
  g.add(hotel);

  return g;
}

// ---- Urban park (F-9 Park, Zoo) ------------------------------------
function buildPark(lm) {
  if (lm.id === 'shakarparian') return buildMonument(lm);
  const g = new THREE.Group();
  const grass = mat(lm.color, { roughness: 1 });

  // Ground disk
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 1, 40), grass);
  disk.position.y = 0.5;
  g.add(disk);

  // Small lake
  const lake = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 0.6, 24), mat(0x2f6f8f, { roughness: 0.2 }));
  lake.position.set(20, 1.1, -14);
  g.add(lake);

  // Scattered trees (low-poly cones + trunks)
  const trunkGeo = new THREE.CylinderGeometry(0.8, 1.1, 5, 6);
  const crownGeo = new THREE.ConeGeometry(4.5, 11, 7);
  const trunkMat = mat(0x6b4f32);
  const crownMat = mat(0x3f7a3a);
  const rng = Math.random; // parks look organic; slight variation is fine
  for (let i = 0; i < 40; i++) {
    const a = rng() * Math.PI * 2;
    const r = 12 + rng() * 52;
    const tx = Math.cos(a) * r, tz = Math.sin(a) * r;
    if (Math.hypot(tx - 20, tz + 14) < 22) continue; // keep lake clear
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(tx, 2.5, tz);
    g.add(trunk);
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.set(tx, 10, tz);
    g.add(crown);
  }
  return g;
}

// ---- Shakarparian & Pakistan Monument -------------------------------
// A ring of tilted stone petals on a low hill — the national memorial.
function buildMonument(lm) {
  const g = new THREE.Group();

  // Low hill
  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(60, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(0x74a862, { roughness: 1 })
  );
  hill.scale.set(1.3, 0.28, 1.3);
  g.add(hill);

  // Petal ring: 7 curved-ish slabs leaning inward (3 big + 4 small)
  const stone = mat(0xb9b2a4, { roughness: 0.7 });
  const petalGeoBig = new THREE.BoxGeometry(10, 34, 3.5);
  const petalGeoSmall = new THREE.BoxGeometry(8, 24, 3);
  for (let i = 0; i < 7; i++) {
    const big = i < 3;
    const a = (i / 7) * Math.PI * 2;
    const r = big ? 16 : 26;
    const petal = new THREE.Mesh(big ? petalGeoBig : petalGeoSmall, stone);
    petal.position.set(Math.cos(a) * r, (big ? 17 : 12) + 8, Math.sin(a) * r);
    // Lean each petal toward the centre
    petal.rotation.y = -a;
    petal.rotation.z = 0.28;
    petal.rotation.x = big ? 0 : 0;
    g.add(petal);
  }

  // Memorial plaza + a few trees on the slope
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 1, 28), mat(0xcabfa8));
  plaza.position.y = 16.5;
  g.add(plaza);
  const rng = makeRng(555);
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2;
    const r = 40 + rng() * 26;
    const tx = Math.cos(a) * r, tz = Math.sin(a) * r;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(3.6, 9, 6), mat(0x3f7a3a));
    crown.position.set(tx, 6 + rng() * 4, tz);
    g.add(crown);
  }
  return g;
}

// ---- Museum (Lok Virsa) ---------------------------------------------
function buildMuseum(lm) {
  const g = new THREE.Group();
  const earth = mat(0xc9a86a, { roughness: 0.9 });

  // Main hall — long low block with a pitched roof
  const hall = new THREE.Mesh(new THREE.BoxGeometry(70, 14, 30), earth);
  hall.position.y = 7;
  g.add(hall);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 18, 10, 4, 1), mat(0x8a6f42));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(2.4, 1, 1);
  roof.position.y = 19;
  g.add(roof);

  // Crafts-village huts around it
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const hut = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.6, 6, 8), mat(0xb08d5a));
    hut.position.set(Math.cos(a) * 55, 3, Math.sin(a) * 42);
    g.add(hut);
    const hroof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 4, 8), mat(0x7a5c34));
    hroof.position.set(Math.cos(a) * 55, 8, Math.sin(a) * 42);
    g.add(hroof);
  }
  return g;
}

// ---- University campus (IIUI, NUST, QAU) ----------------------------
function buildInstitution(lm) {
  const g = new THREE.Group();
  const wall = mat(lm.color, { roughness: 0.85 });
  const glass = mat(0x8fb4d9, { roughness: 0.3, metalness: 0.4 });

  // Central quadrilateral of campus blocks
  const blocks = [
    [0, 0, 60, 16, 22],     // main block
    [-42, 20, 26, 14, 40],  // west tower
    [42, 20, 26, 14, 40],   // east tower
    [0, -34, 70, 12, 18],   // south lecture hall
  ];
  for (const [bx, bz, bw, bh, bd] of blocks) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), wall);
    b.position.set(bx, bh / 2, bz);
    g.add(b);
  }
  // Glass strip on main block
  const strip = new THREE.Mesh(new THREE.BoxGeometry(60.6, 4, 22.6), glass);
  strip.position.set(0, 10, 0);
  g.add(strip);

  // Mosque dome for IIUI (small green dome on the west tower)
  if (lm.id === 'iiui') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(0x2e8b57, { roughness: 0.4 })
    );
    dome.position.set(-42, 40, 20);
    g.add(dome);
  }

  // Campus greenery
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(110, 0.8, 90), mat(0x5c9a4e));
  lawn.position.set(0, 0.4, 0);
  g.add(lawn);

  return g;
}

// ---- Fallback marker -------------------------------------------------
function buildMarker(lm) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(6, 8, 24, 12),
    mat(lm.color || 0xcccccc, { roughness: 0.5 })
  );
  m.position.y = 12;
  g.add(m);
  return g;
}
