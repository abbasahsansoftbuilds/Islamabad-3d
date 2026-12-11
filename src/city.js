// =====================================================================
//  city.js — Generates the sector grid, buildings, markaz, parks and
//  the road network.  Buildings use InstancedMesh for performance.
// =====================================================================
import * as THREE from 'three';
import {
  SECTOR, ROAD, PITCH, COL0_X, ROW0_Z, colX, rowZ,
  BANDS, BAND_SECTORS, BLUE_AREA, RED_ZONE, LANDMARKS, COLORS, ROADS, sectorWorld,
} from './config.js';

// Quick id → landmark lookup (ids like 'iiui', 'nust' are used for
// clearance radii inside sectors).
const LANDMARK_BY_ID = {};
for (const lm of LANDMARKS) LANDMARK_BY_ID[lm.id] = lm;

// Deterministic RNG so the city looks the same every load.
function makeRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Per-band building generation parameters.
const BAND_STYLE = {
  E: { minH: 8,  maxH: 22, density: 0.55, palette: [0xe8e0d0, 0xd8ccb8, 0xcfc4ae], markaz: true, park: 0.35 },
  F: { minH: 10, maxH: 30, density: 0.62, palette: [0xe0d8c8, 0xd0c8b8, 0xc8d0d8], markaz: true, park: 0.30 },
  G: { minH: 10, maxH: 34, density: 0.66, palette: [0xd8d0c0, 0xc8c0b0, 0xbcc8d0], markaz: true, park: 0.22 },
  H: { minH: 12, maxH: 40, density: 0.50, palette: [0xdcd4c8, 0xccd4dc, 0xd0c8bc], markaz: false, park: 0.30 },
  I: { minH: 8,  maxH: 26, density: 0.60, palette: [0xc8c0b0, 0xb8b0a0, 0xc0c8cc], markaz: true, park: 0.15 },
};

export function createCity(scene, labelContainer) {
  const group = new THREE.Group();
  group.name = 'city';
  scene.add(group);

  const clickables = [];   // meshes the raycaster should test
  const labels = [];       // { el, object3D } for CSS2D labels

  // ---- Collect building transforms, then bake into InstancedMesh ----
  const buildingXf = [];   // { x, z, w, d, h, color, rotY }
  const roofXf = [];       // small roof caps / parapet boxes
  const treeXf = [];       // { x, z, r, h } street trees
  const rng = makeRng(20261209);

  function pushBuilding(x, z, w, d, h, color, rotY = 0) {
    buildingXf.push({ x, z, w, d, h, color, rotY });
  }
  function pushRoof(x, z, w, d, baseY, h, color) {
    roofXf.push({ x, z, w, d, baseY, h, color });
  }
  function pushTree(x, z, r) {
    treeXf.push({ x, z, r, h: r * (2.2 + rng() * 1.4) });
  }

  // ---- Sector ground pads + buildings -------------------------------
  const padGeo = new THREE.BoxGeometry(SECTOR, 2, SECTOR);
  // Sectors occupied by a dedicated landmark (park / zoo): skip generic
  // buildings so the landmark model isn't buried under boxes.
  const RESERVED = new Set(['F-9', 'F-10']);
  // Extra clearance for landmark campuses inside a sector (universities etc).
  const CLEARANCE = { IIUI: 62, NUST: 58, QAU: 55, AIOU: 45 };

  for (const band of BANDS) {
    const style = BAND_STYLE[band.letter] || BAND_STYLE.G;
    const labelsList = BAND_SECTORS[band.letter];

    labelsList.forEach((label, col) => {
      const w = sectorWorld(label);
      if (!w) return;
      const cx = w.x, cz = w.z;
      const reserved = RESERVED.has(label);

      // Sector pad (slightly raised, tinted by band type)
      const padMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS[band.type] || COLORS.residential).multiplyScalar(0.9),
        roughness: 1,
      });
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(cx, 1, cz);
      pad.receiveShadow = true;
      pad.name = `pad-${label}`;
      pad.userData = { kind: 'sector', label, band: band.letter, type: band.type, desc: band.desc };
      group.add(pad);
      clickables.push(pad);

      if (!reserved) {
        // Landmark campus inside this sector? (IIUI, NUST, QAU, AIOU…)
        let clearR = 0;
        for (const key of Object.keys(CLEARANCE)) {
          const lm = LANDMARK_BY_ID[key.toLowerCase()];
          if (lm && Math.abs(lm.x - cx) < SECTOR && Math.abs(lm.z - cz) < SECTOR) {
            clearR = Math.max(clearR, CLEARANCE[key]);
          }
        }

        // ---- Buildings within the sector ----
        const half = SECTOR / 2 - 14;
        const cell = 30;                 // grid cell for placing buildings
        const markazR = style.markaz ? 30 : 0;  // markaz clearance radius at centre
        for (let gx = -half; gx <= half; gx += cell) {
          for (let gz = -half; gz <= half; gz += cell) {
            if (clearR && Math.hypot(gx, gz) < clearR) continue;
            // skip markaz centre
            if (markazR && Math.hypot(gx, gz) < markazR + 16) continue;
            if (rng() > style.density) continue;
            // jitter within cell
            const jx = cx + gx + (rng() - 0.5) * 10;
            const jz = cz + gz + (rng() - 0.5) * 10;
            // Varied footprints: mostly rectangular blocks, some L-shapes
            // and a few low wide slabs (apartment blocks).
            const r = rng();
            let wdt, dep, hgt;
            if (r < 0.15) {                       // wide low slab
              wdt = 30 + rng() * 14; dep = 12 + rng() * 6;
              hgt = style.minH + rng() * (style.maxH - style.minH) * 0.55;
            } else if (r < 0.3) {                 // narrow tower-ish block
              wdt = 10 + rng() * 8; dep = 10 + rng() * 8;
              hgt = style.minH + rng() * (style.maxH - style.minH);
            } else {                              // standard block
              wdt = 14 + rng() * 14; dep = 14 + rng() * 14;
              hgt = style.minH + rng() * (style.maxH - style.minH);
            }
            const color = style.palette[Math.floor(rng() * style.palette.length)];
            const rotY = (rng() < 0.25 ? Math.PI / 2 : 0) + (rng() - 0.5) * 0.06;
            pushBuilding(jx, jz, wdt, dep, hgt, color, rotY);
            // Some buildings get a darker roof cap (parapet / roof box)
            if (rng() < 0.4) {
              const capH = 1.5 + rng() * 2;
              pushRoof(jx, jz, wdt * 0.7, dep * 0.7, hgt, capH, 0x8a8378);
            }
          }
        }

        // ---- Markaz (central market) — a small cluster ----
        if (style.markaz) {
          const n = 5 + Math.floor(rng() * 4);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + rng() * 0.6;
            const r = 9 + rng() * 14;
            const mx = cx + Math.cos(a) * r;
            const mz = cz + Math.sin(a) * r;
            const hgt = 10 + rng() * 14;
            pushBuilding(mx, mz, 14 + rng() * 10, 14 + rng() * 10, hgt, 0xb8a888, 0);
          }
          // A small plaza slab at the markaz centre
          pushRoof(cx, cz, 26, 26, 0.4, 0.6, 0xcabfa8);
        }

        // ---- Street trees around the sector edge ----
        const treeN = 10 + Math.floor(rng() * 8);
        for (let i = 0; i < treeN; i++) {
          const side = Math.floor(rng() * 4);
          const t = (rng() - 0.5) * (SECTOR - 20);
          const e = SECTOR / 2 - 6;
          const tx2 = side === 0 ? cx + t : side === 1 ? cx + e : side === 2 ? cx + t : cx - e;
          const tz2 = side === 0 ? cz - e : side === 1 ? cz + t : side === 2 ? cz + e : cz + t;
          pushTree(tx2, tz2, 3.5 + rng() * 3);
        }
        // A few trees inside the sector too
        for (let i = 0; i < 6; i++) {
          pushTree(cx + (rng() - 0.5) * (SECTOR - 40), cz + (rng() - 0.5) * (SECTOR - 40), 3 + rng() * 3);
        }
      }

      // ---- Sector label ----
      if (labelContainer) {
        const el = document.createElement('div');
        el.className = 'sector-label';
        el.textContent = label;
        const obj = new THREE.Object3D();
        obj.position.set(cx, 6, cz);
        group.add(obj);
        labels.push({ el, object3D: obj });
      }
    });
  }

  // ---- Red Zone / G-5 government precinct ---------------------------
  // A strip between the F band (row 1) and the Blue Area strip (row 2),
  // centred on Constitution Avenue.  Low, formal government blocks with
  // generous gardens — no generic residential fill.
  {
    const rzRng = makeRng(4242);
    const zMid = RED_ZONE.rowZ;
    for (let x = RED_ZONE.xMin; x <= RED_ZONE.xMax; x += 56) {
      // Skip where landmark buildings already sit (they are models).
      const nearLandmark = Math.abs(x - 150) < 40 || Math.abs(x - 260) < 40 ||
        Math.abs(x - 90) < 36 || Math.abs(x - 330) < 60;
      if (nearLandmark) continue;
      // Two rows of low government blocks flanking Constitution Avenue
      for (const dz of [-46, 46]) {
        if (rzRng() < 0.25) continue;
        const wdt = 26 + rzRng() * 16;
        const dep = 16 + rzRng() * 10;
        const hgt = 12 + rzRng() * 14;
        pushBuilding(x + (rzRng() - 0.5) * 10, zMid + dz, wdt, dep, hgt,
          rzRng() < 0.5 ? 0xe8e2d2 : 0xded6c6, 0);
        if (rzRng() < 0.5) pushRoof(x, zMid + dz, wdt * 0.6, dep * 0.6, hgt, 2, 0x9a938a);
      }
      // Garden trees along the avenue
      if (rzRng() < 0.6) pushTree(x + (rzRng() - 0.5) * 20, zMid + (rzRng() - 0.5) * 24, 3 + rzRng() * 2);
    }
    // Diplomatic Enclave (G-5/4): embassy blocks east of the Secretariat
    const deRng = makeRng(9090);
    for (let i = 0; i < 14; i++) {
      const ex = 300 + deRng() * 130;
      const ez = -390 + deRng() * 90;
      pushBuilding(ex, ez, 14 + deRng() * 10, 12 + deRng() * 8, 8 + deRng() * 8,
        0xd9cdb8, deRng() < 0.5 ? 0 : Math.PI / 2);
      pushTree(ex + 12, ez + 10, 2.5 + deRng() * 2);
    }

    // Red Zone clickable pad + label
    const rzPad = new THREE.Mesh(
      new THREE.BoxGeometry(RED_ZONE.xMax - RED_ZONE.xMin, 2, 120),
      new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.8, transparent: true, opacity: 0.0 })
    );
    rzPad.position.set((RED_ZONE.xMin + RED_ZONE.xMax) / 2, 1.2, RED_ZONE.rowZ);
    rzPad.userData = { kind: 'sector', label: RED_ZONE.label, band: 'G-5', type: 'govt', desc: RED_ZONE.desc };
    rzPad.name = 'pad-redzone';
    group.add(rzPad);
    clickables.push(rzPad);
    if (labelContainer) {
      const el = document.createElement('div');
      el.className = 'sector-label';
      el.textContent = RED_ZONE.label;
      const obj = new THREE.Object3D();
      obj.position.set((RED_ZONE.xMin + RED_ZONE.xMax) / 2, 8, RED_ZONE.rowZ);
      group.add(obj);
      labels.push({ el, object3D: obj });
    }
  }

  // ---- Blue Area towers --------------------------------------------
  // Dense CBD strip in the gap row (row 2) between cols 1 and 3 —
  // i.e. world X from colX(3)=232 to colX(1)=584 along Jinnah Avenue.
  const baRowZ = rowZ(BLUE_AREA.row);
  const baCenterX = (colX(BLUE_AREA.colStart) + colX(BLUE_AREA.colEnd)) / 2;
  const towerRng = makeRng(777);
  for (let i = 0; i < 26; i++) {
    const tx = 240 + towerRng() * 340;          // cols 1–3 strip
    const tz = baRowZ + (towerRng() - 0.5) * 96;
    const hgt = 55 + towerRng() * 95;
    const wdt = 22 + towerRng() * 18;
    const dep = 22 + towerRng() * 18;
    pushBuilding(tx, tz, wdt, dep, hgt, COLORS.glass, 0);
    // Rooftop mechanical box on the taller towers
    if (hgt > 100) pushRoof(tx, tz, wdt * 0.5, dep * 0.5, hgt, 4, 0x6a7a88);
  }
  // New Blue Area extension: a few towers opposite F-9 Park (west of col 3)
  for (let i = 0; i < 6; i++) {
    const tx = 60 + towerRng() * 140;
    const tz = baRowZ + (towerRng() - 0.5) * 80;
    pushBuilding(tx, tz, 20 + towerRng() * 14, 20 + towerRng() * 14,
      40 + towerRng() * 55, COLORS.glass, 0);
  }
  // Blue Area clickable pad (invisible-ish picker over the strip)
  const baPad = new THREE.Mesh(
    new THREE.BoxGeometry(Math.abs(colX(BLUE_AREA.colStart) - colX(BLUE_AREA.colEnd)) + SECTOR, 2, SECTOR),
    new THREE.MeshStandardMaterial({ color: 0x8fb4d9, roughness: 0.6, transparent: true, opacity: 0.0 })
  );
  baPad.position.set(baCenterX, 1.2, baRowZ);
  baPad.userData = { kind: 'sector', label: 'Blue Area', band: 'CBD', type: 'commercial', desc: BLUE_AREA.desc };
  baPad.name = 'pad-bluearea';
  group.add(baPad);
  clickables.push(baPad);
  if (labelContainer) {
    const el = document.createElement('div');
    el.className = 'sector-label';
    el.textContent = 'Blue Area';
    const obj = new THREE.Object3D();
    obj.position.set(baCenterX, 8, baRowZ);
    group.add(obj);
    labels.push({ el, object3D: obj });
  }

  // ---- Bake buildings into InstancedMesh ---------------------------
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0); // base at y=0 so scaling Y grows upward
  const buildingMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
  const inst = new THREE.InstancedMesh(boxGeo, buildingMat, buildingXf.length);
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.name = 'buildings';

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  buildingXf.forEach((b, i) => {
    p.set(b.x, 2, b.z);
    s.set(b.w, b.h, b.d);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rotY);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, col.setHex(b.color));
  });
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  group.add(inst);

  // ---- Bake roof caps -----------------------------------------------
  if (roofXf.length) {
    const roofMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const rInst = new THREE.InstancedMesh(boxGeo, roofMat, roofXf.length);
    rInst.castShadow = true;
    rInst.name = 'roofs';
    roofXf.forEach((b, i) => {
      p.set(b.x, 2 + b.baseY, b.z);
      s.set(b.w, b.h, b.d);
      q.identity();
      m.compose(p, q, s);
      rInst.setMatrixAt(i, m);
      rInst.setColorAt(i, col.setHex(b.color));
    });
    rInst.instanceMatrix.needsUpdate = true;
    if (rInst.instanceColor) rInst.instanceColor.needsUpdate = true;
    group.add(rInst);
  }

  // ---- Bake street trees (cone canopy + trunk skipped for perf:      ----
  //     a single cone per tree reads well at city scale) ---------------
  if (treeXf.length) {
    const treeGeo = new THREE.ConeGeometry(1, 1, 6);
    treeGeo.translate(0, 0.5, 0);
    const treeMat = new THREE.MeshStandardMaterial({ roughness: 1 });
    const tInst = new THREE.InstancedMesh(treeGeo, treeMat, treeXf.length);
    tInst.castShadow = true;
    tInst.name = 'trees';
    const treeColors = [0x4f7a3a, 0x5c8a46, 0x46703a, 0x6a9450];
    treeXf.forEach((t, i) => {
      p.set(t.x, 2, t.z);
      s.set(t.r, t.h, t.r);
      q.identity();
      m.compose(p, q, s);
      tInst.setMatrixAt(i, m);
      tInst.setColorAt(i, col.setHex(treeColors[i % treeColors.length]));
    });
    tInst.instanceMatrix.needsUpdate = true;
    if (tInst.instanceColor) tInst.instanceColor.needsUpdate = true;
    group.add(tInst);
  }

  // ---- Roads --------------------------------------------------------
  createRoads(group, clickables);
  createLocalRoads(group);

  return { group, clickables, labels, buildingCount: buildingXf.length };
}

// ---- Local sector lanes --------------------------------------------
// Thin grey strips along every sector boundary — the real Islamabad
// grid has a local road between all sectors.  Axis-aligned plane strips.
function createLocalRoads(group) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x565b63, roughness: 1 });
  const LANE = 7;                       // lane width
  const xMin = colX(7) - PITCH / 2;     // west-most boundary lane
  const xMax = colX(0) + PITCH / 2;     // east-most boundary lane
  const zMin = rowZ(0) - PITCH / 2;     // north edge of E band
  const zMax = rowZ(5) + PITCH / 2;     // south edge of I band

  const addStrip = (x, z, w, d) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, 0.4, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // Vertical lanes on column boundaries (between col c and c+1)
  for (let c = 0; c <= 7; c++) {
    const x = colX(0) - PITCH * c - PITCH / 2;
    addStrip(x, (zMin + zMax) / 2, LANE, zMax - zMin);
  }
  // Horizontal lanes on row boundaries
  for (let r = 0; r <= 6; r++) {
    const z = rowZ(0) - PITCH / 2 + PITCH * r;
    addStrip((xMin + xMax) / 2, z, xMax - xMin, LANE);
  }
}

// ---- Road network --------------------------------------------------
function createRoads(group, clickables) {
  const roadMat = new THREE.MeshStandardMaterial({ color: COLORS.road, roughness: 0.95 });
  const lineMat = new THREE.MeshBasicMaterial({ color: COLORS.roadLine });

  for (const road of ROADS) {
    const pts = road.pts.map(([x, z]) => new THREE.Vector3(x, 0.5, z));
    // Build a ribbon along the polyline.
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.0);
    const steps = Math.max(2, Math.floor(curve.getLength() / 20));
    const halfW = road.w / 2;
    const verts = [];
    const idx = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const point = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const side = new THREE.Vector3().crossVectors(up, tangent).normalize().multiplyScalar(halfW);
      verts.push(point.x - side.x, point.y, point.z - side.z);
      verts.push(point.x + side.x, point.y, point.z + side.z);
      if (i < steps) {
        const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.receiveShadow = true;
    mesh.name = `road-${road.name}`;
    group.add(mesh);
  }

  // Centre dashed lines on the two main avenues (simple thin strips)
  for (const name of ['Jinnah Avenue', 'Constitution Avenue']) {
    const road = ROADS.find((r) => r.name === name);
    if (!road) continue;
    const [x0, z0] = road.pts[0];
    const [x1, z1] = road.pts[1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const dashGeo = new THREE.PlaneGeometry(len, 1.6);
    dashGeo.rotateX(-Math.PI / 2);
    const dash = new THREE.Mesh(dashGeo, lineMat);
    dash.position.set((x0 + x1) / 2, 0.6, (z0 + z1) / 2);
    dash.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    group.add(dash);
  }
}
