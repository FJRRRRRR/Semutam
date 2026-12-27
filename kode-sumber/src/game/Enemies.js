import { clamp, damp, dampAngle, headingTo, lerp } from '../core/math.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Perilaku bersama: jarak pandang ikut kemampuan semut, dan istirahat setelah menyerang. */
class Enemy {
  constructor(g, x, z) { this.g = g; this.x = x; this.z = z; this.y = g.world.height(x, z, 9); this.h = 0; this.cd = 0; this.t = Math.random() * 9; this.anim = 0; }
  see(p, r) { return r * (p.skin.stealth ?? 1) * (p.cargo && p.cargo.size > 1 ? 1.1 : 1); }
  warn(p, r) { return this.see(p, r) * (this.g.crew.some((c) => c.owner === p && c.camp.skill === 'intai') ? 1.4 : 1); }
  /** Peringatan insting: kuning kalau dekat, merah kalau segera diserang. */
  feel(p, near, hot) { if (!p.free) return; const d = D(p, this); if (d < this.warn(p, near)) p.sense(d < hot ? 2 : 1, this.x, this.z); }
}

/** Undur-undur: pasir berbentuk corong yang longsor ke tengah. */
export class Antlion extends Enemy {
  constructor(g, pit) { super(g, pit[0], pit[1]); this.type = 'undur'; this.pit = pit; this.y = g.world.ground(pit[0], pit[1]); this.snap = 0; }
  update(dt) {
    this.t += dt; this.snap = Math.max(0, this.snap - dt * 0.6); const [x, z, r] = this.pit;
    for (const p of this.g.ants) { const d = Math.hypot(p.x - x, p.z - z); if (p.y > 3 || p.rail || p.trap) { if (p.trap?.src === this) this.snap = Math.max(this.snap, 0.4 + 0.4 * Math.sin(this.t * 9)); continue; }
      if (p.immune <= 0 && !p.qte && d < r + 5) p.sense(d < r ? 2 : 1, x, z);
      if (d < r * 0.52 && p.grounded && p.immune <= 0 && !p.qte && !p.mash) { this.snap = 1; p.startQte('pasir', 1.35, this, () => { const a = Math.atan2(p.x - x, p.z - z); p.push = [Math.sin(a) * 30, Math.cos(a) * 30]; p.vy = 7; p.grounded = false; }, () => { p.x = x + (p.x - x) * 0.4; p.z = z + (p.z - z) * 0.4; p.y = this.g.world.ground(p.x, p.z); p.startTrap('pasir', this); }); } }
  }
}

/** Sarang laba-laba: diam dan lengket. Putus sebentar setelah dilewati. */
export class Web extends Enemy {
  constructor(g, [x, z, r, a]) { super(g, x, z); this.type = 'jaring'; this.r = r; this.a = a; this.broken = 0; this.wob = 0; }
  update(dt) {
    this.t += dt; this.wob = Math.max(0, this.wob - dt); if (this.broken > 0) { this.broken -= dt; return; }
    const s = Math.sin(this.a), c = Math.cos(this.a);
    for (const p of this.g.ants) { if (p.rail || p.trap || p.y > this.y + this.r * 1.7) continue; const dx = p.x - this.x, dz = p.z - this.z, along = dx * c - dz * s, off = dx * s + dz * c, d = Math.hypot(dx, dz);
      if (p.immune <= 0 && !p.qte && d < this.warn(p, 9)) p.sense(d < 4 ? 2 : 1, this.x, this.z);
      if (Math.abs(off) < 0.8 && Math.abs(along) < this.r && !p.qte && p.immune <= 0 && !p.mash) { this.wob = 1; p.speed = 0; p.startQte('jaring', 1.25, this, () => { const q = Math.sign(off) || 1; p.push = [s * q * 22, c * q * 22]; }, () => p.startTrap('jaring', this)); } }
  }
  released() { this.broken = 28; }
}

/** Belalang sembah: menyamar di rumput, lalu menyambar yang terlalu dekat. */
export class Mantis extends Enemy {
  constructor(g, [x, z]) { super(g, x, z); this.type = 'belalang'; this.strike = 0; this.rise = 0; this.h = 2.4; }
  update(dt) {
    this.t += dt; this.cd -= dt; this.strike = Math.max(0, this.strike - dt * 1.4); let near = null, nd = 1e9;
    for (const p of this.g.ants) { if (p.trap?.src === this) { this.strike = 0.8; near = p; nd = 0; } if (!p.free) continue; const d = D(p, this); this.feel(p, 17, 10); if (d < nd) { nd = d; near = p; } }
    this.rise = damp(this.rise, nd < 14 ? 1 : 0, 4, dt); if (near && nd < 18) this.h = dampAngle(this.h, headingTo(this, near), 4, dt);
    if (near?.free && this.cd <= 0 && nd < this.see(near, 8.2)) { const p = near; this.cd = 5; this.g.emit('hiss', { x: this.x, z: this.z }); p.startQte('belalang', 1.15, this, () => { this.strike = 1; const a = headingTo(this, p); p.push = [Math.sin(a) * 34, Math.cos(a) * 34]; }, () => { this.strike = 1; p.startTrap('belalang', this); }); }
  }
  released(p) { this.cd = 7; const a = headingTo(this, p); p.push = [Math.sin(a) * 40, Math.cos(a) * 40]; }
}

/** Kadal: berpatroli di taman batu dan mengejar cepat. Kalah oleh tempat sembunyi. */
export class Lizard extends Enemy {
  constructor(g, path) { super(g, path[0][0], path[0][1]); this.type = 'kadal'; this.path = path; this.i = 1; this.prey = null; this.v = 0; this.bite = 0; this.rest = 0; this.wag = 0; }
  update(dt) {
    this.t += dt; this.cd -= dt; this.rest -= dt; this.bite = Math.max(0, this.bite - dt * 1.5); const G = this.g;
    if (G.ants.some((p) => p.trap?.src === this)) { this.v = 0; this.bite = 0.6; return; }
    for (const p of G.ants) this.feel(p, 27, 13);
    if (this.prey && (!this.prey.free || D(this, this.prey) > 44 || this.prey.x > 20 || this.prey.z > 88 || this.prey.z < -4)) { this.prey = null; this.rest = 1.6; }
    if (!this.prey && this.cd <= 0) for (const p of G.ants) if (p.free && p.x < 12 && D(p, this) < this.see(p, 23)) { this.prey = p; G.emit('hiss', { x: this.x, z: this.z }); break; }
    let tx, tz, v; if (this.prey) { tx = this.prey.x; tz = this.prey.z; v = 12.4; } else { const q = this.path[this.i]; tx = q[0]; tz = q[1]; v = this.rest > 0 ? 0 : 5.2; if (Math.hypot(tx - this.x, tz - this.z) < 3) { this.i = (this.i + 1) % this.path.length; this.rest = 1.2 + Math.random() * 2; } }
    this.h = dampAngle(this.h, Math.atan2(tx - this.x, tz - this.z), this.prey ? 3.4 : 2, dt); this.v = damp(this.v, v, 4, dt); this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt;
    G.world.collide(this, 1.4); this.y = damp(this.y, G.world.height(this.x, this.z, 3), 10, dt); this.wag += this.v * dt;
    const p = this.prey; if (p && D(this, p) < 5.2 && p.free) { this.cd = 6; this.prey = null; this.rest = 2.5; p.startQte('kadal', 1.05, this, () => { this.bite = 1; const a = this.h + 1.4; p.push = [Math.sin(a) * 26, Math.cos(a) * 26]; }, () => { this.bite = 1; p.startTrap('kadal', this); }); }
  }
  released(p) { this.cd = 9; this.rest = 3; const a = headingTo(this, p); p.push = [Math.sin(a) * 34, Math.cos(a) * 34]; }
}

/** Katak: bayangan lidah muncul dulu, lalu menyambar. */
export class Frog extends Enemy {
  constructor(g, [x, z]) { super(g, x, z); this.type = 'katak'; this.y = 0.7; this.cd = 3; this.mark = null; this.tongue = null; this.puff = 0; }
  update(dt) {
    this.t += dt; this.cd -= dt; const G = this.g; for (const p of G.ants) this.feel(p, 31, 14);
    if (this.tongue) { this.tongue.t += dt * 3.2; if (this.tongue.t > 1 && !G.ants.some((p) => p.trap?.src === this)) this.tongue = null; else this.tongue && (this.tongue.t = Math.min(this.tongue.t, this.tongue.hold ? 0.5 : 1.01)); }
    if (this.mark) {
      const m = this.mark; m.t += dt; if (m.t >= m.dur) { const p = m.p; this.mark = null; this.tongue = { x: m.x, z: m.z, y: G.world.height(m.x, m.z, 3), t: 0 }; G.emit('tongue', { x: m.x, z: m.z });
        if (p.qte?.src === this) { const q = p.qte; p.qte = null; if (D(p, m) < 2.7) q.fail(); else { p.immune = 1.5; p.dodged++; G.emit('dodge', { p, kind: 'katak' }); } } }
      return;
    }
    if (this.cd <= 0) { let b = null, bd = 1e9; for (const p of G.ants) { const d = D(p, this); if (p.free && p.x > 14 && p.z > 4 && d < this.see(p, p.wet ? 34 : 28) && d < bd) { bd = d; b = p; } }
      if (b) { this.cd = 6.5; this.h = headingTo(this, b); const lead = 0.35, m = (this.mark = { x: b.x + Math.sin(b.h) * b.speed * lead, z: b.z + Math.cos(b.h) * b.speed * lead, r: 2.7, t: 0, dur: 1.45, p: b }); G.emit('croak', { x: this.x, z: this.z });
        b.startQte('katak', 3, this, () => { this.mark = m; const s = Math.random() < 0.5 ? 1 : -1, a = b.h + s * 1.57; b.push = [Math.sin(a) * 26, Math.cos(a) * 26]; }, () => { this.tongue = { x: b.x, z: b.z, y: b.y, t: 0, hold: true }; b.startTrap('katak', this); }); } }
  }
  released() { this.cd = 8; if (this.tongue) this.tongue.hold = false; }
}

/** Bos ayam: mematuk teras sampai tanahnya bergetar, dan gampang teralih oleh remah. */
export class Rooster extends Enemy {
  constructor(g, [x, z]) { super(g, x, z); this.type = 'ayam'; this.home = [x, z]; this.y = 3; this.state = 'jalan'; this.st = 0; this.mark = null; this.pecks = 0; this.v = 0; this.peck = 0; this.goal = [x - 20, z]; this.h = -1.2; this.stride = 0; }
  on(p) { return p.free && Math.abs(p.x) < 62 && p.z < 3 && p.z > -47.5; }
  update(dt) {
    this.t += dt; this.cd -= dt; this.st += dt; this.peck = Math.max(0, this.peck - dt * 2.2); const G = this.g; for (const p of G.ants) if (p.z < 10) this.feel(p, 40, 15);
    let v = 0, tx = null, tz = null; const bait = G.baits.find((b) => Math.abs(b.x) < 64 && b.z < 2 && b.z > -48);
    if (this.mark) {
      const m = this.mark; m.t += dt; this.h = dampAngle(this.h, headingTo(this, m), 6, dt);
      if (m.t >= m.dur) { this.mark = null; this.peck = 1; this.pecks++; this.cd = this.pecks % 3 === 0 ? 5.5 : 2.1; G.emit('peck', { x: m.x, z: m.z });
        for (const p of G.ants) { const d = D(p, m); if (p.y < 6 && d < 26 && !p.rail) p.shake = Math.max(p.shake, 1 - d / 28); if (p.qte?.src === this) { const q = p.qte; p.qte = null; if (d < m.r) q.fail(); else { p.immune = 1.2; p.dodged++; p.boost = 1; G.emit('dodge', { p, kind: 'ayam' }); } } else if (d < m.r && this.on(p)) p.startTrap('ayam', this); } }
      this.v = damp(this.v, 0, 8, dt); return;
    }
    if (bait) { tx = bait.x; tz = bait.z; v = 9; if (D(this, bait) < 8) { v = 0; bait.eat = true; this.peck = 0.5 + 0.5 * Math.abs(Math.sin(this.t * 6)); } }
    else if (this.cd > 0 && this.pecks % 3 === 0 && this.pecks) v = 0; // mengais sebentar, saat yang tepat untuk lari
    else {
      let b = null, bd = 1e9; for (const p of G.ants) if (this.on(p)) { const d = D(p, this); if (d < this.see(p, 48) && d < bd) { b = p; bd = d; } }
      if (b) { tx = b.x; tz = b.z; v = bd > 11 ? 7.4 : 0; if (bd < 13.5 && this.cd <= 0) { const lead = 0.5, slow = b.cargo ? 0.5 : 1; this.mark = { x: clamp(b.x + Math.sin(b.h) * b.speed * lead * slow, -61, 61), z: clamp(b.z + Math.cos(b.h) * b.speed * lead * slow, -46, 1), r: 3.6, t: 0, dur: 1.35 }; G.emit('cluck', { x: this.x, z: this.z }); b.startQte('ayam', 3, this, () => { const a = headingTo(this, b) + (Math.random() < 0.5 ? 1 : -1); if (!b.cargo || b.cargo.size < 2) b.push = [Math.sin(a) * 30, Math.cos(a) * 30]; }, () => b.startTrap('ayam', this)); } }
      else { tx = this.goal[0]; tz = this.goal[1]; v = 3.6; if (Math.hypot(tx - this.x, tz - this.z) < 4 || this.st > 14) { this.st = 0; this.goal = [lerp(-46, 46, Math.random()), lerp(-38, -10, Math.random())]; } }
    }
    if (tx !== null) this.h = dampAngle(this.h, Math.atan2(tx - this.x, tz - this.z), 2.6, dt); this.v = damp(this.v, v, 5, dt);
    this.x = clamp(this.x + Math.sin(this.h) * this.v * dt, -56, 56); this.z = clamp(this.z + Math.cos(this.h) * this.v * dt, -41, -8); const s0 = Math.floor(this.stride); this.stride += this.v * dt * 0.24; if (Math.floor(this.stride) !== s0) G.emit('stomp', { x: this.x, z: this.z });
  }
  released() { this.cd = Math.max(this.cd, 4); }
}

/** Regu semut merah besar: merebut barang, atau mencuri isi kantong. */
export class RedSquad extends Enemy {
  constructor(g, path) { super(g, path[0][0], path[0][1]); this.type = 'merah'; this.path = path; this.i = 1; this.v = 0; this.state = 'patroli'; this.prey = null; this.cargo = null; this.ants = [0, 1, 2].map((k) => ({ x: this.x + k, z: this.z, y: this.y, h: 0, phase: k, amp: 0, up: [0, 1, 0], k })); }
  update(dt) {
    this.t += dt; this.cd -= dt; const G = this.g, w = G.world, nest = w.map.redNest; let tx, tz, v = 5;
    for (const p of G.ants) if (this.state !== 'kabur') this.feel(p, 24, 11);
    const bait = G.baits.find((b) => D(b, this) < 26);
    if (this.state === 'tarik') { const c = this.cargo; if (!c?.tug) { this.state = 'patroli'; } else { this.v = 0; this.ants.forEach((a, k) => { const q = c.h + 3.14 + (k - 1) * 0.7, R = c.rad[1] + 1.3; this.place(a, c.x + Math.sin(q) * R, c.z + Math.cos(q) * R, dt, 14, Math.atan2(c.x - a.x, c.z - a.z)); a.amp = 1; a.phase += dt * 14; }); return; } }
    if (this.state === 'bawa') { const c = this.cargo; if (!c || c.carriers.length || c.done) { this.state = 'patroli'; this.cargo = null; } else { const d = Math.hypot(nest.x - c.x, nest.z - c.z); if (d > 13 && c.stolen > 0) { c.stolen -= dt; const h = Math.atan2(nest.x - c.x, nest.z - c.z), P = { x: c.x + Math.sin(h) * 3.4 * dt, z: c.z + Math.cos(h) * 3.4 * dt, y: c.y }; w.collide(P, 2); c.x = P.x; c.z = P.z; c.h = h; c.y = w.height(c.x, c.z, 4); this.x = c.x; this.z = c.z; this.ants.forEach((a, k) => { const q = h + (k - 1) * 1.1; this.place(a, c.x + Math.sin(q) * (c.rad[1] + 1), c.z + Math.cos(q) * (c.rad[1] + 1), dt, 9); }); return; } this.state = 'kabur'; this.cd = 14; this.cargo = null; c.taken = false; } }
    if (this.state === 'kabur') { tx = nest.x - 10; tz = nest.z - 8; v = 12; if (this.cd <= 0) this.state = 'patroli'; }
    else if (bait) { tx = bait.x; tz = bait.z; v = 8; if (D(this, bait) < 2) { bait.eat = true; v = 0; } }
    else {
      if (this.prey && (!this.prey.free || D(this.prey, this) > 38 || this.prey.z < -4 || this.prey.x < 14)) this.prey = null;
      if (!this.prey && this.cd <= 0) for (const p of G.ants) if (p.free && p.z > -4 && p.x > 16 && (p.cargo || p.pocket.length) && D(p, this) < this.see(p, p.skin.smell ? 27 : 18)) { this.prey = p; G.emit('hiss', { x: this.x, z: this.z }); break; }
      const loose = G.cargos.find((c) => c.touched && !c.wait && !c.carriers.length && !c.taken && !c.done && c.immune <= 0 && !w.indoor(c.x, c.z) && D(c, this) < 16 && !G.ants.some((p) => D(p, c) < 14));
      if (this.prey) { tx = this.prey.x; tz = this.prey.z; v = this.prey.cargo ? 10.5 : 9.2; }
      else if (loose) { tx = loose.x; tz = loose.z; v = 9; if (D(this, loose) < 3 + loose.rad[1]) { loose.taken = true; loose.stolen = 6; this.cargo = loose; this.state = 'bawa'; } }
      else { [tx, tz] = this.path[this.i]; if (Math.hypot(tx - this.x, tz - this.z) < 3) this.i = (this.i + 1) % this.path.length; }
      const p = this.prey; if (p && p.free && D(p, this) < (p.cargo ? 3.4 + p.cargo.rad[1] : 3)) { this.prey = null;
        if (p.cargo) { this.state = 'tarik'; this.cargo = p.cargo; G.startTug(p.cargo, this); return; }
        this.cd = 7; p.startQte('merah', 1.2, this, () => { this.state = 'kabur'; this.cd = 5; }, () => { const k = p.pocket.length ? p.drop(Math.floor(Math.random() * p.pocket.length)) : null; p.stun = 0.8; p.immune = 4; this.state = 'kabur'; this.cd = 9; G.scatter(p, 0.25); G.emit('steal', { p, k }); }); }
    }
    this.h = dampAngle(this.h, Math.atan2(tx - this.x, tz - this.z), 5, dt); this.v = damp(this.v, v, 5, dt); this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt; w.collide(this, 1); this.y = w.height(this.x, this.z, 3);
    this.ants.forEach((a, k) => { const back = k ? 2.2 : 0, s = (k === 1 ? -1 : k === 2 ? 1 : 0) * 1.5; this.place(a, this.x - Math.sin(this.h) * back + Math.cos(this.h) * s, this.z - Math.cos(this.h) * back - Math.sin(this.h) * s, dt, this.v + 6); });
  }
  place(a, tx, tz, dt, v, h) { const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), m = Math.min(d * (1 - Math.exp(-10 * dt)), v * dt); if (d > 0.02) { a.x += (dx / d) * m; a.z += (dz / d) * m; } const w = this.g.world; a.y = Math.max(w.height(a.x, a.z, 3), w.pondK(a.x, a.z) < 1 ? -0.8 : -9); a.up = w.normal(a.x, a.z, a.y); const sp = m / Math.max(dt, 1e-4); a.phase += sp * dt * 1.5; a.amp = damp(a.amp, Math.min(1, sp / 6), 10, dt); if (h !== undefined) a.h = dampAngle(a.h, h, 9, dt); else if (sp > 0.5) a.h = dampAngle(a.h, Math.atan2(dx, dz), 9, dt); }
}
