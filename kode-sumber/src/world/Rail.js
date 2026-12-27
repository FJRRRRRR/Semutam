import { clamp } from '../core/math.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Lintasan satu semut (pipa, selang, terowongan, atas pagar): posisi dan arah atas per jarak tempuh. */
export class Rail {
  constructor(d) {
    Object.assign(this, d); const P = d.pts, raw = [];
    // Catmull-Rom sentripetal supaya tikungan rapat tidak melipat.
    for (let i = 0; i < P.length - 1; i++) {
      const p1 = P[i], p2 = P[i + 1], p0 = P[i - 1] ?? p1.map((v, k) => 2 * v - p2[k]), p3 = P[i + 2] ?? p2.map((v, k) => 2 * v - p1[k]);
      const t0 = 0, t1 = t0 + Math.sqrt(len(sub(p1, p0))), t2 = t1 + Math.sqrt(len(sub(p2, p1))), t3 = t2 + Math.sqrt(len(sub(p3, p2)));
      const mix = (a, b, ta, tb, t) => a.map((v, k) => (v * (tb - t) + b[k] * (t - ta)) / (tb - ta));
      for (let k = 0; k < 24; k++) { const t = t1 + ((t2 - t1) * k) / 24, a1 = mix(p0, p1, t0, t1, t), a2 = mix(p1, p2, t1, t2, t), a3 = mix(p2, p3, t2, t3, t); raw.push(mix(mix(a1, a2, t0, t2, t), mix(a2, a3, t1, t3, t), t1, t2, t)); }
    }
    raw.push([...P[P.length - 1]]);
    // Ambil ulang tiap 0,5 satuan.
    const STEP = 0.5, p = [raw[0]]; let need = STEP;
    for (let i = 1; i < raw.length; i++) { let a = raw[i - 1]; const b = raw[i]; let l = len(sub(b, a)); while (l >= need) { a = a.map((v, k) => v + ((b[k] - v) * need) / l); p.push(a); l -= need; need = STEP; } need -= l; }
    this.step = STEP; this.p = p; this.len = (p.length - 1) * STEP;
    this.t = p.map((_, i) => norm(sub(p[Math.min(i + 1, p.length - 1)], p[Math.max(i - 1, 0)])));
    // Arah atas diangkut sejajar, jadi semut merayap di sisi yang sama walau lintasan tegak.
    const flat = (t, u) => { const k = dot(t, u); return norm([u[0] - t[0] * k, u[1] - t[1] * k, u[2] - t[2] * k]); };
    this.u = []; let u = flat(this.t[0], [0, 1, 0]);
    for (const t of this.t) { u = flat(t, u); const w = flat(t, [0, 1, 0]), lvl = 1 - Math.abs(t[1]); if (lvl > 0.4) u = flat(t, u.map((v, k) => v + (w[k] - v) * 0.12)); this.u.push(u); }
  }
  /** Jari-jari pada jarak s; terowongan punya satu ruang lebar di tengah. */
  radius(s) { if (!this.room) return this.r; const k = Math.abs(s - this.len / 2) / 9; return this.r + (this.room - this.r) * (k < 1 ? (1 + Math.cos(k * Math.PI)) / 2 : 0); }
  inRoom(s) { return !!this.room && Math.abs(s - this.len / 2) < 6; }
  at(s) {
    const f = clamp(s / this.step, 0, this.p.length - 1), i = Math.min(Math.floor(f), this.p.length - 2), k = f - i, m = (A) => A[i].map((v, c) => v + (A[i + 1][c] - v) * k);
    return { p: m(this.p), t: norm(m(this.t)), u: norm(m(this.u)) };
  }
}
