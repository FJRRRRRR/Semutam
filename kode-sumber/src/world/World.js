import MAP from '../data/map.json' with { type: 'json' };
import { clamp01, fbm, lerp, makeRng, noise2, polyDist, smoothLine, smoothstep } from '../core/math.js';
import { Rail } from './Rail.js';

const CLIMB = 1.35, CELL = 12;

/** Bentuk halaman rumah tanpa grafik: tinggi tanah, lantai bertingkat, dan benda yang menghalangi. */
export class World {
  constructor() {
    this.map = MAP; this.paths = MAP.paths.map((p) => ({ ...p, line: smoothLine(p.pts, 6) })); this.rails = MAP.rails.map((r) => new Rail(r));
    this.railById = Object.fromEntries(this.rails.map((r) => [r.id, r])); this.circles = []; this.boxes = []; this.surf = []; this.grid = new Map();
    this.pads = MAP.pads.map(([x, z, r], i) => ({ x, z, r, i, sink: 0, load: 0 }));
    this.lying = this.rails.filter((r) => r.kind === 'tube' && r.look !== 'tanah').flatMap((r) => { const L = []; for (let s = 0; s <= r.len; s += 1.5) { const p = r.at(s).p; if (p[1] < r.r + 1) L.push([p[0], p[2], r.r]); } return L; });
    this.addSurfaces(); this.addColliders();
  }

  // ---------- tinggi tanah ----------
  pathDist(x, z) { let d = 1e9; for (const p of this.paths) d = Math.min(d, polyDist(x, z, p.line) - p.w / 2); return d; }
  pondK(x, z) { const p = MAP.pond, a = Math.atan2(z - p.z, x - p.x), w = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); return Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) / w; }
  ground(x, z) {
    const T = MAP.terrace, H = MAP.house;
    let h = (fbm(x * 0.035, z * 0.035, 3, 5) - 0.5) * 2.6 + (noise2(x * 0.21, z * 0.21, 9) - 0.5) * 0.35;
    // Di bawah rumah dan teras tanahnya rata.
    const ex = Math.max(Math.abs(x) - T.x, 0), ez = Math.max(z - 5, 0), near = z < 5 ? ex : Math.hypot(ex, ez);
    h *= smoothstep(0, 9, near); if (Math.abs(x) < H.x && z < T.z1) return 0;
    const pk = this.pondK(x, z); if (pk < 1.5) { h = lerp(h, 0.15, smoothstep(1.5, 1.05, pk)); h = lerp(h, -4.5, smoothstep(1.06, 0.7, pk)); }
    for (const [px, pz, r] of MAP.pits) { const d = Math.hypot(x - px, z - pz) / r; if (d < 1.45) h = d < 1 ? lerp(-3.6, 0.55, d ** 1.15) + h * d * 0.5 : h + 0.55 * smoothstep(1.45, 1, d); }
    const N = MAP.nest, dn = Math.hypot(x - N.x, z - N.z); if (dn < 9) h = lerp(h, 0.2, smoothstep(9, 6, dn)) + 1.5 * smoothstep(7, 3.4, dn);
    const [tx, tz] = [65, 87], dt = Math.hypot(x - tx, z - tz); if (dt < 7) h = lerp(h, 0.2, smoothstep(7, 5, dt)) + 1.4 * smoothstep(5.5, 3.2, dt);
    // Tanah di bawah pipa dan selang diratakan supaya tidak menembus ke dalamnya.
    const td = this.tubeDist(x, z); if (td < 3.5) h = lerp(-0.35, h, smoothstep(0.2, 3.5, td));
    // Bibir halaman sedikit naik di bawah pagar tanaman.
    h += 2.2 * smoothstep(118, 128, Math.max(Math.abs(x), z - 13));
    return h;
  }
  /** Jarak ke dinding pipa atau selang yang tergeletak di tanah. */
  tubeDist(x, z) { if (z > 34 || (x > -88 && x < 24)) return 99; let d = 99; for (const [a, b, r] of this.lying) d = Math.min(d, Math.hypot(x - a, z - b) - r); return d; }
  addSurfaces() {
    const T = MAP.terrace, S = MAP.step, H = MAP.house, K = MAP.kitchen, bevel = 1.2;
    const slab = (x0, x1, z0, z1, y, open = false) => ({ x0, x1, z0, z1, h: (x, z) => y * clamp01(Math.min(x - x0, x1 - x, z1 - z, open ? 1e9 : z - z0) / bevel) });
    this.surf.push(slab(-T.x, T.x, T.z0 - 2, T.z1, T.y, true), slab(-S.x, S.x, S.z0 - 2, S.z1, S.y, true));
    this.surf.push({ x0: -H.x, x1: H.x, z0: H.back, z1: H.front + 2, h: (x, z) => lerp(T.y, H.floor, clamp01((H.front + 2 - z) / 3)) });
    const t = K.table, r = K.ramp;
    this.surf.push({ x0: t.x - t.w / 2, x1: t.x + t.w / 2, z0: t.z - t.d / 2, z1: t.z + t.d / 2, h: () => t.y });
    this.surf.push({ x0: r.x0, x1: r.x1, z0: r.z - r.w / 2, z1: r.z + r.w / 2, h: (x) => lerp(H.floor, t.y, clamp01((x - r.x0) / (r.x1 - r.x0))) });
    for (const [x, z, rr] of MAP.stones) { const b = this.ground(x, z) + 0.75; this.surf.push({ x0: x - rr, x1: x + rr, z0: z - rr, z1: z + rr, h: (X, Z) => { const d = rr - Math.hypot(X - x, Z - z); return d < 0 ? -99 : b - 0.75 + 0.75 * clamp01(d / 0.9); } }); }
    for (const p of this.pads) this.surf.push({ x0: p.x - p.r, x1: p.x + p.r, z0: p.z - p.r, z1: p.z + p.r, pad: p, h: (X, Z) => (Math.hypot(X - p.x, Z - p.z) < p.r && p.sink < 0.9 ? MAP.pond.level + 0.22 - p.sink * 0.8 : -99) });
  }
  /** Lantai tertinggi yang bisa diinjak dari ketinggian y (meja di atas kepala tidak dihitung). */
  height(x, z, y = 99) {
    if (y < -12) return MAP.nest.chamber.y + 0.02 * Math.hypot(x, z - MAP.nest.chamber.z) ** 1.6;
    let h = this.ground(x, z);
    for (const s of this.surf) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) { const q = s.h(x, z); if (q > h && q <= y + CLIMB) h = q; }
    return h;
  }
  padAt(x, z) { return this.pads.find((p) => p.sink < 0.9 && Math.hypot(x - p.x, z - p.z) < p.r) ?? null; }
  inWater(x, z, y) { return this.pondK(x, z) < 1 && y < MAP.pond.level + 0.05 && this.ground(x, z) < MAP.pond.level - 0.15 && !this.padAt(x, z); }
  normal(x, z, y) { const e = 0.45, a = this.height(x - e, z, y + 0.4), b = this.height(x + e, z, y + 0.4), c = this.height(x, z - e, y + 0.4), d = this.height(x, z + e, y + 0.4), nx = (a - b) / (2 * e), nz = (c - d) / (2 * e), l = Math.hypot(nx, 1, nz); return [nx / l, 1 / l, nz / l]; }
  indoor(x, z) { return Math.abs(x) < MAP.house.x && z < MAP.house.front; }

  // ---------- penghalang ----------
  circle(x, z, r, y0 = -3, y1 = 99) { const c = { x, z, r, y0, y1 }; this.circles.push(c); for (let i = Math.floor((x - r - 2) / CELL); i <= Math.floor((x + r + 2) / CELL); i++) for (let j = Math.floor((z - r - 2) / CELL); j <= Math.floor((z + r + 2) / CELL); j++) { const k = i + ',' + j; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(c); } }
  box(x0, x1, z0, z1, y0, y1) { this.boxes.push({ x0, x1, z0, z1, y0, y1 }); }
  addColliders() {
    const H = MAP.house, K = MAP.kitchen, t = K.table;
    for (const [x, z, r, h] of MAP.rocks) this.circle(x, z, r * 0.9, -3, h);
    this.circle(-22, 119, 5.8, -3, 12); this.circle(MAP.redNest.x, MAP.redNest.z, MAP.redNest.r * 0.8, -3, 9);
    // Pipa dan selang yang tergeletak di tanah. Mulutnya dibiarkan bebas.
    for (const r of this.rails) if (r.kind === 'tube' && r.look !== 'tanah') for (let s = 1.5; s < r.len - 1.5; s += 2) { const { p } = r.at(s); if (p[1] - r.r < this.height(p[0], p[2], p[1]) + 1.6) this.circle(p[0], p[2], r.r, p[1] - r.r - 1, p[1] + r.r); }
    // Dinding rumah dengan celah pintu belakang, lemari, kulkas, kaki meja dan kursi.
    const w = 2, top = H.height;
    this.box(-H.x - w, -H.door, H.front - w, H.front + w, -1, top); this.box(H.door, H.x + w, H.front - w, H.front + w, -1, top);
    this.box(-H.x - w, -H.x, H.back, H.front, -1, top); this.box(H.x, H.x + w, H.back, H.front, -1, top); this.box(-H.x, H.x, H.back - w, H.back, -1, top);
    for (const [x0, x1, z0, z1, h] of K.cabinets) this.box(x0, x1, z0, z1, 0, 4 + h); { const [x0, x1, z0, z1, h] = K.fridge; this.box(x0, x1, z0, z1, 0, 4 + h); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.circle(t.x + sx * (t.w / 2 - 3), t.z + sz * (t.d / 2 - 3), 1.8, 0, t.y - 2);
    for (const [x, z] of K.chairs) for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.circle(x + sx * 5, z + sz * 5, 1, 0, 17);
    // Tanaman besar: letaknya dipakai juga oleh penggambar.
    const R = makeRng(77); this.bushes = []; this.reeds = []; this.pots = [[-60, -27, 4.6], [57, -40, 5.4], [46, -44, 4]];
    for (let i = 0; i < 46; i++) { const side = i % 3, x = side === 0 ? -121 - R() * 5 : side === 1 ? 125 + R() * 4 : (R() * 2 - 1) * 122, z = side === 2 ? 135 + R() * 5 : -46 + R() * 180; if (x > 112 && z > 6 && z < 42) continue; this.bushes.push([x, z, 8 + R() * 6]); }
    for (const b of [[-88, -42, 9], [-108, -40, 10], [84, -44, 9], [104, -42, 10], [-74, -36.5, 0]]) if (b[2]) { this.bushes.push(b); this.circle(b[0], b[1], b[2] * 0.6, -2, 9); }
    for (let i = 0; i < 60; i++) { const a = R() * 6.283, x = MAP.pond.x + Math.cos(a) * 27 * (0.98 + R() * 0.1), z = MAP.pond.z + Math.sin(a) * 18.6 * (0.98 + R() * 0.1); if (Math.abs(z - 46) < 7 || (a > 0.3 && a < 1.5)) continue; this.reeds.push([x, z, 9 + R() * 8, R() * 6]); if (i % 3 === 0) this.circle(x, z, 0.5, -3, 9); }
    for (const [x, z, r] of this.pots) this.circle(x, z, r, 0, 12);
  }
  /** Dorong badan berjari-jari r keluar dari penghalang. */
  collide(p, r) {
    if (p.y < -12) { const c = MAP.nest.chamber, d = Math.hypot(p.x, p.z - c.z), m = c.r - r; if (d > m) { p.x *= m / d; p.z = c.z + ((p.z - c.z) * m) / d; } return false; }
    let hit = false;
    for (const c of this.grid.get(Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL)) ?? []) if (p.y < c.y1 && p.y + 1 > c.y0) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; hit = true; } }
    for (const b of this.boxes) if (p.y < b.y1 && p.y + 1 > b.y0 && p.x > b.x0 - r && p.x < b.x1 + r && p.z > b.z0 - r && p.z < b.z1 + r) {
      const l = p.x - b.x0 + r, q = b.x1 + r - p.x, f = p.z - b.z0 + r, k = b.z1 + r - p.z, m = Math.min(l, q, f, k); hit = true;
      if (m === l) p.x = b.x0 - r; else if (m === q) p.x = b.x1 + r; else if (m === f) p.z = b.z0 - r; else p.z = b.z1 + r;
    }
    const B = MAP.bounds; if (p.x > B.x) p.x = B.x; if (p.x < -B.x) p.x = -B.x; if (p.z > B.zMax) p.z = B.zMax; if (p.z < B.zMin && Math.abs(p.x) > MAP.house.x + 1.9) p.z = B.zMin;
    return hit;
  }
  /** Jalur mana yang paling dekat, untuk nama tempat di layar. */
  placeName(x, z, y) {
    if (y < -12) return 'Sarang Ratu'; if (this.indoor(x, z)) return y > 20 ? 'Meja makan' : 'Dapur'; if (Math.abs(x) < 66 && z < -1) return 'Teras';
    if (z > 86) return Math.hypot(x - 101, z - 95) < 24 ? 'Sarang semut merah' : 'Zona pasir'; if (this.pondK(x, z) < 1.25) return 'Kolam'; if (x < -44) return z > 62 ? 'Rumput semanggi' : 'Taman batu'; if (x > 40) return 'Tepi kolam'; return 'Jalan setapak';
  }
}
