import { clamp } from '../core/math.js';
import { isTouch } from '../core/settings.js';
import { noInput } from '../game/Game.js';
import { Gamepads } from './Gamepad.js';

const K = {
  left: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], run: ['ShiftLeft'], act: ['KeyE'], jump: ['Space'], use: ['KeyF'], next: ['KeyQ'], whistle: ['KeyR'] },
  right: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], run: ['ShiftRight'], act: ['Enter', 'NumpadEnter'], jump: ['Slash', 'Numpad0'], use: ['Period', 'Numpad1'], next: ['Semicolon', 'Numpad3'], whistle: ['Comma', 'Numpad2'] },
}; K.all = Object.fromEntries(Object.keys(K.left).map((a) => [a, [...K.left[a], ...K.right[a]]]));
const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'Tab', 'Quote']);
/** Nama tombol yang ditampilkan di petunjuk. */
export const KEYNAME = { left: { act: 'E', jump: 'Spasi', use: 'F', next: 'Q', whistle: 'R', run: 'Shift' }, right: { act: 'Enter', jump: '/', use: '.', next: ';', whistle: ',', run: 'Shift ➝' }, pad: { act: '✕', jump: '□', use: '○', next: 'L1', whistle: '△', run: 'R1' }, touch: { act: 'Aksi', jump: 'Lompat', use: 'Pakai', next: '', whistle: 'Siul', run: 'Lari' } }; KEYNAME.all = KEYNAME.left;

/** Menggabungkan semua alat ke satu bentuk kontrol, atau membaginya untuk dua pemain. */
export class Input {
  constructor(s, canvas) {
    this.s = s; this.device = isTouch() ? 'touch' : 'keys'; this.down = new Set(); this.pressed = new Set(); this.drag = [0, 0]; this.slots = []; this.active = false; this.onPad = () => {}; this.onDevice = () => {}; this.pads = new Gamepads(s, (n, i) => this.onPad(n, i), () => this.use('pad'));
    addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement && e.target.type === 'text') return; if (BLOCK.has(e.code) && (this.active || e.code !== 'Tab')) e.preventDefault(); if (!e.repeat) this.pressed.add(e.code); this.down.add(e.code); this.use('keys'); }); addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => this.down.clear());
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.use('touch'); }, true); let id = -1, x = 0, y = 0; canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; id = e.pointerId; x = e.clientX; y = e.clientY; canvas.setPointerCapture(id); }); canvas.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; this.drag[0] += (e.clientX - x) * 0.0052; this.drag[1] += (e.clientY - y) * 0.004; x = e.clientX; y = e.clientY; }); const end = () => (id = -1); canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); this.buildTouch();
  }
  use(d) { if (d !== this.device) { this.device = d; this.onDevice(d); } }

  // ---------- pembagian alat ----------
  /** Dua joystick: satu-satu. Satu joystick: pemain 2 yang memegangnya, pemain 1 memakai keyboard. Tanpa joystick: keyboard dibagi dua. */
  assign(two) {
    if (!two) return (this.slots = []); const P = this.pads.ready().map((g) => g.index), out = [null, null], used = new Set(), W = this.s.dev; W.forEach((w, i) => { if (w === 'left' || w === 'right') out[i] = { kind: 'keys', set: w }; else if (w !== 'auto') { const g = P[w === 'pad1' ? 0 : 1]; if (g !== undefined && !used.has(g)) { used.add(g); out[i] = { kind: 'pad', index: g }; } } });
    const free = P.filter((g) => !used.has(g)); if (!out[0] && !out[1] && free.length >= 2) { out[0] = { kind: 'pad', index: free[0] }; out[1] = { kind: 'pad', index: free[1] }; } for (const i of [1, 0]) if (!out[i] && W[i] === 'auto' && free.some((g) => !out.some((o) => o?.index === g))) out[i] = { kind: 'pad', index: free.find((g) => !out.some((o) => o?.index === g)) };
    const none = [0, 1].filter((i) => !out[i]); for (const i of none) { const o = out[1 - i]; out[i] = { kind: 'keys', set: none.length === 2 ? (i ? 'right' : 'left') : o?.kind === 'keys' ? (o.set === 'left' ? 'right' : 'left') : 'all' }; } return (this.slots = out);
  }
  lost() { return this.slots.findIndex((q) => q.kind === 'pad' && !this.pads.get(q.index)); }
  rescue() { for (const q of this.slots) if (q.kind === 'pad' && !this.pads.get(q.index)) { const f = this.pads.ready().find((g) => !this.slots.some((o) => o.kind === 'pad' && o.index === g.index)); if (f) q.index = f.index; } }
  name(q) { return q.kind === 'pad' ? this.pads.nameOf(q.index) || 'Joystick' : { left: 'Keyboard kiri', right: 'Keyboard kanan', all: 'Keyboard' }[q.set]; }
  /** Jenis petunjuk tombol untuk pemain i. */
  hint(i) { const q = this.slots[i]; return q ? (q.kind === 'pad' ? 'pad' : q.set) : this.device === 'pad' ? 'pad' : this.device === 'touch' ? 'touch' : 'all'; }

  // ---------- baca tiap frame ----------
  keys(set) { const c = noInput(), M = K[set], d = (a) => M[a].some((k) => this.down.has(k)), p = (a) => M[a].some((k) => this.pressed.has(k)); c.mx = (d('right') ? 1 : 0) - (d('left') ? 1 : 0); c.my = (d('up') ? 1 : 0) - (d('down') ? 1 : 0); c.run = d('run'); c.jump = d('jump'); c.jumpHit = p('jump'); c.act = p('act'); c.actHeld = d('act'); c.use = c.save = p('use'); c.next = p('next'); c.whistle = p('whistle'); for (const k of this.pressed) if (/^Key[A-Z]$/.test(k)) c.qte.letters.push(k[3]); return c; }
  pad(o, dt) { const c = noInput(); if (!o) return c; const L = this.s.look * dt; c.mx = o.mx; c.my = o.my; c.lookX = o.lx * 2.7 * L; c.lookY = o.ly * 1.7 * L * (this.s.invert ? -1 : 1); c.run = o.run; c.jump = o.jump; c.jumpHit = !!o.hit.jump; c.act = !!o.hit.act; c.actHeld = o.actHeld; c.use = !!o.hit.use; c.next = c.save = !!o.hit.next; // saat terjebak ○ bisa jadi tombol tantangan, jadi benda dipakai lewat L1
    c.whistle = !!o.hit.whistle; c.qte.syms = o.syms; return c; }
  merge(a, b) { for (const k of ['mx', 'my', 'lookX', 'lookY']) if (Math.abs(b[k]) > Math.abs(a[k])) a[k] = b[k]; for (const k of ['run', 'jump', 'jumpHit', 'act', 'actHeld', 'use', 'next', 'whistle', 'save']) a[k] ||= b[k]; a.qte.syms.push(...b.qte.syms); a.qte.letters.push(...b.qte.letters); a.qte.hit ||= b.qte.hit; return a; }
  poll(dt) {
    const P = this.pads.sample(), key = (...k) => k.some((c) => this.pressed.has(c)), all = [...P.values()], arrow = (a, b) => (key(b) ? 1 : 0) - (key(a) ? 1 : 0), D = this.drag; this.drag = [0, 0];
    const nav = { x: arrow('ArrowLeft', 'ArrowRight') || arrow('KeyA', 'KeyD') || all.find((o) => o.navX)?.navX || 0, y: arrow('ArrowUp', 'ArrowDown') || arrow('KeyW', 'KeyS') || all.find((o) => o.navY)?.navY || 0, ok: key('Enter', 'NumpadEnter', 'Space') || all.some((o) => o.ok), back: key('Escape', 'Backspace') || all.some((o) => o.back), pause: key('Escape') || all.some((o) => o.hit.pause), map: key('Tab', 'KeyM') || all.some((o) => o.hit.map), pad: all.some((o) => o.ok) };
    let players; if (this.slots.length) players = this.slots.map((q) => (q.kind === 'pad' ? this.pad(P.get(q.index), dt) : this.keys(q.set))); else { const c = this.keys('all'); for (const o of all) this.merge(c, this.pad(o, dt)); this.merge(c, this.touchState()); players = [c]; }
    if (players[0] && (D[0] || D[1])) { const i = this.slots.findIndex((q) => q.kind === 'keys'), c = players[Math.max(0, i)]; c.lookX += D[0] * this.s.look; c.lookY += D[1] * this.s.look * (this.s.invert ? -1 : 1); } this.pressed.clear(); return { nav, players };
  }

  // ---------- layar sentuh ----------
  buildTouch() {
    const r = (this.root = document.createElement('div')); r.className = 'touch'; const B = [['act', 'Aksi', 'M12 3v11M7 8l5-5 5 5M4 21h16'], ['jump', 'Lompat', 'M12 20V6M6 12l6-7 6 7'], ['run', 'Lari', 'M4 6l7 6-7 6M13 6l7 6-7 6'], ['use', 'Pakai', 'M5 9h14l-2 11H7zM9 9a3 3 0 0 1 6 0'], ['whistle', 'Siul', 'M4 12h9l3-4v8l-3-4M19 8c2 2 2 6 0 8']]; r.innerHTML = `<div class="look"></div><div class="stick-zone"><div class="stick"><i></i></div></div><div class="tpads">${B.map(([k, t, d]) => `<div class="tpad t-${k}" data-k="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${t}</span></div>`).join('')}</div>`; this.T = { x: 0, y: 0, held: new Map(), hits: new Set(), qte: false, look: [0, 0] }; const T = this.T, zone = r.querySelector('.stick-zone'), st = r.querySelector('.stick'), kn = st.firstChild; let id = -1, ox = 0, oy = 0;
    const move = (e) => { const R = 54; let dx = (e.clientX - ox) / R, dy = (e.clientY - oy) / R; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } T.x = dx; T.y = dy; kn.style.transform = `translate(${dx * R}px,${dy * R}px)`; }; zone.addEventListener('pointerdown', (e) => { if (id >= 0) return; id = e.pointerId; try { zone.setPointerCapture(id); } catch { /* */ } const b = zone.getBoundingClientRect(); ox = clamp(e.clientX, b.left + 60, b.right - 40); oy = clamp(e.clientY, b.top + 60, b.bottom - 66); st.style.cssText = `left:${ox - b.left}px;top:${oy - b.top}px;bottom:auto`; move(e); }); zone.addEventListener('pointermove', (e) => e.pointerId === id && move(e)); const end = (e) => { if (e.pointerId !== id) return; id = -1; T.x = T.y = 0; kn.style.transform = ''; st.style.cssText = ''; }; zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    const look = r.querySelector('.look'); let li = -1, lx = 0, ly = 0; look.addEventListener('pointerdown', (e) => { li = e.pointerId; lx = e.clientX; ly = e.clientY; try { look.setPointerCapture(li); } catch { /* */ } }); look.addEventListener('pointermove', (e) => { if (e.pointerId !== li) return; T.look[0] += (e.clientX - lx) * 0.0085; T.look[1] += (e.clientY - ly) * 0.006; lx = e.clientX; ly = e.clientY; }); const le = () => (li = -1); look.addEventListener('pointerup', le); look.addEventListener('pointercancel', le);
    const pads = r.querySelector('.tpads'), paint = () => { const on = new Set(T.held.values()); pads.querySelectorAll('.tpad').forEach((e) => e.classList.toggle('on', on.has(e.dataset.k))); }; pads.addEventListener('pointerdown', (e) => { const k = e.target.closest('.tpad')?.dataset.k; if (!k) return; T.held.set(e.pointerId, k); T.hits.add(k); paint(); }); const up = (e) => { if (T.held.delete(e.pointerId)) paint(); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); for (const t of ['touchstart', 'touchmove', 'touchend']) r.addEventListener(t, (e) => e.cancelable && e.preventDefault(), { passive: false }); for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  }
  touchState() { const c = noInput(), T = this.T, on = new Set(T.held.values()), dz = (v) => (Math.abs(v) < 0.12 ? 0 : v); c.mx = dz(T.x); c.my = -dz(T.y); c.lookX = T.look[0] * this.s.look; c.lookY = T.look[1] * this.s.look * (this.s.invert ? -1 : 1); T.look = [0, 0]; c.run = on.has('run') || Math.hypot(T.x, T.y) > 0.985; c.jump = on.has('jump'); c.jumpHit = T.hits.has('jump'); c.act = T.hits.has('act'); c.actHeld = on.has('act'); c.use = c.save = T.hits.has('use'); c.whistle = T.hits.has('whistle'); c.next = T.hits.has('next'); c.qte.hit = T.qte; T.qte = false; T.hits.clear(); return c; }
  releaseTouch() { this.T.held.clear(); this.T.hits.clear(); this.T.qte = false; }
}
