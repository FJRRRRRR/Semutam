import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _c = new THREE.Color(), V = (a) => new THREE.Vector3(...a);
/** Warnai semua titik; warna kedua dipakai di bagian bawah supaya ada gradasi. */
export function paint(g, color, low) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), A = new THREE.Color(color), B = low ? new THREE.Color(low) : null; let y0 = 0, y1 = 1;
  if (B) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y; }
  for (let i = 0; i < n; i++) { _c.copy(A); if (B) _c.lerp(B, 1 - (g.attributes.position.getY(i) - y0) / (y1 - y0 || 1)); a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const place = (g, p, r) => { if (r) { g.rotateX(r[0]); g.rotateY(r[1]); g.rotateZ(r[2]); } if (p) g.translate(...p); return g; };
export const ball = (p, r, color, s = [1, 1, 1], seg = 12, low, rot) => { const g = new THREE.SphereGeometry(r, seg, Math.max(5, Math.ceil(seg * 0.7))); g.scale(...s); return paint(place(g, p, rot), color, low); };
export const box = (p, s, color, rot, low) => paint(place(new THREE.BoxGeometry(...s), p, rot), color, low);
export const cone = (p, r, h, color, seg = 10, rot, r2 = 0, low) => paint(place(new THREE.CylinderGeometry(r2, r, h, seg, 1), p, rot), color, low);
export const ring = (p, r, t, color, rot, seg = 24, arc = 6.2832) => paint(place(new THREE.TorusGeometry(r, t, 7, seg, arc), p, rot), color);
/** Kotak bersudut tumpul, untuk perabot. */
export function slab(p, s, color, b = 0.3, rot, low) {
  const [w, h, d] = s, q = Math.min(b, w / 2.01, h / 2.01, d / 2.01), sh = new THREE.Shape(), x = w / 2 - q, y = h / 2 - q; sh.moveTo(-x, -y); sh.lineTo(x, -y); sh.lineTo(x, y); sh.lineTo(-x, y); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * q, bevelEnabled: true, bevelSize: q, bevelThickness: q, bevelSegments: 2, curveSegments: 2 }); g.translate(0, 0, -d / 2 + q); return paint(place(g, p, rot), color, low);
}
export function lathe(p, pts, color, seg = 20, low, rot) { return paint(place(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), p, rot), color, low); }

/** Badan mulus sepanjang garis: tiap simpul { p, r | [lebar, tinggi], c }. Ujungnya membulat. */
export function sweep(nodes, seg = 10, sub = 4, up = [0, 1, 0]) {
  const N = nodes.map((n) => ({ p: V(n.p), rx: Array.isArray(n.r) ? n.r[0] : n.r, ry: Array.isArray(n.r) ? n.r[1] : n.r, c: new THREE.Color(n.c ?? nodes[0].c ?? '#fff') }));
  const R = []; const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < N.length - 1; i++) { const a = N[Math.max(0, i - 1)], b = N[i], c = N[i + 1], d = N[Math.min(N.length - 1, i + 2)]; for (let k = 0; k < sub; k++) { const t = k / sub; R.push({ p: new THREE.Vector3(cr(a.p.x, b.p.x, c.p.x, d.p.x, t), cr(a.p.y, b.p.y, c.p.y, d.p.y, t), cr(a.p.z, b.p.z, c.p.z, d.p.z, t)), rx: Math.max(1e-4, cr(a.rx, b.rx, c.rx, d.rx, t)), ry: Math.max(1e-4, cr(a.ry, b.ry, c.ry, d.ry, t)), c: b.c.clone().lerp(c.c, t) }); } }
  R.push(N[N.length - 1]); const first = R[0], last = R[R.length - 1], dir = (a, b) => b.p.clone().sub(a.p).normalize(), d0 = dir(R[1], first), d1 = dir(R[R.length - 2], last);
  const cap = (e, d) => [0.5, 0.85, 1].map((k) => { const q = Math.sqrt(1 - k * k) || 1e-3; return { p: e.p.clone().addScaledVector(d, Math.min(e.rx, e.ry) * 0.9 * k), rx: e.rx * q, ry: e.ry * q, c: e.c }; });
  const L = [...cap(first, d0).reverse(), ...R, ...cap(last, d1)], pos = [], col = [], idx = [], uv = []; let u = V(up);
  L.forEach((q, i) => { const t = dir(L[Math.max(0, i - 1)], L[Math.min(L.length - 1, i + 1)]); u.addScaledVector(t, -u.dot(t)).normalize(); const s = new THREE.Vector3().crossVectors(u, t); for (let k = 0; k <= seg; k++) { const a = (k / seg) * 6.283185, x = Math.cos(a) * q.rx, y = Math.sin(a) * q.ry; pos.push(q.p.x + s.x * x + u.x * y, q.p.y + s.y * x + u.y * y, q.p.z + s.z * x + u.z * y); col.push(q.c.r, q.c.g, q.c.b); uv.push(k / seg, i / (L.length - 1)); } });
  const w = seg + 1; for (let j = 0; j < L.length - 1; j++) for (let k = 0; k < seg; k++) { const a = j * w + k; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j < L.length; j++) { const a = j * w, b = a + seg, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
export const stick = (a, b, r, color, r2 = r, seg = 7) => sweep([{ p: a, r, c: color }, { p: b, r: r2, c: color }], seg, 1);

export function merge(list, keep = []) {
  const K = ['position', 'normal', 'color', ...keep];
  const L = list.filter(Boolean).map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!K.includes(k)) q.deleteAttribute(k); return q; }); return mergeGeometries(L, false);
}
/** Geser titik sepanjang normal memakai fungsi, supaya batu dan tanah tidak bulat sempurna. */
export function rough(g, fn) { const p = g.attributes.position, seen = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!seen.has(k)) seen.set(k, fn(p.getX(i), p.getY(i), p.getZ(i))); const s = seen.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } g.computeVertexNormals(); return g; }
export function mesh(g, m, cast = true, receive = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = receive; return o; }
/** Banyak salinan satu bentuk: { x, y, z, ry, s | [sx,sy,sz], rx, rz, c }. */
export function many(g, m, list, cast = true) {
  const o = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3();
  list.forEach((d, i) => { e.set(d.rx ?? 0, d.ry ?? 0, d.rz ?? 0); q.setFromEuler(e); const s = d.s ?? 1; Array.isArray(s) ? S.set(...s) : S.setScalar(s); o.setMatrixAt(i, M.compose(P.set(d.x, d.y, d.z), q, S)); if (d.c) o.setColorAt(i, _c.set(d.c)); });
  o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); return o;
}
