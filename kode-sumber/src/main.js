import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-800.css';
import './ui/style.css';
import * as THREE from 'three';
import MISSIONS from './data/missions.json' with { type: 'json' };
import SKINS from './data/skins.json' with { type: 'json' };
import { AudioEngine } from './audio/Audio.js';
import { load, save } from './core/settings.js';
import { Game, LEVELS } from './game/Game.js';
import { Input } from './input/Input.js';
import { Engine } from './render/Engine.js';
import { Stage } from './render/Stage.js';
import { Hud, SunBar } from './ui/Hud.js';
import { line } from './ui/glyph.js';
import { MapView } from './ui/MapView.js';
import { Menu } from './ui/Menu.js';
import { World } from './world/World.js';

window.__started = true;
const $ = (q) => document.querySelector(q), app = $('#app'), s = load(), canvas = $('#view'), paint = () => new Promise((r) => { const c = new MessageChannel(); requestAnimationFrame(() => { c.port1.onmessage = r; c.port2.postMessage(0); }); }), bar = async (v) => { $('#load i').style.transform = `scaleX(${v})`; await paint(); };
if (!MISSIONS[s.mission]) s.mission = 0;
await window.__studio; // pemuatan berat menunggu pembuka studio, supaya animasinya tidak tersendat
await bar(0.08);
const world = new World(), input = new Input(s, canvas), audio = new AudioEngine(s), engine = new Engine(canvas), stage = new Stage(engine, world); canvas.after(input.root); stage.shakeK = s.shake; engine.auto = s.auto;
await bar(0.2);
const newGame = () => new Game(world, MISSIONS[s.mission], (s.mode === 'sendiri' ? [s.skins[0]] : s.skins).map((i) => SKINS[i]), s.mode, { level: s.level, easy: s.easy, seed: (Math.random() * 1e6) | 0 });
let g = newGame(), state = 'menu', wins = [0, 0], reason = '', endT = 0, last = performance.now(), noteT = 0, menuT = 0;
stage.game = g; stage.build(s.quality); await bar(0.8);
const map = new MapView(world), huds = [0, 1].map((i) => new Hud($('#huds'), i, map, input)), sun = new SunBar($('#huds')), tools = document.createElement('div'); tools.className = 'tools'; tools.innerHTML = `<button data-t="map" aria-label="Peta besar">${line('map')}</button><button data-t="mute" aria-label="Suara">${line('sound')}${line('mute')}</button><button data-t="pause" aria-label="Jeda">${line('pause')}</button>`; $('#huds').append(tools);

const note = (t) => { const e = $('#note'); e.textContent = t; e.classList.add('on'); clearTimeout(noteT); noteT = setTimeout(() => e.classList.remove('on'), 3200); };
/** Ukuran layar ikut jumlah pemain; di menu kamera hanya satu. */
const layout = () => { engine.split = state !== 'menu' && g.ants.length > 1; app.toggleAttribute('data-split', engine.split); app.dataset.state = state; app.dataset.dev = input.device; engine.resize(); stage.parts.uH.value = engine.r.domElement.height * 0.9; };
const go = (st) => { state = st; input.active = st === 'main'; input.releaseTouch(); audio.mode = st === 'menu' ? 'menu' : 'main'; layout(); };
const mute = () => { s.muted = !s.muted; apply('muted'); };
function apply(k) {
  save(s); audio.volume(); app.classList.toggle('muted', s.muted); stage.shakeK = s.shake; engine.auto = s.auto; g.easy = s.easy * LEVELS[g.level].react; if (k === 'mission' || k === 'skin') wearMenu();
  if (k === 'quality') { document.body.classList.remove('ready'); $('#load span').textContent = 'Mengganti grafik'; setTimeout(async () => { await bar(0.3); stage.build(s.quality); layout(); if (state === 'menu') wearMenu(); await bar(1); document.body.classList.add('ready'); last = performance.now(); }, 60); }
}
const wearMenu = () => { if (state !== 'menu') return; stage.setWear(0, SKINS[s.skins[0]]); stage.setWear(1, s.mode === 'sendiri' ? null : SKINS[s.skins[1]]); };
const host = {
  s, input, get wins() { return wins; }, get reason() { return reason; }, game: () => g, playing: () => state === 'pause', save: () => save(s), apply, click: () => { audio.unlock(); audio.ui(true); }, tick: () => audio.blip(4), mission: () => {},
  start() { const key = s.mode + s.skins; if (key !== host.key) wins = [0, 0]; host.key = key; g = newGame(); input.assign(g.ants.length > 1); stage.setGame(g); huds.forEach((h) => h.reset()); reason = ''; go('main'); menu.show(''); document.activeElement?.blur(); },
  resume() { if (input.lost() >= 0) { input.rescue(); if (input.lost() >= 0) return note('Joystick belum tersambung. Colok lalu tekan tombolnya.'); } reason = ''; go('main'); menu.show(''); document.activeElement?.blur(); },
  quit() { g = newGame(); stage.setGame(g); go('menu'); wearMenu(); menu.show('main'); }, full() { if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => note('Browser ini tidak mengizinkan layar penuh.')); },
  shown(k) { if (k === 'pick' || k === 'order' || k === 'main') wearMenu(); if (k === 'map') map.big($('.bigmap'), g, g.ants[0]); },
}, menu = new Menu($('#menu'), host);
const pause = (why = '', scr = 'pause') => { if (state !== 'main') return; reason = why; go('pause'); menu.show(scr); };
tools.addEventListener('click', (e) => { const k = e.target.closest('button')?.dataset.t; e.target.closest('button')?.blur(); if (k === 'map') pause('', 'map'); if (k === 'mute') mute(); if (k === 'pause') pause(); });
input.onPad = (n, i) => { if (n) note(`${n} tersambung. Tekan salah satu tombolnya.`); else if (state === 'main' && input.lost() >= 0) pause(`Joystick pemain ${input.lost() + 1} terputus`); else note('Joystick terputus'); if (['controls', 'pick'].includes(menu.screen)) menu.redraw(); };
input.onDevice = () => { app.dataset.dev = input.device; setTimeout(() => ['pick', 'controls', 'order'].includes(menu.screen) && !menu.wait && menu.redraw(), 400); }; // ditunda supaya ketukan pertama tidak hilang
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 200)); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); void audio.ctx?.suspend(); } else void audio.ctx?.resume(); });
for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, () => audio.unlock(), { passive: true });
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause('Kartu grafis berhenti. Muat ulang halaman, lalu pilih grafik lebih rendah.'); });

// ---------- kamera menu: semut pilihan berdiri di jalan setapak ----------
const mcam = new THREE.PerspectiveCamera(34, 1, 0.12, 620), SPOT = [[3, 88], [5.9, 88.6]].map(([x, z], i) => ({ x, z, y: world.height(x, z), h: i ? 0.35 : 0.75 })), at = new THREE.Vector3(), eye = new THREE.Vector3();
function menuView(dt) {
  menuT += dt; const two = s.mode !== 'sendiri' && menu.screen !== 'main', a = engine.aspect, wide = a > 1, cx = two ? 4.6 : 3, y = SPOT[0].y + 0.85, d = (two ? 14.5 : 8.4) * (wide ? 1 : 1.55), yaw = 0.42 + Math.sin(menuT * 0.13) * 0.1; at.set(cx, y, 87.6); eye.set(cx + Math.sin(yaw) * d, y + 1.5, 87.6 + Math.cos(yaw) * d); mcam.aspect = a; mcam.position.copy(eye); mcam.lookAt(at); mcam.setViewOffset(1000, 1000 / a, wide ? -230 : 0, wide ? 0 : 560, 1000, 1000 / a); mcam.updateMatrixWorld();
  return [{ cam: mcam, focus: at.clone(), ant: new THREE.Vector3(SPOT[0].x, SPOT[0].y, SPOT[0].z), up: new THREE.Vector3(0, 1, 0), under: 0, indoor: 0, before: () => { for (const b of stage.beacons) b.o.visible = false; } }];
}
const feed = (e) => { stage.event(e); audio.event(e, g); if (e.type === 'toast') huds[e.p.i].toast(e.text); if (e.type === 'recruit') huds[e.p.i].toast(`${e.k.n} teman baru ikut!`); if (e.type === 'mark') huds[e.p.i].toast(`${e.k.name} ditandai di peta`); const sl = e.p && (input.slots[e.p.i] ?? (input.device === 'pad' && { kind: 'pad', index: input.pads.ready()[0]?.index })); if (sl?.kind === 'pad') { const R = { qte: [0.5, 0.8, 160], trap: [0.9, 0.6, 320], dodge: [0, 0.5, 90], mash: [0.2, 0.3, 40], fall: [1, 1, 400], recruit: [0, 0.6, 140], deliver: [0.4, 0.8, 200] }[e.type]; if (R) input.pads.rumble(sl.index, ...R); }
  if (e.type === 'peck' || e.type === 'stomp') for (const p of g.ants) { const k = 1 - Math.hypot(p.x - e.x, p.z - e.z) / (e.type === 'peck' ? 60 : 26); if (k > 0) p.shake = Math.max(p.shake, k * (e.type === 'peck' ? 0.7 : 0.16)); }
  if (e.type === 'finish') { endT = 2.6; if (g.result.winner !== null) wins[g.result.winner]++; else if (g.result.ok) { const b = g.mission.id + g.level; s.best[b] = Math.max(s.best[b] ?? 0, g.result.stars); save(s); } } };
/** Satu langkah permainan. Tombol yang baru ditekan hanya berlaku di langkah pertama. */
function step(dt, players) { const n = Math.ceil(dt / 0.034); for (let i = 0; i < n; i++) { g.update(dt / n, players); for (let k = 0; k < g.events.length; k++) feed(g.events[k]); g.events.length = 0; for (const c of players) { c.jumpHit = c.act = c.use = c.next = c.whistle = c.save = false; c.lookX = c.lookY = 0; c.qte = { syms: [], letters: [], hit: false }; } } }
function frame(dt) {
  const { nav, players } = input.poll(dt);
  if (state === 'main') { if (g.state === 'selesai') { if ((endT -= dt) <= 0) { go('result'); menu.show('result'); } } else if (nav.pause) pause(); else if (nav.map) pause('', 'map'); if (state === 'main') step(dt, players); }
  else if (menu.on) { if (state === 'pause' && (nav.pause || (menu.screen === 'map' && nav.map)) && !menu.wait && ['pause', 'map'].includes(menu.screen)) host.resume(); else menu.nav(nav); }
  const inMenu = state === 'menu'; stage.sync(state === 'pause' ? 0 : dt, inMenu ? { skins: (s.mode === 'sendiri' || menu.screen === 'main' ? [s.skins[0]] : s.skins).map((i) => SKINS[i]), at: SPOT, up: [0, 1, 0] } : undefined);
  if (state === 'main') { for (let i = 0; i < g.ants.length; i++) huds[i].update(g, dt); sun.update(g, wins); } audio.music(); if (state === 'main') audio.ambient(dt, g, g.ants); else audio.danger *= 0.96;
  return inMenu ? menuView(dt) : stage.views(state === 'pause' ? 0 : dt);
}
let heavy = false;
function loop(now) { requestAnimationFrame(loop); const ms = now - last; last = now; if (ms > 400) return; const v = frame(Math.min(ms / 1000, 0.1)); engine.render(v, Math.min(ms / 1000, 0.1)); if (state === 'main') { engine.adapt(ms); if (s.quality && engine.auto && engine.scale <= 0.551 && engine.ft > 26 && !heavy) { heavy = true; note('Grafik terasa berat. Pilih yang lebih rendah di Setelan.'); } } }
app.classList.toggle('muted', s.muted); go('menu'); wearMenu(); menu.show('main'); await bar(0.95); engine.render(frame(0.016), 0.016); await bar(1); document.body.classList.add('ready');
/** Untuk pengujian: hentikan putaran gambar dan jalankan frame satu per satu. */
if (new URLSearchParams(location.search).has('uji')) window.SEMUT = { s, input, audio, engine, stage, menu, host, world, huds, get g() { return g; }, get state() { return state; }, run(n, dt = 1 / 60, draw = true) { let v; for (let i = 0; i < n; i++) v = frame(dt); if (draw) engine.render(v, dt); } }; else { last = performance.now(); requestAnimationFrame(loop); }
