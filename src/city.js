// =====================================================================
//  city.js — Generates the sector grid, buildings, markaz, parks and
//  the road network.  Buildings use InstancedMesh for performance.
// =====================================================================
import * as THREE from 'three';
import {
  SECTOR, ROAD, PITCH, COL0_X, ROW0_Z, colX, rowZ,
  BANDS, BAND_SECTORS, BLUE_AREA, COLORS, ROADS, sectorWorld,
} from './config.js';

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
  const rng = makeRng(20261209);

  function pushBuilding(x, z, w, d, h, color, rotY = 0) {
    buildingXf.push({ x, z, w, d, h, color, rotY });
  }

  // ---- Sector ground pads + buildings -------------------------------
  const padGeo = new THREE.BoxGeometry(SECTOR, 2, SECTOR);
  // Sectors occupied by a dedicated landmark (park / zoo): skip generic
  // buildings so the landmark model isn't buried under boxes.
  const RESERVED = new Set(['F-9', 'F-10']);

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
        // ---- Buildings within the sector ----
        const half = SECTOR / 2 - 14;
        const cell = 30;                 // grid cell for placing buildings
        const markazR = 26;              // markaz clearance radius at centre
        for (let gx = -half; gx <= half; gx += cell) {
          for (let gz = -half; gz <= half; gz += cell) {
            const bx = cx + gx, bz = cz + gz;
            // skip markaz centre
            if (Math.hypot(gx, gz) < markazR + 16) continue;
            if (rng() > style.density) continue;
            // jitter within cell
            const jx = bx + (rng() - 0.5) * 10;
            const jz = bz + (rng() - 0.5) * 10;
            const wdt = 14 + rng() * 14;
            const dep = 14 + rng() * 14;
            const hgt = style.minH + rng() * (style.maxH - style.minH);
            const color = style.palette[Math.floor(rng() * style.palette.length)];
            pushBuilding(jx, jz, wdt, dep, hgt, color, 0);
          }
        }

        // ---- Markaz (central market) — a small cluster ----
        if (style.markaz) {
          const n = 4 + Math.floor(rng() * 3);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + rng();
            const r = 8 + rng() * 12;
            const mx = cx + Math.cos(a) * r;
            const mz = cz + Math.sin(a) * r;
            const hgt = 12 + rng() * 16;
            pushBuilding(mx, mz, 16 + rng() * 8, 16 + rng() * 8, hgt, 0xb8a888, 0);
          }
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

  // ---- Blue Area towers --------------------------------------------
  const baRowZ = rowZ(BLUE_AREA.row);
  const baCenterX = (colX(BLUE_AREA.colStart) + colX(BLUE_AREA.colEnd)) / 2;
  // Blue Area towers — kept out of the Red Zone corridor (x < 320) so the
  // Parliament / Secretariat / Aiwan-e-Sadr buildings stay visible.
  const towerRng = makeRng(777);
  for (let i = 0; i < 22; i++) {
    const tx = 360 + towerRng() * 520;
    const tz = baRowZ + (towerRng() - 0.5) * 90;
    const hgt = 55 + towerRng() * 95;
    const wdt = 22 + towerRng() * 18;
    const dep = 22 + towerRng() * 18;
    pushBuilding(tx, tz, wdt, dep, hgt, COLORS.glass, 0);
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

  // ---- Roads --------------------------------------------------------
  createRoads(group, clickables);

  return { group, clickables, labels, buildingCount: buildingXf.length };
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
