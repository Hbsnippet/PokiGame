// Every model is built from simple shapes and merged into one coloured mesh per type,
// so there are no model files to download.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const col = new THREE.Color();

export function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  col.set(color);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export const merge = (parts) => mergeGeometries(parts);

export const box = (w, h, d, r = 0.08) => (r ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d));
export const cyl = (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s);
export const ball = (r, s = 14) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7));
export const cone = (r, h, s = 14) => new THREE.ConeGeometry(r, h, s);
export const torus = (R, r, a = 10, b = 24) => new THREE.TorusGeometry(R, r, a, b);

const GLASS = '#7fd4ff', DARK = '#3a3550', WHITE = '#ffffff';

function gable(w, h, d, color, y) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return part(g, color, 0, y, 0);
}

function windows(list, cols, rows, w, d, y0, dy, color = GLASS, size = [0.8, 0.9]) {
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const t = (c - (cols - 1) / 2) * ((w * 1.7) / cols);
      const y = y0 + r * dy;
      const cc = (r * 7 + c * 3) % 5 === 0 ? '#fff0a8' : color;
      list.push(part(box(size[0], size[1], 0.1, 0), cc, t, y, d + 0.02));
      list.push(part(box(size[0], size[1], 0.1, 0), cc, t, y, -d - 0.02));
      list.push(part(box(0.1, size[1], size[0], 0), cc, w + 0.02, y, t));
      list.push(part(box(0.1, size[1], size[0], 0), cc, -w - 0.02, y, t));
    }
}

// Returns { type: [geometry variants] } for a town palette.
export function propModels(t) {
  const m = {};
  m.flower = ['#ff5d8f', '#ffd23f', '#ffffff'].map((c) => merge([
    part(cyl(0.05, 0.05, 0.5, 5), '#3f9a45', 0, 0.25, 0),
    part(ball(0.24, 7), c, 0, 0.58, 0), part(ball(0.12, 6), '#ffb02e', 0, 0.78, 0),
  ]));
  m.can = [merge([
    part(cyl(0.42, 0.34, 0.9, 12), '#8d99ae', 0, 0.45, 0), part(cyl(0.48, 0.48, 0.14, 12), '#5f6b82', 0, 0.95, 0),
    part(box(0.25, 0.1, 0.1, 0), '#5f6b82', 0, 1.06, 0), part(cyl(0.43, 0.43, 0.08, 12), '#b9c3d4', 0, 0.6, 0),
  ])];
  m.cone = [merge([
    part(box(0.7, 0.1, 0.7, 0.03), '#ff7a1a', 0, 0.05, 0), part(cone(0.27, 0.8, 10), '#ff7a1a', 0, 0.45, 0),
    part(cyl(0.12, 0.18, 0.18, 10), WHITE, 0, 0.45, 0),
  ])];
  m.hydrant = [merge([
    part(cyl(0.24, 0.28, 0.75, 10), '#f03e3e', 0, 0.37, 0), part(ball(0.25, 10), '#f03e3e', 0, 0.76, 0),
    part(cyl(0.12, 0.12, 0.78, 8), '#ffd43b', 0, 0.5, 0, 0, 0, Math.PI / 2),
  ])];
  m.mailbox = [merge([
    part(cyl(0.07, 0.07, 0.7, 6), DARK, 0, 0.35, 0), part(box(0.5, 0.5, 0.7, 0.14), '#3b82f6', 0, 0.92, 0),
    part(box(0.06, 0.3, 0.12, 0), '#ff5d5d', 0.29, 1.08, 0.1),
  ])];
  const fence = [part(box(3, 0.13, 0.08, 0), WHITE, 0, 0.35, 0), part(box(3, 0.13, 0.08, 0), WHITE, 0, 0.68, 0)];
  for (let i = -3; i <= 3; i++) fence.push(part(box(0.2, 0.95, 0.12, 0.04), WHITE, i * 0.46, 0.47, 0));
  m.fence = [merge(fence)];
  m.bench = [merge([
    part(box(1.8, 0.12, 0.6, 0.04), '#c47a3c', 0, 0.45, 0), part(box(1.8, 0.45, 0.12, 0.04), '#c47a3c', 0, 0.8, -0.28),
    part(box(0.12, 0.45, 0.55, 0), DARK, -0.7, 0.22, 0), part(box(0.12, 0.45, 0.55, 0), DARK, 0.7, 0.22, 0),
  ])];
  m.lamp = [merge([
    part(cyl(0.08, 0.13, 3.1, 8), DARK, 0, 1.55, 0), part(ball(0.36, 10), '#fff3a6', 0, 3.2, 0), part(cone(0.42, 0.3, 10), DARK, 0, 3.55, 0),
  ])];
  m.tnt = [merge([
    part(cyl(0.5, 0.5, 1.2, 12), '#f0372f', 0, 0.6, 0), part(cyl(0.53, 0.53, 0.36, 12), WHITE, 0, 0.6, 0),
    part(cyl(0.54, 0.54, 0.1, 12), '#a81f22', 0, 0.12, 0), part(cyl(0.54, 0.54, 0.1, 12), '#a81f22', 0, 1.1, 0),
    part(cyl(0.05, 0.05, 0.35, 5), DARK, 0, 1.32, 0, 0.3), part(ball(0.12, 7), '#ffd43b', 0, 1.52, 0.06),
    ...[0, 1, 2, 3].map((i) => part(box(0.12, 0.26, 0.05, 0), DARK, Math.sin(i * 1.57) * 0.54, 0.6, Math.cos(i * 1.57) * 0.54, 0, i * 1.57)),
  ])];
  const trunk = () => part(cyl(0.2, 0.28, 1.3, 8), '#8a5a3a', 0, 0.65, 0);
  m.tree = [
    merge([trunk(), part(ball(1.15, 10), t.leaf, 0, 2.2, 0), part(ball(0.8, 9), new THREE.Color(t.leaf).offsetHSL(0, 0, 0.06), 0.35, 3.0, 0.2)]),
    merge([trunk(), part(cone(1.2, 1.7, 9), t.leaf, 0, 1.9, 0), part(cone(0.95, 1.5, 9), new THREE.Color(t.leaf).offsetHSL(0, 0, 0.05), 0, 2.8, 0), part(cone(0.6, 1.2, 9), new THREE.Color(t.leaf).offsetHSL(0, 0, 0.1), 0, 3.6, 0)]),
  ];
  m.car = ['#ff4d4d', '#ffc531', '#3fb8ff'].map((c) => carModel(c));
  m.house = t.roofs.map((roof, i) => {
    const wall = t.walls[i];
    const p = [
      part(box(4.6, 2.5, 4.2, 0.12), wall, 0, 1.25, 0), gable(5.4, 1.8, 4.8, roof, 2.45),
      part(box(0.6, 1.3, 0.6, 0), '#b5654a', 1.4, 3.7, -0.9), part(box(0.76, 0.18, 0.76, 0), WHITE, 1.4, 4.35, -0.9),
      part(box(1, 1.6, 0.12, 0.03), roof, 0, 0.8, 2.12), part(ball(0.08, 6), '#ffd43b', 0.3, 0.8, 2.22),
      part(box(1.4, 0.14, 0.8, 0.03), '#d8d2c4', 0, 0.07, 2.5),
    ];
    for (const x of [-1.5, 1.5]) {
      p.push(part(box(0.95, 0.95, 0.08, 0), WHITE, x, 1.45, 2.1), part(box(0.75, 0.75, 0.12, 0), GLASS, x, 1.45, 2.11));
      p.push(part(box(0.75, 0.75, 0.12, 0), GLASS, x, 1.45, -2.1));
    }
    for (const z of [-1, 1]) p.push(part(box(0.12, 0.8, 0.8, 0), GLASS, 2.3, 1.45, z), part(box(0.12, 0.8, 0.8, 0), GLASS, -2.3, 1.45, z));
    return merge(p);
  });
  m.shop = t.roofs.map((c, i) => {
    const p = [
      part(box(6.6, 3.5, 5, 0.12), t.walls[(i + 1) % 3], 0, 1.75, 0), part(box(6.9, 0.4, 5.3, 0.1), c, 0, 3.6, 0),
      part(box(5.4, 1.7, 0.12, 0), GLASS, 0, 1.2, 2.5), part(box(1.1, 2, 0.16, 0), DARK, 0, 1.0, 2.52),
      part(box(3.8, 1, 0.3, 0.1), c, 0, 4.2, 2.2), part(box(3.2, 0.4, 0.34, 0.1), WHITE, 0, 4.2, 2.22),
      part(box(1.4, 0.8, 1.2, 0.06), '#aab4c8', -1.7, 4.1, -1), part(cyl(0.4, 0.4, 0.5, 10), '#7d879c', 1.6, 4, -1),
    ];
    for (let k = 0; k < 8; k++) p.push(part(box(0.76, 0.1, 1.2, 0), k % 2 ? WHITE : c, (k - 3.5) * 0.76, 2.5, 2.95, 0.4));
    for (const z of [-1.3, 1.3]) p.push(part(box(0.1, 1.1, 1.3, 0), GLASS, 3.3, 1.8, z), part(box(0.1, 1.1, 1.3, 0), GLASS, -3.3, 1.8, z));
    return merge(p);
  });
  m.flats = t.roofs.map((c, i) => {
    const p = [
      part(box(5.6, 7, 5.6, 0.14), t.walls[(i + 2) % 3], 0, 3.5, 0), part(box(6, 0.45, 6, 0.1), c, 0, 7.1, 0),
      part(box(6, 0.3, 6, 0.08), c, 0, 2.3, 0), part(box(1.4, 1.8, 0.2, 0.04), DARK, 0, 0.9, 2.8),
      part(cyl(0.75, 0.75, 1.1, 12), '#c98d5b', -1.2, 7.9, -1), part(cone(0.95, 0.7, 12), c, -1.2, 8.8, -1),
    ];
    windows(p, 3, 3, 2.8, 2.8, 3.3, 1.4);
    return merge(p);
  });
  m.tower = t.roofs.map((c, i) => {
    const wall = new THREE.Color(t.walls[i]).lerp(new THREE.Color(c), 0.35);
    const p = [
      part(box(6.2, 7.6, 6.2, 0.16), wall, 0, 3.8, 0), part(box(4.8, 3.2, 4.8, 0.16), wall, 0, 9.1, 0),
      part(box(6.5, 0.4, 6.5, 0.1), c, 0, 7.6, 0), part(box(5.1, 0.4, 5.1, 0.1), c, 0, 10.7, 0),
      part(cyl(0.08, 0.14, 2.2, 6), DARK, 0, 11.9, 0), part(ball(0.28, 8), '#ff4d4d', 0, 13, 0),
    ];
    windows(p, 4, 4, 3.1, 3.1, 1.5, 1.6, GLASS, [0.85, 1]);
    windows(p, 3, 2, 2.4, 2.4, 8.5, 1.3, GLASS, [0.85, 0.85]);
    return merge(p);
  });
  m.landmark = [LANDMARKS[t.id](t)];
  return m;
}

function carModel(c) {
  const p = [
    part(box(3.5, 0.75, 1.7, 0.2), c, 0, 0.7, 0), part(box(1.9, 0.7, 1.45, 0.2), c, -0.15, 1.3, 0),
    part(box(1.6, 0.42, 1.5, 0), GLASS, -0.15, 1.32, 0), part(box(1.98, 0.42, 1.2, 0), GLASS, -0.15, 1.32, 0),
    part(box(0.1, 0.2, 1.3, 0), '#fff3a6', 1.74, 0.75, 0), part(box(0.1, 0.2, 1.3, 0), '#a61e2b', -1.74, 0.75, 0),
  ];
  for (const x of [-1.1, 1.1]) for (const z of [-0.8, 0.8]) p.push(part(cyl(0.38, 0.38, 0.26, 12), DARK, x, 0.38, z, Math.PI / 2), part(cyl(0.18, 0.18, 0.3, 8), '#dfe4ee', x, 0.38, z, Math.PI / 2));
  return merge(p);
}

// The animal-control van, facing +z.
export function vanModel() {
  const p = [
    part(box(1.8, 1.5, 3.4, 0.2), WHITE, 0, 1.15, -0.2), part(box(1.7, 0.9, 0.9, 0.18), WHITE, 0, 0.85, 1.6),
    part(box(1.84, 0.3, 3.44, 0), '#ff5d3a', 0, 0.95, -0.2), part(box(1.5, 0.6, 0.12, 0), '#4fb6e8', 0, 1.5, 1.52),
    part(cyl(0.2, 0.2, 0.3, 10), '#ff2d55', -0.4, 2.05, 0.6), part(cyl(0.2, 0.2, 0.3, 10), '#2d7dff', 0.4, 2.05, 0.6),
    part(torus(0.6, 0.07, 6, 16), '#8a5a3a', 0, 2.6, -1, Math.PI / 2), part(cyl(0.06, 0.06, 1.2, 6), '#8a5a3a', 0, 2.2, -1),
  ];
  for (const z of [-1.2, 1.2]) for (const x of [-0.85, 0.85]) p.push(part(cyl(0.38, 0.38, 0.26, 12), DARK, x, 0.38, z, 0, 0, Math.PI / 2));
  return merge(p);
}

// The golden car, facing +z.
export const goldModel = () => carModel('#ffc926').rotateY(-Math.PI / 2).scale(1, 1.1, 1);

// Things the landmarks throw.
export const shotModels = () => ({
  lob: merge([part(new THREE.SphereGeometry(1, 14, 10).scale(0.85, 1.1, 0.85), '#fff6da'), part(new THREE.SphereGeometry(0.4, 8, 6), '#ff8a1f', 0, 0.6, 0.55), part(new THREE.SphereGeometry(0.4, 8, 6), '#ff8a1f', 0.5, -0.2, 0.5)]),
  ice: merge([part(ball(1, 14), '#d9f1ff'), part(ball(0.4, 8), '#9fdcff', 0.5, 0.5, 0.5), part(ball(0.4, 8), '#9fdcff', -0.5, -0.2, 0.6)]),
  roll: part(torus(0.95, 0.45, 10, 20), '#ff6fae', 0, 0, 0, 0, Math.PI / 2),
  homing: merge([part(cyl(0.42, 0.42, 1.5, 12), WHITE, 0, 0, 0, Math.PI / 2), part(cone(0.42, 0.8, 12), '#ff5a3d', 0, 0, 1.15, Math.PI / 2), ...[0, 1, 2].map((i) => part(box(0.1, 0.9, 0.6, 0), '#ff5a3d', Math.sin(i * 2.09) * 0.5, Math.cos(i * 2.09) * 0.5, -0.6, 0, 0, -i * 2.09))]),
});

const plinth = (c) => part(box(10, 0.8, 10, 0.2), c, 0, 0.4, 0);

const LANDMARKS = {
  duck: () => merge([
    plinth('#e8f6ff'), part(cyl(4.7, 4.7, 0.3, 28), '#43b9ee', 0, 0.9, 0),
    part(new THREE.SphereGeometry(4, 22, 16).scale(1, 0.78, 1.12), '#ffd21f', 0, 3.6, -0.3),
    part(ball(2.7, 20), '#ffd21f', 0, 8.1, 1.4), part(new THREE.SphereGeometry(1, 14, 10).scale(1.35, 0.42, 1.2), '#ff8a1f', 0, 7.7, 4),
    part(cone(1.4, 2.8, 12), '#ffd21f', 0, 5.2, -4.2, -0.9), part(new THREE.SphereGeometry(1.6, 14, 10).scale(0.45, 0.9, 1.4), '#ffbd0a', 3.8, 3.9, -0.5),
    part(new THREE.SphereGeometry(1.6, 14, 10).scale(0.45, 0.9, 1.4), '#ffbd0a', -3.8, 3.9, -0.5),
    ...[-1, 1].flatMap((s) => [part(ball(0.62, 12), WHITE, s * 1.25, 8.9, 3.45), part(ball(0.36, 10), '#22203a', s * 1.3, 8.95, 3.92)]),
  ]),
  donut: () => {
    const p = [
      plinth('#fff3e0'), part(box(8, 4, 7, 0.3), '#ffffff', 0, 2.6, 0), part(box(8.6, 0.7, 7.6, 0.2), '#ff7bac', 0, 4.8, 0),
      part(box(6, 2, 0.2, 0), GLASS, 0, 2.4, 3.5), part(torus(2.9, 1.35, 14, 30), '#d9924e', 0, 9.2, 0),
      part(torus(2.9, 1.42, 14, 30).scale(1, 1, 0.75), '#ff6fae', 0, 9.2, 0.42),
    ];
    const cs = ['#ffffff', '#ffe03d', '#4bd6f0', '#8f5bff'];
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = 2.9 + Math.sin(i * 5.3) * 0.7;
      p.push(part(box(0.5, 0.18, 0.18, 0), cs[i % 4], Math.cos(a) * r, 9.2 + Math.sin(a) * r, 1.42, 0, 0, i));
    }
    return merge(p);
  },
  snowman: () => {
    const p = [
      plinth('#a9c6ea'), part(ball(3.7, 20), WHITE, 0, 3.8, 0), part(ball(2.7, 18), WHITE, 0, 8.1, 0), part(ball(1.95, 18), WHITE, 0, 11.4, 0),
      part(cone(0.4, 2.2, 10), '#ff8a1f', 0, 11.3, 2.7, Math.PI / 2), part(cyl(2.1, 2.1, 0.3, 18), '#2b2a44', 0, 12.9, 0),
      part(cyl(1.35, 1.35, 1.9, 18), '#2b2a44', 0, 13.8, 0), part(cyl(1.4, 1.4, 0.45, 18), '#e2404c', 0, 13.2, 0),
      part(torus(1.75, 0.45, 8, 20), '#e2404c', 0, 10, 0, Math.PI / 2), part(box(0.8, 2.4, 0.4, 0.1), '#e2404c', 1, 8.9, 2.3, -0.2),
      part(cyl(0.16, 0.2, 4, 6), '#7a4f33', 3.8, 8.8, 0, 0, 0, -1), part(cyl(0.16, 0.2, 4, 6), '#7a4f33', -3.8, 8.8, 0, 0, 0, 1),
    ];
    for (const s of [-1, 1]) p.push(part(ball(0.3, 8), '#22203a', s * 0.7, 11.9, 1.75));
    for (const y of [7.2, 8.2, 4.4]) p.push(part(ball(0.3, 8), '#22203a', 0, y, y > 5 ? 2.65 : 3.7));
    return merge(p);
  },
  castle: () => {
    const s = '#f1e4cf', r = '#6c4bb0';
    const p = [plinth('#cdb08a'), part(box(7, 5, 7, 0.1), s, 0, 3.2, 0), part(box(4, 5, 4, 0.1), s, 0, 8, 0), part(cone(3.2, 3.6, 4), r, 0, 12.2, 0, 0, Math.PI / 4),
      part(box(2, 3, 0.3, 0), '#6b4630', 0, 2.3, 3.5), part(cyl(1, 1, 0.3, 16), '#6b4630', 0, 3.8, 3.5, Math.PI / 2)];
    for (const x of [-3.6, 3.6]) for (const z of [-3.6, 3.6]) p.push(part(cyl(1.25, 1.35, 7.4, 12), s, x, 4.4, z), part(cone(1.75, 2.8, 12), r, x, 9.4, z), part(box(0.9, 0.5, 0.06, 0), '#ff4d6d', x + 0.45, 11.2, z), part(cyl(0.05, 0.05, 1.4, 5), DARK, x, 11, z));
    for (let i = -3; i <= 3; i += 1.5) for (const z of [-3.4, 3.4]) p.push(part(box(0.8, 0.8, 0.5, 0), s, i, 6, z));
    return merge(p);
  },
  robot: () => {
    const a = '#e9edff', b = '#ff4f9a';
    const p = [plinth('#2b2f66'), part(box(5.4, 4.6, 3.8, 0.5), a, 0, 6.4, 0), part(box(4.2, 3, 3.2, 0.6), a, 0, 10.7, 0), part(box(3.4, 1.5, 0.3, 0.1), '#1d1f45', 0, 10.8, 1.6),
      part(cyl(1.1, 1.1, 0.4, 18), b, 0, 6.8, 1.95, Math.PI / 2), part(cyl(0.7, 0.7, 0.5, 18), '#ffe03d', 0, 6.8, 1.98, Math.PI / 2),
      part(cyl(0.1, 0.1, 1.4, 6), DARK, 0, 12.8, 0), part(ball(0.45, 10), '#ffe03d', 0, 13.7, 0)];
    for (const s of [-1, 1]) p.push(part(ball(0.45, 10), '#29f0e6', s * 0.85, 10.8, 1.75), part(box(1.6, 3.4, 2.2, 0.3), b, s * 1.6, 2.4, 0), part(ball(1.15, 12), b, s * 3.4, 8, 0), part(box(1.2, 3.8, 1.4, 0.3), a, s * 3.8, 5.8, 0.3, -0.25), part(ball(0.95, 10), b, s * 3.8, 3.8, 0.9));
    return merge(p);
  },
  rocket: () => {
    const p = [plinth('#8a83ad'), part(cyl(2.4, 2, 7.5, 20), WHITE, 0, 5.6, 0), part(new THREE.SphereGeometry(2.4, 20, 14).scale(1, 1.75, 1), '#ff5a3d', 0, 9.3, 0),
      part(cyl(2.45, 2.45, 0.6, 20), '#4bd6c0', 0, 4, 0), part(cyl(1.3, 1.7, 1, 16), DARK, 0, 1.5, 0), part(torus(0.95, 0.22, 8, 20), '#ff5a3d', 0, 7, 2.35), part(ball(0.9, 14), GLASS, 0, 7, 1.85)];
    for (let i = 0; i < 4; i++) p.push(part(box(0.35, 3.6, 2.4, 0.12).translate(0, 0, 2.9), '#ff5a3d', 0, 2.8, 0, 0, (i * Math.PI) / 2 + Math.PI / 4));
    return merge(p);
  },
};

// The hero. Faces +z. Returns a group whose parts are animated by the renderer.
export function raccoon(material) {
  const G = '#8f97ab', L = '#e9edf5', K = '#34314a', S = '#ff5b4d';
  const mesh = (parts) => {
    const m = new THREE.Mesh(merge(parts), material);
    m.castShadow = true;
    return m;
  };
  const g = new THREE.Group();
  const body = mesh([
    part(new THREE.SphereGeometry(0.62, 14, 10).scale(1, 1.05, 0.9), G, 0, 0.95, 0),
    part(new THREE.SphereGeometry(0.46, 12, 9).scale(1, 1.1, 0.6), L, 0, 0.92, 0.32),
    part(torus(0.5, 0.13, 8, 16), S, 0, 1.38, 0, Math.PI / 2), part(box(0.3, 0.55, 0.12, 0.04), S, 0.28, 1.2, -0.52, 0.35),
  ]);
  const head = mesh([
    part(new THREE.SphereGeometry(0.72, 16, 12).scale(1.14, 0.9, 0.94), G, 0, 0.42, 0),
    part(new THREE.SphereGeometry(0.4, 12, 9).scale(1, 0.72, 0.9), L, 0, 0.22, 0.48), part(ball(0.13, 8), '#1d1a2e', 0, 0.34, 0.86),
    part(box(0.95, 0.12, 0.2, 0.05), L, 0, 0.78, 0.52, -0.5),
    ...[-1, 1].flatMap((s) => [
      part(new THREE.SphereGeometry(0.33, 12, 9).scale(1.15, 0.85, 0.6), K, s * 0.38, 0.47, 0.48, 0, s * 0.45, s * -0.35),
      part(ball(0.17, 10), WHITE, s * 0.32, 0.52, 0.64), part(ball(0.1, 8), '#1d1a2e', s * 0.3, 0.53, 0.76), part(ball(0.04, 6), WHITE, s * 0.33, 0.58, 0.85),
      part(new THREE.SphereGeometry(0.27, 10, 8).scale(1, 1.1, 0.5), K, s * 0.55, 1.0, -0.05), part(new THREE.SphereGeometry(0.17, 10, 8).scale(1, 1.1, 0.5), '#ffb3b3', s * 0.55, 0.98, 0.06),
    ]),
  ]);
  head.position.y = 1.5;
  const tailParts = [];
  for (let i = 0; i < 6; i++) tailParts.push(part(ball(0.3 - Math.abs(i - 2.5) * 0.035, 10), i % 2 ? K : G, 0, i * 0.24, -0.1 - i * 0.12));
  const tail = mesh(tailParts);
  tail.position.set(0, 0.75, -0.5);
  const limb = (x, y, z, h) => {
    const m = mesh([part(new THREE.CapsuleGeometry(0.16, h, 3, 8), K, 0, -h / 2, 0)]);
    m.position.set(x, y, z);
    return m;
  };
  const legs = [limb(-0.28, 0.5, 0, 0.25), limb(0.28, 0.5, 0, 0.25)];
  const arms = [limb(-0.6, 1.2, 0.05, 0.4), limb(0.6, 1.2, 0.05, 0.4)];
  g.add(body, head, tail, ...legs, ...arms);
  g.userData = { body, head, tail, legs, arms };
  return g;
}

// ---------- ball skins, painted on a canvas ----------
export function ballTexture(id) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  const fill = (s) => { x.fillStyle = s; x.fillRect(0, 0, 512, 256); };
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dot = (px, py, rad, s) => {
    // stretch near the poles so spots look round on the sphere
    const k = 1 / Math.max(0.25, Math.sin((py / 256) * Math.PI));
    x.fillStyle = s;
    for (const o of [-512, 0, 512]) { x.beginPath(); x.ellipse(px + o, py, rad * k, rad, 0, 0, 7); x.fill(); }
  };
  if (id === 'steel') {
    fill('#565d78');
    x.fillStyle = '#ffc22e'; x.fillRect(0, 108, 512, 40);
    x.fillStyle = '#2f3247';
    for (let i = -1; i < 14; i++) { x.beginPath(); x.moveTo(i * 40, 148); x.lineTo(i * 40 + 20, 148); x.lineTo(i * 40 + 44, 108); x.lineTo(i * 40 + 24, 108); x.fill(); }
    for (let i = 0; i < 8; i++) { dot(i * 64 + 32, 70, 7, '#8b93ad'); dot(i * 64 + 32, 186, 7, '#8b93ad'); }
  } else if (id === 'melon') {
    fill('#4cb944');
    x.fillStyle = '#1f7a34';
    for (let i = 0; i < 8; i++) { x.beginPath(); for (let y = 0; y <= 256; y += 16) x.lineTo(i * 64 + 10 + (r() - 0.5) * 16, y); for (let y = 256; y >= 0; y -= 16) x.lineTo(i * 64 + 38 + (r() - 0.5) * 16, y); x.fill(); }
  } else if (id === 'hoops') {
    fill('#f47b20');
    x.strokeStyle = '#3a2418'; x.lineWidth = 7;
    for (const px of [0, 128, 256, 384, 512]) { x.beginPath(); x.moveTo(px, 0); x.lineTo(px, 256); x.stroke(); }
    x.beginPath(); x.moveTo(0, 128); x.lineTo(512, 128); x.stroke();
  } else if (id === 'donut') {
    fill('#ff7bb5');
    for (let i = 0; i < 110; i++) { x.save(); x.translate(r() * 512, 20 + r() * 216); x.rotate(r() * 6); x.fillStyle = ['#fff', '#ffe03d', '#4bd6f0', '#8f5bff'][i % 4]; x.fillRect(-9, -3, 18, 6); x.restore(); }
  } else if (id === 'eye') {
    fill('#fbf7f2');
    x.strokeStyle = '#ff6b6b'; x.lineWidth = 3;
    for (let i = 0; i < 16; i++) { let px = 256 + r() * 400, py = 20 + r() * 216; x.beginPath(); x.moveTo(px % 512, py); for (let k = 0; k < 4; k++) x.lineTo((px % 512) + (k + 1) * 10, (py += (r() - 0.5) * 24)); x.stroke(); }
    dot(128, 128, 62, '#2bb3a3'); dot(128, 128, 48, '#46e0c8'); dot(128, 128, 30, '#17162a'); dot(112, 110, 11, '#fff');
  } else if (id === 'lava') {
    fill('#3b2031');
    x.lineJoin = 'round';
    for (const [w, s] of [[13, '#ff4d1f'], [5, '#ffd23f']]) {
      seed = 99; x.strokeStyle = s; x.lineWidth = w;
      for (let i = 0; i < 13; i++) { let px = i * 40, py = 0; x.beginPath(); x.moveTo(px, 0); while (py < 256) x.lineTo((px += (r() - 0.5) * 70), (py += 28)); x.stroke(); }
    }
  } else if (id === 'planet') {
    fill('#2f8fe8');
    for (let i = 0; i < 16; i++) { const px = r() * 512, py = 50 + r() * 156; for (let k = 0; k < 5; k++) dot(px + (r() - 0.5) * 60, py + (r() - 0.5) * 36, 9 + r() * 14, '#4fc45a'); }
    x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 22); x.fillRect(0, 234, 512, 22);
  } else {
    const cs = ['#f4f6ff', '#c9d2ff', '#ff9ad5', '#8fe9ff', '#ffe58a', '#a9a4ff'];
    for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) { x.fillStyle = cs[Math.floor(r() * cs.length)]; x.fillRect(i * 16, j * 16, 15, 15); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData = { canvas: c };
  return t;
}

export function groundTexture(t, C) {
  const S = 2048, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const W = C.HALF * 2, k = S / W;
  x.fillStyle = t.road; x.fillRect(0, 0, S, S);
  const mid = C.BLOCKS / 2;
  x.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i <= C.BLOCKS; i++) {
    const p = ((i - mid) * C.PITCH + C.HALF) * k;
    for (let q = 0; q < W; q += 3.2) { x.fillRect(q * k, p - 2, 1.6 * k, 4); x.fillRect(p - 2, q * k, 4, 1.6 * k); }
  }
  for (let i = 0; i < C.BLOCKS; i++)
    for (let j = 0; j < C.BLOCKS; j++) {
      const cx = ((i - (C.BLOCKS - 1) / 2) * C.PITCH + C.HALF) * k, cz = ((j - (C.BLOCKS - 1) / 2) * C.PITCH + C.HALF) * k;
      const a = (C.BLOCK / 2 + 1.5) * k, b = (C.BLOCK / 2) * k;
      x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.roundRect(cx - a - 3, cz - a - 3, a * 2 + 6, a * 2 + 9, 26); x.fill();
      x.fillStyle = t.walk; x.beginPath(); x.roundRect(cx - a, cz - a, a * 2, a * 2, 24); x.fill();
      x.fillStyle = t.grass; x.beginPath(); x.roundRect(cx - b, cz - b, b * 2, b * 2, 14); x.fill();
      x.fillStyle = 'rgba(255,255,255,.13)';
      for (let n = 0; n < 4; n++) x.fillRect(cx - b, cz - b + (n * b) / 2, b * 2, b / 4);
      // zebra crossings
      x.fillStyle = 'rgba(255,255,255,.8)';
      for (let n = -2; n <= 2; n++) { x.fillRect(cx + a + 6, cz + n * 13 - 4, 5.2 * k * 0.6, 7); x.fillRect(cx + n * 13 - 4, cz + a + 6, 7, 5.2 * k * 0.6); }
    }
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 4;
  return tx;
}

export function iconSprite(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  x.fillStyle = { spin: '#ff4f8b', giant: '#8a4dff', clock: '#12b5a6' }[kind];
  x.beginPath(); x.arc(64, 64, 52, 0, 7); x.fill();
  x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 11; x.lineCap = x.lineJoin = 'round';
  x.beginPath();
  if (kind === 'clock') { x.arc(64, 64, 30, 0, 7); x.stroke(); x.beginPath(); x.moveTo(64, 46); x.lineTo(64, 66); x.lineTo(76, 72); x.stroke(); }
  if (kind === 'spin') { x.arc(64, 64, 28, 0.6, 5.4); x.stroke(); x.beginPath(); x.moveTo(98, 34); x.lineTo(92, 62); x.lineTo(68, 44); x.fill(); }
  if (kind === 'giant') { x.moveTo(64, 30); x.lineTo(96, 62); x.lineTo(78, 62); x.lineTo(78, 94); x.lineTo(50, 94); x.lineTo(50, 62); x.lineTo(32, 62); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
}
