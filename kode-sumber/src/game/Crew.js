import { clamp, damp, dampAngle, headingTo } from '../core/math.js';

/** Teman semut: menunggu di tempatnya, ikut berbaris, menggotong, menunggu, atau lari ke pos daun. */
export class Crew {
  constructor(game, camp, k) {
    const a = (k / camp.n) * 6.28 + 0.6, x = camp.at[0] + Math.sin(a) * 1.7, z = camp.at[1] + Math.cos(a) * 1.7;
    Object.assign(this, { game, camp, k, x, z, y: game.world.height(x, z, 9), h: a + 2.4, up: [0, 1, 0], phase: k, amp: 0, owner: null, state: 'kemah', lag: 0, scale: 0.8 + ((k * 7 + camp.n) % 4) * 0.045, post: null });
    if (camp.free === 'hanyut') { this.raft = [camp.at[0] - 9, camp.at[1] - 13]; this.placeRaft(0); }
  }
  placeRaft(t) { const g = this.game; const k = this.camp.prog ?? 0, s = Math.sin(t * 0.5), x = this.raft[0] + s * 0.7 + k * 7, z = this.raft[1] + Math.cos(t * 0.37) * 0.5 + k * 10; this.camp.raftAt = [x, z]; this.x = x + Math.sin(this.k * 2.1) * 1; this.z = z + Math.cos(this.k * 2.1) * 1; this.y = g.world.map.pond.level + 0.3; }
  join(p) { this.owner = p; this.state = 'ikut'; this.post = null; const T = p.trail; let bi = T.length - 1, bd = 1e9; for (let i = T.length - 1; i >= 0; i -= 2) { const d = Math.hypot(T[i].x - this.x, T[i].y - this.y, T[i].z - this.z); if (d < bd) { bd = d; bi = i; } } this.lag = (T.length - 1 - bi) * 0.4; }
  flee(post) { this.state = 'pos'; this.post = post; }
  update(dt, slot) {
    const g = this.game, w = g.world, ox = this.x, oy = this.y, oz = this.z; let tx = this.x, ty = this.y, tz = this.z, th = null, v = 0, rail = false, u = null;
    if (this.state === 'kemah') { if (this.raft && !this.camp.done) this.placeRaft(g.time); this.phase += dt * 1.5; this.amp = damp(this.amp, 0, 6, dt); return; }
    if (this.state === 'pos') { const a = this.k * 2.4 + this.camp.at[0]; tx = this.post[0] + Math.sin(a) * 1.8; tz = this.post[1] + Math.cos(a) * 1.8; v = 17; }
    else if (this.state === 'ikut') {
      const p = this.owner, c = p.cargo && p.cargo.size > 1 ? p.cargo : null, tr = p.trap;
      if (c) { const n = Math.max(1, slot.n), a = (slot.i / n) * 6.283 + 0.4, R = c.rad; const sx = Math.cos(a) * R[0], sz = Math.sin(a) * R[1], s = Math.sin(c.h), k = Math.cos(c.h); tx = c.x + sx * k + sz * s; tz = c.z - sx * s + sz * k; ty = c.y; th = c.h; rail = !!p.rail; u = c.up; v = 15; if (Math.hypot(tx - this.x, tz - this.z) > 7) { this.lag = 0; v = 22; } }
      else if (tr) { const a = (slot.i / Math.max(3, slot.n)) * 6.283, r = tr.kind === 'pasir' ? tr.src.pit[2] * 0.75 : 1.9; tx = p.x + Math.sin(a) * r; tz = p.z + Math.cos(a) * r; ty = p.y; th = headingTo(this, p) + 3.14; v = 15; }
      else { const d = 1.9 + Math.floor(slot.i / 2) * 1.35, side = (slot.i % 2 ? -1 : 1) * (slot.n === 1 ? 0 : 0.8); this.lag = this.lag > d ? Math.max(d, this.lag - dt * 9) : damp(this.lag, d, 5, dt); const q = p.behind(this.lag), s = q.rail ? 0.45 : 1; tx = q.x + Math.cos(q.h) * side * s; tz = q.z - Math.sin(q.h) * side * s; ty = q.y; rail = q.rail; u = q.u; v = Math.max(16, p.speed * 1.5); }
    }
    const dx = tx - this.x, dy = rail ? ty - this.y : 0, dz = tz - this.z, d = Math.hypot(dx, dy, dz);
    if (d > 60 && this.state === 'ikut') { this.x = tx; this.z = tz; this.y = ty; }
    else if (d > 0.05) { const m = Math.min(d * (1 - Math.exp(-9 * dt)), v * dt); this.x += (dx / d) * m; this.y += (dy / d) * m; this.z += (dz / d) * m; }
    if (!rail) { const f = w.height(this.x, this.z, Math.max(this.y, this.state === 'ikut' ? ty : this.y) + 0.3); this.y = w.pondK(this.x, this.z) < 1 && f < w.map.pond.level ? w.map.pond.level - 0.3 : f > this.y - 0.8 ? f : Math.max(f, this.y - 22 * dt); u = w.normal(this.x, this.z, this.y); }
    const sp = Math.hypot(this.x - ox, this.y - oy, this.z - oz) / Math.max(dt, 1e-4); this.speed = sp; this.phase += clamp(sp, 0, 20) * dt * 2; this.amp = damp(this.amp, clamp(sp / 7, 0, 1), 10, dt);
    if (sp > 0.6) this.h = dampAngle(this.h, th ?? Math.atan2(this.x - ox, this.z - oz), 9, dt); else if (th !== null) this.h = dampAngle(this.h, th, 6, dt);
    if (u) { const k = 1 - Math.exp(-9 * dt); this.up = this.up.map((q, i) => q + (u[i] - q) * k); }
    this.fwd = rail && sp > 0.8 ? [(this.x - ox) / (sp * dt), (this.y - oy) / (sp * dt), (this.z - oz) / (sp * dt)] : null;
  }
}
