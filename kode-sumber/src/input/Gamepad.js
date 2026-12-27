import { clamp, clamp01 } from '../core/math.js';
import { layoutOf, rightStick } from './padTable.js';

/** Aksi, nama, dan tombol PS2-nya. Empat yang pertama juga tombol tantangan ✕ ○ □ △. */
export const PAD_ACTIONS = [['act', 'Aksi: ambil, angkat, masuk', '✕'], ['use', 'Pakai atau buang benda', '○'], ['jump', 'Lompat, melayang', '□'], ['whistle', 'Siulan pasukan', '△'], ['next', 'Pilih benda', 'L1 / L2'], ['run', 'Lari', 'R1 / R2'], ['map', 'Peta besar', 'Select'], ['pause', 'Jeda', 'Start']];
const STANDARD = { act: [0], use: [1], jump: [2], whistle: [3], next: [4, 6], run: [5, 7], map: [8], pause: [9], center: [11] };
const fromLayout = (l) => { const [x, o, sq, tr, l1, r1, l2, r2, sel, st, r3] = l, B = (...n) => n.filter((k) => k !== undefined && k >= 0); return { act: B(x), use: B(o), jump: B(sq), whistle: B(tr), next: B(l1, l2), run: B(r1, r2), map: B(sel), pause: B(st), center: B(r3) }; };
const val = (g, b) => (typeof b === 'number' ? (g.buttons[b]?.pressed ? Math.max(g.buttons[b].value, 0.6) : g.buttons[b]?.value ?? 0) : clamp01(((g.axes[b[0]] ?? b[1]) - b[1]) / (b[2] - b[1])));
export const blankPad = () => ({ mx: 0, my: 0, lx: 0, ly: 0, run: false, jump: false, actHeld: false, hit: {}, syms: [], navX: 0, navY: 0, ok: false, back: false });

/** Semua joystick: adaptor PS2, PlayStation, Xbox. Pemetaan per model, atur ulang tombol, sambung/putus, dan getar. */
export class Gamepads {
  constructor(s, onChange, onUse) { this.s = s; this.onChange = onChange; this.onUse = onUse; this.st = new Map(); this.known = new Map(); this.cap = null; this.touched = 0; addEventListener('gamepadconnected', (e) => this.attach(e.gamepad)); addEventListener('gamepaddisconnected', (e) => this.detach(e.gamepad.index)); }
  attach(g) { if (this.known.get(g.index) === g.id) return; this.known.set(g.index, g.id); this.st.set(g.index, { on: {}, active: 0, order: 0, hx: false, hy: false, rest: null }); this.onChange(this.nameOf(g.index), g.index); }
  detach(i) { if (!this.known.delete(i)) return; this.st.delete(i); this.onChange('', i); }
  get blocked() { try { const p = document.featurePolicy; if (p && !p.allowsFeature('gamepad')) return true; navigator.getGamepads(); return false; } catch { return true; } }
  list() { try { return [...(navigator.getGamepads?.() ?? [])].filter((g) => g?.connected && g.buttons.length > 3); } catch { return []; } }
  /** Yang sudah pernah ditekan, urut dari yang pertama. Adaptor dua colokan melaporkan dua joystick walau satu kosong, jadi yang belum ditekan diabaikan. */
  ready() { const o = (g) => this.st.get(g.index)?.order ?? 0; return this.list().filter((g) => o(g) > 0).sort((a, b) => o(a) - o(b)); }
  get(i) { return this.list().find((g) => g.index === i) ?? null; }
  nameOf(i) { const id = this.known.get(i) ?? this.get(i)?.id; return id === undefined ? '' : id.replace(/\s*\(.*\)\s*/g, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || 'Joystick'; }
  conf(g) { return this.s.pads[g.id] ?? {}; }
  map(g) { return { ...(g.mapping === 'standard' ? STANDARD : fromLayout(layoutOf(g.id))), ...this.conf(g).map }; }
  sticks(g) { const c = this.conf(g).look; return c ?? (g.mapping === 'standard' ? [[2, 1], [3, 1]] : rightStick(g.id, g.axes.length).map((a) => [a, 1])); }
  pressing(i) { const g = this.get(i); if (!g) return []; const m = this.map(g); return Object.keys(m).filter((a) => m[a].some((b) => val(g, b) > 0.5)); }
  bind(i, a, b) { const g = this.get(i); if (!g) return; const c = this.conf(g); if (a === 'lookX' || a === 'lookY') { const L = [...this.sticks(g)]; L[a === 'lookX' ? 0 : 1] = b; this.s.pads[g.id] = { ...c, look: L }; } else this.s.pads[g.id] = { ...c, map: { ...c.map, [a]: [b] } }; }
  reset(i) { const g = this.get(i); if (g) delete this.s.pads[g.id]; }
  /** Tunggu satu tombol atau tuas baru, dipakai saat mengatur ulang tombol. */
  capture(i, axis, done) { const g = this.get(i); this.cap = done && g ? { index: i, axis, axes: [...g.axes], armed: false, done } : null; }
  shape(x, y) { const m = Math.hypot(x, y), dz = this.s.deadzone; if (!(m > dz)) return [0, 0]; const k = Math.min(1, (m - dz) / (0.94 - dz)) ** 1.3 / m; return [clamp(x * k, -1, 1), clamp(y * k, -1, 1)]; }
  dpad(g) {
    const on = (i) => (g.buttons[i]?.pressed ? 1 : 0); if (g.mapping !== 'standard') { const [u, d, l, r] = layoutOf(g.id).slice(11); if (u !== undefined && u >= 0) return [on(r) - on(l), on(d) - on(u)]; } if (g.mapping === 'standard' || g.buttons.length >= 16) return [on(15) - on(14), on(13) - on(12)];
    // Hat switch: satu sumbu berisi delapan arah (-1 = atas, searah jarum jam); nilai di luar -1..1 berarti lepas.
    const h = g.axes[9]; if (h === undefined || h < -1.01 || h > 1.01 || g.axes.length < 10) return [0, 0]; const a = Math.round(((h + 1) * 7) / 2) * (Math.PI / 4), q = (v) => (Math.abs(v) < 0.5 ? 0 : Math.sign(v)); return [q(Math.sin(a)), q(-Math.cos(a))];
  }
  sample() {
    const out = new Map(), L = this.list(); for (const i of [...this.known.keys()]) if (!L.some((g) => g.index === i)) this.detach(i);
    for (const g of L) {
      if (!this.st.has(g.index)) this.attach(g); const o = blankPad(), s = this.st.get(g.index); out.set(g.index, o); if (!s.order) { if (!g.buttons.some((q) => q.pressed)) continue; s.order = ++this.touched; }
      if (this.cap?.index === g.index) { this.capturing(g, this.cap); s.active = performance.now(); for (const [a] of PAD_ACTIONS) s.on[a] = true; continue; }
      const m = this.map(g), v = (a) => Math.max(0, ...(m[a] ?? []).map((b) => val(g, b))), hit = (a) => { const q = v(a), was = !!s.on[a], now = was ? q > 0.3 : q > 0.5; s.on[a] = now; return now && !was; };
      for (const a of ['act', 'use', 'jump', 'whistle', 'next', 'map', 'pause', 'center']) o.hit[a] = hit(a); ['act', 'use', 'jump', 'whistle'].forEach((a, i) => { if (o.hit[a]) o.syms.push(i); });
      const [x, y] = this.shape(g.axes[0] ?? 0, g.axes[1] ?? 0), [dx, dy] = this.dpad(g), [rx, ry] = this.sticks(g), ax = ([a, q]) => { const z = g.axes[a] ?? 0; return Math.abs(z) > 1.01 ? 0 : z * q; }, [lx, ly] = this.shape(ax(rx), ax(ry));
      o.mx = dx || x; o.my = -(dy || y); o.lx = lx; o.ly = ly; o.run = v('run') > 0.4; o.jump = v('jump') > 0.4; o.actHeld = v('act') > 0.4; const fx = Math.abs(o.mx) > 0.55, fy = Math.abs(o.my) > 0.55; o.navX = fx && !s.hx ? Math.sign(o.mx) : 0; o.navY = fy && !s.hy ? -Math.sign(o.my) : 0; s.hx = fx; s.hy = fy; o.ok = o.hit.act; o.back = o.hit.use;
      if (Math.abs(o.mx) + Math.abs(o.my) > 0.3 || g.buttons.some((q) => q.pressed)) { s.active = performance.now(); this.onUse(g.index); }
    } return out;
  }
  capturing(g, c) {
    const loose = (v, i) => i < 2 || (Math.abs(v - (c.axes[i] ?? 0)) < 0.3 && v < 0.7) || Math.abs(v) < 0.3 || v < -0.7 || v > 1.1, b = c.axis ? -1 : g.buttons.findIndex((q) => q.pressed || q.value > 0.6), a = g.axes.findIndex((q, i) => i > 1 && (!c.axis || i !== 9) && Math.abs(q) < 1.05 && Math.abs(q - (c.axes[i] ?? 0)) > 0.6);
    if (!c.armed) { if (!g.buttons.some((q) => q.pressed) && g.axes.every(loose)) { c.armed = true; c.axes = [...g.axes]; } return; } if (b < 0 && a < 0) return; this.cap = null; c.done(c.axis ? [a, Math.sign(g.axes[a] - c.axes[a])] : b >= 0 ? b : [a, Math.round(c.axes[a] * 100) / 100, Math.sign(g.axes[a] - c.axes[a])]);
  }
  rumble(i, strong, weak, ms) { if (!this.s.rumble) return; try { void this.get(i)?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {}); } catch { /* tidak didukung */ } }
}
