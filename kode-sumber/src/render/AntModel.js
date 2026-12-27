import * as THREE from 'three';
import ANT from '../shaders/ant.vert.glsl?raw';
import { ball, box, cone, lathe, merge, ring, slab, stick, sweep } from './geo.js';
import { depthMat, mat } from './materials.js';

export const PALETTE = {
  hitam: { body: '#17161b', belly: '#231d22', leg: '#1b181c', tip: '#4a3026', band: '#3a2a26', eye: '#050507', jaw: '#3a201a' },
  abu: { body: '#7d828c', belly: '#8f949e', leg: '#666b76', tip: '#50545e', band: '#5a5e69', eye: '#101216', jaw: '#54402f' },
  merah: { body: '#a82614', belly: '#c8431a', leg: '#c0501c', tip: '#e07a2a', band: '#2a1414', eye: '#0b0a0c', jaw: '#5a130a' },
};
const leg = (g, phase, weight, side, type) => { const p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { a[i * 4] = phase; a[i * 4 + 1] = typeof weight === 'function' ? weight(p.getX(i), p.getY(i), p.getZ(i)) : weight; a[i * 4 + 2] = side; a[i * 4 + 3] = type; } g.setAttribute('aLeg', new THREE.BufferAttribute(a, 4)); return g; };

/** Bentuk semut mengikuti gambar referensi: kepala besar, pinggang ramping, perut bergaris, antena bersiku. */
export function antGeometry(kind, d = 1, queen = false) {
  const c = PALETTE[kind], P = [], hi = d > 0, s = hi ? 20 : 10, B = (g) => P.push(leg(g, 0, 0, 0, 0)), red = kind === 'merah', k = red ? 1.1 : 1;
  // Kepala, mata, dada tiga ruas, pinggang.
  B(sweep([{ p: [0, 0.60, 0.70], r: [0.2, 0.18], c: c.body }, { p: [0, 0.655, 0.88], r: [0.35 * k, 0.30], c: c.body }, { p: [0, 0.655, 1.1], r: [0.335 * k, 0.28], c: c.body }, { p: [0, 0.60, 1.31], r: [0.2 * k, 0.17], c: c.belly }], s, hi ? 5 : 2));
  for (const q of [-1, 1]) B(ball([q * 0.285 * k, 0.72, 1.07], 0.105, c.eye, [0.62, 1.1, 1.25], hi ? 14 : 7));
  B(sweep([{ p: [0, 0.60, 0.66], r: 0.1, c: c.body }, { p: [0, 0.64, 0.45], r: [0.235, 0.245], c: c.body }, { p: [0, 0.60, 0.22], r: [0.215, 0.21], c: c.body }, { p: [0, 0.545, 0.06], r: [0.13, 0.13], c: c.belly }, { p: [0, 0.545, -0.1], r: [0.18, 0.185], c: c.body }, { p: [0, 0.48, -0.27], r: [0.1, 0.1], c: c.belly }], s, hi ? 5 : 2));
  B(ball([0, 0.535, -0.385], 0.115, c.body, [1, 1.25, 0.8], hi ? 12 : 7)); B(stick([0, 0.47, -0.28], [0, 0.49, -0.58], 0.055, c.belly));
  // Perut dengan ruas mengilap.
  const G = queen ? 1.75 : 1, gz = -0.52, rings = hi ? 24 : 9, ab = []; for (let i = 0; i <= rings; i++) { const t = i / rings, w = Math.sin(Math.PI * (0.06 + 0.9 * t) ** 0.82) ** 0.74, seg = (t * 4.4 + 0.15) % 1, dent = hi && t > 0.15 && t < 0.93 ? 1 - 0.045 * Math.exp(-((seg - 0.02) ** 2) / 0.003) : 1; ab.push({ p: [0, 0.6 + Math.sin(t * 2.6) * 0.09 * G, gz - t * 1.12 * G], r: [0.43 * w * dent * (queen ? 1.35 : 1), 0.39 * w * dent * (queen ? 1.25 : 1)], c: red ? (t > 0.5 ? c.band : c.belly) : seg < 0.1 || seg > 0.93 ? c.band : c.body }); } B(sweep(ab, hi ? 24 : 12, hi ? 2 : 1));
  if (hi) { const n = red ? 90 : 46; for (let i = 0; i < n; i++) { const a = i * 2.4, t = 0.3 + 0.62 * ((i * 0.618) % 1), w = Math.sin(Math.PI * (0.06 + 0.9 * t) ** 0.82) ** 0.74, x = Math.cos(a) * 0.43 * w * (queen ? 1.35 : 1), y = Math.abs(Math.sin(a)) * 0.39 * w * (queen ? 1.25 : 1), z = gz - t * 1.12 * G, b = 0.6 + Math.sin(t * 2.6) * 0.09 * G; B(cone([x * 1.08, b + y * 1.08, z - 0.03], 0.006, 0.09, red ? '#e8a060' : c.tip, 3, [-0.9, Math.atan2(x, 0.4), 0])); } }
  // Rahang dan antena bersiku.
  for (const q of [-1, 1]) {
    P.push(leg(sweep([{ p: [q * 0.13, 0.52, 1.28], r: 0.06, c: c.jaw }, { p: [q * 0.21 * k, 0.47, 1.45], r: 0.055, c: c.jaw }, { p: [q * 0.14, 0.44, 1.6], r: 0.035, c: c.jaw }, { p: [q * 0.03, 0.43, 1.66], r: 0.012, c: c.jaw }], hi ? 8 : 5, 2), 0, (x, y, z) => Math.max(0, (z - 1.28) * 2.6), q, 3));
    const f = (x, y, z) => Math.min(1, Math.hypot(x - q * 0.12, y - 0.8, z - 1.2) / 1.25); P.push(leg(sweep([{ p: [q * 0.12, 0.78, 1.18], r: 0.036, c: c.leg }, { p: [q * 0.3, 1.08, 1.26], r: 0.03, c: c.leg }, { p: [q * 0.47, 1.28, 1.36], r: 0.036, c: c.leg }], hi ? 7 : 5, 2), 0, f, q, 2));
    const seg = hi ? 9 : 4, el = []; for (let i = 0; i <= seg; i++) { const t = i / seg; el.push({ p: [q * (0.47 + t * 0.2), 1.28 + Math.sin(t * 2.5) * 0.1 - t * 0.2, 1.36 + t * 0.74], r: 0.03 + t * 0.022 + (hi && i % 2 ? 0.01 : 0), c: t > 0.6 ? c.tip : c.leg }); } P.push(leg(sweep(el, hi ? 7 : 5, hi ? 2 : 1), 0, f, q, 2));
  }
  // Enam kaki: paha naik, tulang kering turun, telapak bercakar. Kiri dan kanan bergantian (tripod).
  const L = [[0.4, 0.98, 1.06, 0.72], [0.14, 1.16, 0.04, 0.05], [-0.1, 1.08, -1.12, -0.78]];
  for (const q of [-1, 1]) L.forEach(([z, fx, fz, kz], i) => {
    const ph = (i + (q > 0 ? 1 : 0)) % 2 ? Math.PI : 0, hip = [q * 0.14, 0.47, z], kn = [q * 0.62, 0.93, z + (kz - z) * 0.55], an = [q * 0.9, 0.28, z + (fz - z) * 0.82], ft = [q * fx, 0.015, fz], wt = (x) => Math.min(1, Math.max(0, (Math.abs(x) - 0.14) / 0.75)), g = hi ? 8 : 5, n = hi ? 3 : 1;
    P.push(leg(sweep([{ p: hip, r: 0.075, c: c.leg }, { p: [q * 0.3, 0.6, z + (kz - z) * 0.2], r: 0.07, c: c.leg }, { p: [q * 0.48, 0.82, z + (kz - z) * 0.42], r: 0.075, c: c.leg }, { p: kn, r: 0.045, c: c.leg }], g, n), ph, wt, q, 1), leg(sweep([{ p: kn, r: 0.045, c: c.leg }, { p: [(kn[0] + an[0]) / 2 + q * 0.03, 0.62, (kn[2] + an[2]) / 2], r: 0.056, c: c.leg }, { p: an, r: 0.03, c: c.tip }], g, n), ph, wt, q, 1), leg(sweep([{ p: an, r: 0.028, c: c.tip }, { p: ft, r: 0.017, c: c.tip }, { p: [ft[0] + q * 0.05, 0.02, ft[2] + 0.06], r: 0.008, c: c.tip }], hi ? 6 : 4, 1), ph, wt, q, 1));
    if (hi) for (let h = 0; h < 5; h++) { const t = 0.25 + h * 0.15, x = an[0] + (ft[0] - an[0]) * t, y = an[1] + (ft[1] - an[1]) * t, zz = an[2] + (ft[2] - an[2]) * t; P.push(leg(cone([x + q * 0.02, y, zz], 0.006, 0.07, c.tip, 3, [0.6, 0, q * -1.2]), ph, wt, q, 1)); }
  });
  return merge(P, ['aLeg']);
}
const HEAD = 'attribute vec4 aLeg; attribute vec3 aAnim;\n';
/** Bahan semut: mengilap, bertekstur pori, bertepi cahaya, dan perutnya tembus cahaya. */
export const antMaterial = (kind) => mat({ tex: 'skin', scale: 2.6, normal: 0.42, vary: 0.22, rough: kind === 'merah' ? 0.42 : 0.3, roughMap: 0.55, env: kind === 'abu' ? 0.9 : 1.5, rim: kind === 'abu' ? 0.55 : 0.8, sss: kind === 'merah' ? 1.3 : kind === 'abu' ? 0.3 : 0.7, space: 'object', vertHead: HEAD, vert: { code: ANT }, key: 'ant' });

/** Sekumpulan semut satu warna. */
export class AntBatch {
  constructor(kind, max, detail) {
    const g = antGeometry(kind, detail); this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.anim.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAnim', this.anim);
    this.mesh = new THREE.InstancedMesh(g, antMaterial(kind), max); this.mesh.customDepthMaterial = depthMat(HEAD, { code: ANT }); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  begin() { this.mesh.count = 0; }
  add(m, phase, amp, alert = 0) { const i = this.mesh.count++; this.mesh.setMatrixAt(i, m); this.anim.setXYZ(i, phase, amp, alert); }
  end() { this.mesh.visible = this.mesh.count > 0; this.mesh.instanceMatrix.needsUpdate = true; this.anim.needsUpdate = true; }
}
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
/** Matriks dari posisi, arah atas, dan arah hadap (sudut atau vektor). */
export function pose(out, x, y, z, up, h, s = 1) { _y.set(up[0], up[1], up[2]).normalize(); if (typeof h === 'number') _z.set(Math.sin(h), 0, Math.cos(h)); else _z.set(h[0], h[1], h[2]); _z.addScaledVector(_y, -_z.dot(_y)); if (_z.lengthSq() < 1e-6) _z.set(0, 0, 1); _z.normalize(); _x.crossVectors(_y, _z); out.makeBasis(_x, _y, _z); out.scale(_s.setScalar(s)); return out.setPosition(x, y, z); }
const _s = new THREE.Vector3();

/** Aksesori tiap semut, dipasang di badan pemain. */
export function accessory(id) {
  const A = [], cloth = '#c8261c', dark = '#23222a';
  if (id === 'kilat') { A.push(sweep(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * 6.283; return { p: [Math.cos(a) * 0.35, 0.80 + Math.sin(a) * 0.05, 0.98 + Math.sin(a) * 0.29], r: [0.035, 0.075], c: cloth }; }), 8, 1)); A.push(ball([0, 0.77, 0.66], 0.075, '#e03a2a')); for (const q of [-1, 1]) A.push(sweep([{ p: [q * 0.03, 0.77, 0.65], r: [0.05, 0.02], c: cloth }, { p: [q * 0.17, 0.86, 0.38], r: [0.08, 0.018], c: '#e03a2a' }, { p: [q * 0.28, 0.78, 0.1], r: [0.085, 0.015], c: cloth }], 6, 4));
    A.push(sweep(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * 6.283; return { p: [Math.cos(a) * 0.2, 0.60 + Math.sin(a) * 0.2, 0.655], r: [0.085, 0.07], c: i % 4 < 2 ? '#f0c23a' : '#e2a51e' }; }), 8, 1)); A.push(sweep([{ p: [0.12, 0.8, 0.62], r: [0.09, 0.03], c: '#f0c23a' }, { p: [0.24, 0.93, 0.25], r: [0.12, 0.024], c: '#e2a51e' }, { p: [0.26, 0.98, -0.2], r: [0.13, 0.02], c: '#f0c23a' }, { p: [0.18, 1.06, -0.62], r: [0.14, 0.016], c: '#e2a51e' }], 7, 4)); }
  if (id === 'badak') { // Tutup botol dengan pinggir bergerigi.
    A.push(lathe([0, 0.86, 0.98], [[0.001, 0.30], [0.2, 0.295], [0.33, 0.25], [0.39, 0.14], [0.41, 0.0], [0.38, 0.0]], '#f2b01c', 28)); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; A.push(ball([Math.cos(a) * 0.415, 0.90, 0.98 + Math.sin(a) * 0.415], 0.055, '#e39d10', [1, 1.6, 1], 6)); } A.push(cone([0, 1.165, 0.98], 0.17, 0.02, '#fff3d6', 22, null, 0.17)); A.push(slab([0, 1.13, 0.98], [0.11, 0.1, 0.74], '#d98d0c', 0.03)); A.push(ball([0, 1.02, 1.36], 0.075, '#fff6cf', [1, 1, 0.6], 12)); A.push(ring([0, 1.02, 1.37], 0.085, 0.022, '#55565e')); }
  if (id === 'mandor') { A.push(lathe([0, 0.83, 0.98], [[0.001, 0.46], [0.1, 0.40], [0.38, 0.18], [0.66, 0.0], [0.67, -0.025], [0.6, 0.0], [0.001, 0.3]], '#d9b26a', 26, '#b78a42')); for (let i = 1; i < 6; i++) A.push(ring([0, 0.835 + 0.43 * (1 - i / 6), 0.98], 0.11 + (i / 6) * 0.53, 0.010, '#8f6428', [Math.PI / 2, 0, 0], 26)); A.push(sweep([{ p: [-0.33, 0.8, 0.9], r: 0.014, c: '#7a2a1c' }, { p: [-0.2, 0.42, 0.86], r: 0.014, c: '#7a2a1c' }, { p: [0, 0.36, 0.9], r: 0.014, c: '#7a2a1c' }, { p: [0.2, 0.42, 0.86], r: 0.014, c: '#7a2a1c' }, { p: [0.33, 0.8, 0.9], r: 0.014, c: '#7a2a1c' }], 5, 3)); A.push(cone([0, 0.3, 0.72], 0.065, 0.1, '#d8dbe2', 14, [0, 0, Math.PI / 2], 0.065), box([0, 0.33, 0.81], [0.05, 0.05, 0.12], '#c3c7d0')); }
  if (id === 'ninja') { A.push(sweep([{ p: [0, 0.66, 0.74], r: [0.3, 0.27], c: dark }, { p: [0, 0.76, 0.86], r: [0.34, 0.235], c: dark }, { p: [0, 0.80, 1.0], r: [0.325, 0.18], c: '#2b2a34' }, { p: [0, 0.83, 1.13], r: [0.25, 0.1], c: '#2b2a34' }], 18, 4)); A.push(sweep(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * 6.283; return { p: [Math.cos(a) * 0.365, 0.6 + Math.sin(a) * 0.02, 1.03 + Math.sin(a) * 0.3], r: [0.02, 0.075], c: '#5a1f2a' }; }), 8, 1)); for (const q of [-1, 1]) A.push(sweep([{ p: [q * 0.03, 0.75, 0.6], r: [0.05, 0.018], c: '#5a1f2a' }, { p: [q * 0.13, 0.86, 0.35], r: [0.075, 0.015], c: '#7a2a36' }, { p: [q * 0.2, 0.93, 0.12], r: [0.07, 0.012], c: '#5a1f2a' }], 6, 3)); for (const q of [-1, 1]) A.push(sweep([{ p: [q * 0.5, 0.72, 0.62], r: 0.008, c: '#f0d9a0' }, { p: [q * 0.3, 0.86, 0.38], r: 0.036, c: '#e8cb86' }, { p: [-q * 0.42, 1.24, -0.42], r: 0.036, c: '#e8cb86' }, { p: [-q * 0.55, 1.34, -0.6], r: 0.008, c: '#f0d9a0' }], 7, 2)); }
  if (id === 'koki') { A.push(cone([0, 0.98, 0.96], 0.27, 0.22, '#f6f3ec', 24, null, 0.28)); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; A.push(ball([Math.cos(a) * 0.19, 1.2 + (i % 2) * 0.03, 0.96 + Math.sin(a) * 0.19], 0.17, '#fffdf6', [1, 0.95, 1], 12, '#dcd6ca')); } A.push(ball([0, 1.3, 0.96], 0.2, '#fffdf6', [1, 0.8, 1], 14)); A.push(ring([0, 0.89, 0.96], 0.275, 0.022, '#c8261c', [Math.PI / 2, 0, 0], 26)); A.push(sweep([{ p: [-0.17, 0.42, 0.75], r: [0.09, 0.03], c: '#c8261c' }, { p: [0, 0.38, 0.8], r: [0.1, 0.04], c: '#e2402f' }, { p: [0.17, 0.42, 0.75], r: [0.09, 0.03], c: '#c8261c' }], 8, 3)); }
  if (id === 'pilot') { for (const q of [-1, 1]) { A.push(ring([q * 0.14, 0.86, 1.2], 0.105, 0.03, '#8a5a2a', [-0.75, q * 0.35, 0], 18)); A.push(ball([q * 0.14, 0.86, 1.2], 0.1, '#8fd0ee', [1, 1, 0.35], 14, null, [-0.75, q * 0.35, 0])); } A.push(sweep([{ p: [-0.24, 0.84, 1.14], r: [0.02, 0.05], c: '#5a3a20' }, { p: [-0.35, 0.78, 0.95], r: [0.02, 0.05], c: '#5a3a20' }, { p: [0, 0.82, 0.68], r: [0.05, 0.03], c: '#5a3a20' }, { p: [0.35, 0.78, 0.95], r: [0.02, 0.05], c: '#5a3a20' }, { p: [0.24, 0.84, 1.14], r: [0.02, 0.05], c: '#5a3a20' }], 7, 4)); A.push(sweep([{ p: [0, 0.79, 0.62], r: [0.22, 0.13], c: '#7a4c26' }, { p: [0, 0.88, 0.82], r: [0.3, 0.12], c: '#8a5a2e' }, { p: [0, 0.9, 1.0], r: [0.28, 0.08], c: '#7a4c26' }], 16, 4)); }
  if (!A.length) return null; const g = merge(A); return g;
}
/** Sayap daun Si Pilot: dua lembar yang bisa mengepak. */
export function leafWing(side) { const n = []; for (let i = 0; i <= 8; i++) { const t = i / 8; n.push({ p: [side * (0.08 + t * 1.35), 0.86 + Math.sin(t * 2.2) * 0.22, 0.25 - t * 0.62], r: [0.02 + Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.05)) * 0.36, 0.012], c: i % 2 ? '#6fae3c' : '#5c9c30' }); } return merge([sweep(n, 10, 2, [0, 1, 0]), sweep([{ p: [side * 0.06, 0.875, 0.26], r: 0.022, c: '#3f6d22' }, { p: [side * 0.75, 1.09, -0.07], r: 0.016, c: '#3f6d22' }, { p: [side * 1.4, 1.06, -0.37], r: 0.006, c: '#3f6d22' }], 5, 4)]); }
/** Mahkota dan kalung sang ratu. */
export function crown() { const A = [lathe([0, 0.93, 0.92], [[0.2, 0], [0.235, 0.0], [0.27, 0.12], [0.24, 0.12], [0.2, 0]], '#f3c34a', 24)]; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; A.push(cone([Math.cos(a) * 0.255, 1.12, 0.92 + Math.sin(a) * 0.255], 0.055, 0.2, '#f3c34a', 6), ball([Math.cos(a) * 0.265, 1.23, 0.92 + Math.sin(a) * 0.265], 0.032, i % 2 ? '#e8465a' : '#5ad0e8', [1, 1, 1], 8)); } return merge(A); }
