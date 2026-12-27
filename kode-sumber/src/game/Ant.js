import ITEMS from '../data/items.json' with { type: 'json' };
import { clamp, clamp01, damp, dampAngle, lerp, wrapPi } from '../core/math.js';

const WALK = 7.4, RUN = 11.6, GAP = 0.4, KEEP = 190;
/** Huruf tantangan. Tombol gerak dan aksi sengaja tidak dipakai supaya tidak salah tekan. */
export const LETTERS = { all: 'TGHYUJKLZXCVBN', left: 'TGZXCVB', right: 'YUIOPHJKLN' };

/** Semut yang dimainkan: gerak, kantong pipi, jejak untuk pasukan, dan keadaan terjebak. */
export class Ant {
  constructor(game, i, skin) {
    this.game = game; this.i = i; this.skin = skin; this.letters = LETTERS.all;
    const c = game.world.map.nest.chamber; Object.assign(this, { x: i ? 3.2 : 0, z: c.z - 4, y: c.y, vy: 0, h: Math.PI, speed: 0, phase: 0, camYaw: Math.PI, camPitch: 0.3, up: [0, 1, 0], grounded: true });
    this.pocket = []; this.sel = 0; this.trail = []; this.rail = null; this.cargo = null; this.qte = null; this.trap = null; this.mash = null; this.threat = { lv: 0, x: 0, z: 0 }; this.prompt = null;
    this.stam = 1; this.tired = false; this.boost = 0; this.immune = 0; this.disguise = 0; this.stun = 0; this.shake = 0; this.glide = 1.6; this.lookT = 0; this.act = 0; this.hidden = false; this.safe = false; this.wet = 0; this.saved = 0; this.dodged = 0; this.fed = 0; this.sneaks = skin.sneak ? 1 : 0;
    this.pushTrail(true);
  }
  get crew() { return this.game.crew.filter((c) => c.owner === this && c.state === 'ikut'); }
  get free() { return !this.trap && !this.qte && !this.mash && !this.rail && this.immune <= 0 && !this.safe && !this.hidden && this.disguise <= 0 && this.y > -12; }
  get r() { return 0.62 * this.skin.scale; }

  // ---------- jejak ----------
  pushTrail(force) {
    const l = this.trail[this.trail.length - 1]; if (!force && l && Math.hypot(this.x - l.x, this.y - l.y, this.z - l.z) < GAP) return;
    this.trail.push({ x: this.x, y: this.y, z: this.z, u: this.up, h: this.h, rail: !!this.rail, air: !this.grounded }); if (this.trail.length > KEEP) this.trail.shift();
  }
  /** Titik sejauh d di belakang semut, mengikuti jalan yang sudah dilewati. */
  behind(d) { const T = this.trail, f = clamp(T.length - 1 - d / GAP, 0, T.length - 1), i = Math.floor(f), a = T[i], b = T[Math.min(i + 1, T.length - 1)], k = f - i; return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), u: a.u, h: a.h, rail: a.rail }; }
  warp(x, z, y, h = this.h) { this.x = x; this.z = z; this.y = y ?? this.game.world.height(x, z); this.h = this.camYaw = h; this.vy = 0; this.rail = null; this.up = [0, 1, 0]; this.trail = []; this.pushTrail(true); }

  // ---------- kantong ----------
  has(list) { return this.pocket.findIndex((k) => list.includes(k)); }
  take(k) { if (this.pocket.length >= this.skin.pocket) return false; const i = this.pocket.lastIndexOf(k) + 1 || this.pocket.length; if (this.pocket.length && i <= this.sel) this.sel++; this.pocket.splice(i, 0, k); return true; }
  drop(i) { const [k] = this.pocket.splice(i, 1); this.sel = clamp(this.sel, 0, Math.max(0, this.pocket.length - 1)); return k; }
  count(k) { return this.pocket.filter((q) => q === k).length; }

  // ---------- tantangan tombol ----------
  roll(o) { const L = this.letters; let n; do n = L[Math.floor(Math.random() * L.length)]; while (n === o.letter); o.letter = n; let s; do s = Math.floor(Math.random() * 4); while (s === o.sym); o.sym = s; o.spot = Math.random(); return o; }
  /** 1 = tombol benar, -1 = salah, 0 = belum menekan. */
  check(o, c) { const q = c.qte; if (q.hit || q.syms.includes(o.sym) || q.letters.includes(o.letter)) return 1; return q.syms.length || q.letters.some((l) => this.letters.includes(l)) ? -1 : 0; }
  startQte(kind, dur, src, ok, fail) { if (this.qte || this.trap) return; this.qte = this.roll({ kind, dur: dur * (this.game.easy ?? 1), t: 0, ok, fail, src }); this.game.emit('qte', { p: this, kind }); }
  startTrap(kind, src) {
    this.qte = null; this.mash = null; const g = this.game, held = this.cargo; if (held) g.release(held, this);
    this.trap = this.roll({ kind, cargo: held, prog: 0, t: 0, src, symT: 0 }); this.speed = 0; this.vy = 0; g.emit('trap', { p: this, kind });
    if (kind === 'katak' || kind === 'kadal' || kind === 'ayam' || kind === 'belalang') g.scatter(this, 0.3);
  }
  freeTrap(how) {
    const t = this.trap; if (!t) return; this.trap = null; this.immune = 3.2; this.boost = 1.4; const w = this.game.world;
    if (t.kind === 'pasir') { const [x, z, r] = t.src.pit, a = Math.atan2(this.x - x, this.z - z); this.x = x + Math.sin(a) * (r + 1.6); this.z = z + Math.cos(a) * (r + 1.6); this.y = w.height(this.x, this.z); }
    t.src?.released?.(this); this.game.emit('free', { p: this, kind: t.kind, how });
  }
  sense(lv, x, z) { const t = this.threat; if (lv > t.lv || (lv === t.lv && Math.hypot(x - this.x, z - this.z) < Math.hypot(t.x - this.x, t.z - this.z))) { t.lv = lv; t.x = x; t.z = z; } }

  // ---------- gerak ----------
  update(dt, c) {
    const g = this.game, w = g.world; for (const k of ['boost', 'immune', 'disguise', 'stun', 'act']) this[k] = Math.max(0, this[k] - dt); this.shake = damp(this.shake, 0, 5, dt);
    // Kamera: diputar pemain, atau pelan-pelan kembali ke belakang semut.
    this.lookT = Math.abs(c.lookX) + Math.abs(c.lookY) > 0.001 ? 1.6 : Math.max(0, this.lookT - dt); this.camYaw = wrapPi(this.camYaw - c.lookX); this.camPitch = clamp(this.camPitch + c.lookY, -0.12, 1.15);
    if (this.qte) {
      const q = this.qte; q.t += dt; const r = this.check(q, c);
      if (r > 0) { this.qte = null; this.immune = 1.8; this.boost = 1.5; this.stam = Math.min(1, this.stam + 0.4); this.dodged++; g.emit('dodge', { p: this, kind: q.kind }); q.ok?.(); }
      else { if (r < 0) { q.t += 0.3; q.wrong = 0.25; } if (q.t >= q.dur) { this.qte = null; q.fail(); } }
    }
    if (this.trap) return this.struggle(dt, c);
    if (this.rail) this.railMove(dt, c); else this.walk(dt, c, w);
    this.pushTrail();
  }
  struggle(dt, c) {
    const t = this.trap, g = this.game; t.t += dt; t.symT += dt; if (t.symT > 2.2) { t.symT = 0; this.roll(t); }
    const r = this.check(t, c); if (r > 0) { t.prog += 0.055; t.symT = 0; t.good = 0.2; this.roll(t); g.emit('mash', { p: this }); } else if (r < 0) t.prog = Math.max(0, t.prog - 0.02);
    // Sendirian 12 detik, 1 teman 5 detik, 3 teman 2 detik.
    const o = g.partner(this), near = o && !o.trap && Math.hypot(o.x - this.x, o.z - this.z) < 5, n = g.crew.filter((q) => q.owner === this && q.state === 'ikut' && Math.hypot(q.x - this.x, q.z - this.z) < 9).length + (near ? 2 : 0);
    t.help = n; t.partner = near; t.prog += dt / (n >= 3 ? 2 : n === 2 ? 3.4 : n === 1 ? 5 : 12); this.phase += dt * 16; this.speed = 0;
    const cure = this.has(ITEMS.cures[t.kind] ?? []); t.cure = cure >= 0 ? this.pocket[cure] : null; t.bite = !t.cure && t.cargo && !t.cargo.bitten ? t.cargo : null;
    if (c.save && cure >= 0) { const k = this.drop(cure); g.emit('use', { p: this, k }); return this.freeTrap('benda'); }
    if (c.save && t.bite) { t.bite.quality = Math.max(0.4, t.bite.quality - 0.2); t.bite.bites++; g.emit('bite', { p: this }); return this.freeTrap('gigit'); }
    if (t.prog >= 1) { if (near && g.mode === 'balapan' && this.pocket.length && o.take(this.pocket[0])) { this.drop(0); g.toast(o, 'Kamu dapat upah menolong'); } this.freeTrap(n ? 'teman' : 'sendiri'); }
  }
  /** Kecepatan dasar setelah kemampuan semut dan beban. */
  pace(c, dt) {
    const s = this.skin.speed, cargo = this.cargo, moving = Math.hypot(c.mx, c.my) > 0.1; let v = WALK * s;
    const run = c.run && !this.tired && moving && !cargo; this.stam = clamp01(this.stam + (run ? -dt / 5 : dt / 4)); if (this.stam <= 0) this.tired = true; if (this.stam > 0.35) this.tired = false;
    this.running = run; if (run) v = RUN * s; if (this.boost > 0) v = Math.max(v, RUN * s * 1.18);
    // Berapa pun jumlah semutnya, barang selalu bisa dibawa; makin sedikit makin lambat.
    if (cargo) { const k = cargo.str / cargo.need, top = cargo.need > 1 ? clamp((cargo.str - cargo.need) / Math.max(1, cargo.best - cargo.need), 0, 1) * 0.22 : 0; v = 7.6 * lerp(s, 1, 0.5) * (0.13 + 0.87 * Math.min(1, k) ** 1.25 + top) * (this.boost > 0 ? 1.25 : 1); }
    if (this.wet) v *= 0.36; if (this.qte && this.qte.kind === 'pasir') v *= 0.4; if (this.stun > 0) v = 0; return v;
  }
  walk(dt, c, w) {
    const g = this.game, m = Math.min(1, Math.hypot(c.mx, c.my)), top = this.pace(c, dt), tug = this.cargo?.tug || this.mash;
    let target = 0;
    if (m > 0.1 && !tug) {
      const a = Math.atan2(-c.mx, c.my) + this.camYaw, turn = this.cargo && this.cargo.size > 1 ? 3 : 11; this.h = dampAngle(this.h, a, turn, dt); target = top * m;
      if (this.lookT <= 0) this.camYaw = dampAngle(this.camYaw, this.h, (c.my < -0.3 ? 0.25 : 1.1 + Math.abs(c.mx) * 0.9) * (this.cargo ? 1.4 : 1), dt);
    }
    this.speed = damp(this.speed, target, target > this.speed ? 8 : 12, dt); if (this.speed < 0.02) this.speed = 0;
    let vx = Math.sin(this.h) * this.speed, vz = Math.cos(this.h) * this.speed;
    // Pasir corong menyeret ke tengah.
    for (const e of g.pits) { const [x, z, r] = e.pit, d = Math.hypot(this.x - x, this.z - z); if (d < r && this.grounded && this.y < 3) { const k = 5.6 * (1 - d / r) + 1.6; vx += ((x - this.x) / (d + 0.01)) * k; vz += ((z - this.z) / (d + 0.01)) * k; if (Math.random() < dt * 14) g.emit('sand', { x: this.x, y: this.y, z: this.z }); } }
    if (this.push) { vx += this.push[0]; vz += this.push[1]; this.push = [damp(this.push[0], 0, 5, dt), damp(this.push[1], 0, 5, dt)]; if (Math.hypot(...this.push) < 0.1) this.push = null; }
    this.x += vx * dt; this.z += vz * dt; w.collide(this, this.r + (this.cargo && this.cargo.size > 1 ? 0.35 : 0));
    const floor = w.height(this.x, this.z, this.y); this.wet = w.inWater(this.x, this.z, this.y);
    if (this.wet) { this.y = damp(this.y, w.map.pond.level - 0.35, 8, dt); this.vy = 0; this.grounded = true; this.up = [0, 1, 0]; if (Math.random() < dt * 6) g.emit('splash', { x: this.x, z: this.z, s: 0.3 }); }
    else {
      if (this.grounded && c.jumpHit && !this.cargo?.tug && this.stun <= 0 && (!this.cargo || this.cargo.size === 1)) { this.vy = 8.4; this.grounded = false; this.glide = 1.7; g.emit('jump', { p: this }); }
      if (!this.grounded || this.y > floor + 0.55) {
        this.grounded = false; const gl = this.skin.glide && !this.cargo && c.jump && this.vy < 0 && this.glide > 0; this.gliding = gl; if (gl) { this.glide -= dt; this.vy = damp(this.vy, -1.1, 9, dt); } else this.vy -= 24 * dt;
        this.y += this.vy * dt; if (this.y <= floor) { this.y = floor; if (this.vy < -9) g.emit('land', { p: this, v: -this.vy }); this.vy = 0; this.grounded = true; }
      } else { this.y = floor; this.vy = 0; this.gliding = false; }
      if (this.grounded) this.gliding = false;
      const n = this.grounded ? w.normal(this.x, this.z, this.y) : [0, 1, 0], k = 1 - Math.exp(-10 * dt); this.up = this.up.map((v, i) => v + (n[i] - v) * k);
    }
    this.phase += this.speed * dt * 1.75 / this.skin.scale;
    const st = this.speed > 1 && this.grounded && !this.wet; this.stepT = (this.stepT ?? 0) + (st ? this.speed * dt : 0); if (this.stepT > 1.5) { this.stepT = 0; g.emit('step', { p: this }); }
  }
  /** Bergerak di dalam pipa, selang, terowongan, atau di atas pagar. */
  railMove(dt, c) {
    const R = this.rail, r = R.rail, g = this.game; if (R.hop > 0) R.hop -= dt; const m = Math.abs(c.my) > Math.abs(c.mx) * 0.5 ? c.my : 0, top = Math.min(this.pace(c, dt), 12), busy = this.mash || R.block;
    // Menekan maju selalu searah kamera; mundur memutar badan.
    if (!busy && Math.abs(m) > 0.15) { if (m > 0) R.face = R.cam; else if (R.face === R.cam) R.face = -R.cam; R.v = damp(R.v, top * Math.abs(m), 8, dt); } else R.v = damp(R.v, 0, 12, dt);
    if (R.face !== R.cam) { R.turn += dt; if (R.turn > 0.45 && c.my <= 0.1) { R.cam = R.face; R.turn = 0; } } else R.turn = 0;
    let ds = R.v * R.face; const at = r.at(R.s); if (r.id === 'pipa' && at.t[1] * R.face > 0.35) ds *= 0.6; if (R.drift) ds += R.drift;
    if (R.slide) { ds = 24 * R.slide; R.face = R.cam = -R.slide; }
    R.s += ds * dt; this.speed = Math.abs(R.v) || (R.slide ? 14 : 0); this.phase += this.speed * dt * 1.75 / this.skin.scale; this.stepT = (this.stepT ?? 0) + this.speed * dt; if (this.stepT > 1.5) { this.stepT = 0; g.emit('step', { p: this, rail: r.look }); }
    R.lat = damp(R.lat, clamp(-c.mx, -1, 1) * (r.kind === 'tube' ? 0.45 : 0.25), 6, dt);
    if (R.s <= 0 || R.s >= r.len) return g.leaveRail(this, R.s <= 0 ? 0 : 1);
    this.poseRail();
  }
  poseRail() {
    const R = this.rail, r = R.rail, a = r.at(R.s), rad = r.kind === 'tube' ? r.radius(R.s) : 0, f = R.face, T = a.t.map((v) => v * f), U = a.u;
    const S = [U[1] * T[2] - U[2] * T[1], U[2] * T[0] - U[0] * T[2], U[0] * T[1] - U[1] * T[0]], ang = R.lat, dn = rad * 0.93, hop = R.hop > 0 ? Math.sin((R.hop / 0.7) * Math.PI) * 1.4 : 0;
    const up = rad ? U.map((v, i) => v * Math.cos(ang) + S[i] * Math.sin(ang)) : U; this.up = up;
    [this.x, this.y, this.z] = a.p.map((v, i) => v - (rad ? up[i] * (dn - hop) : -U[i] * (0.1 + hop) - S[i] * ang)); this.fwd = T; this.railP = a; this.grounded = true; this.wet = false; this.h = Math.atan2(T[0], T[2]); if (Math.abs(T[1]) < 0.7) this.camYaw = Math.atan2(a.t[0] * R.cam, a.t[2] * R.cam);
  }
}
