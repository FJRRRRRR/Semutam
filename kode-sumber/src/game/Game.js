import FRIENDS from '../data/friends.json' with { type: 'json' };
import GOODS from '../data/goods.json' with { type: 'json' };
import MISSIONS from '../data/missions.json' with { type: 'json' };
import ITEMS from '../data/items.json' with { type: 'json' };
import { clamp, clamp01, damp, dampAngle, makeRng } from '../core/math.js';
import { Ant, LETTERS } from './Ant.js';
import { Crew } from './Crew.js';
import { Antlion, Frog, Lizard, Mantis, RedSquad, Rooster, Web } from './Enemies.js';

const near = (a, x, z) => Math.hypot(a.x - x, a.z - z);
export const noInput = () => ({ mx: 0, my: 0, lookX: 0, lookY: 0, run: false, jump: false, jumpHit: false, act: false, actHeld: false, use: false, next: false, whistle: false, save: false, qte: { syms: [], letters: [], hit: false } });

/** Tingkat kesulitan: jumlah barang, kelonggaran waktu, dan waktu menekan tombol. */
export const LEVELS = [{ name: 'Mudah', n: 2, time: 1.2, react: 1.2 }, { name: 'Sedang', n: 3, time: 1.12, react: 1 }, { name: 'Sulit', n: 4, time: 1, react: 0.85 }];
/** Jumlah yang diminta Ratu: barang, atau saudara yang harus dibawa pulang. */
export const countFor = (m, level, race) => (race && m.nRace ? m.nRace : m.n)?.[level] ?? LEVELS[level].n;
export const timeFor = (m, level) => Math.round(((m.time + m.trip * (countFor(m, level) - 1)) * LEVELS[level].time) / 10) * 10;
/** Tempat barang ditumpuk di depan Ratu. */
const PILE = [[[-6, 121], [-9, 116], [-7.5, 111], [-5, 126.5]], [[6, 126], [9.5, 123], [5, 110], [-1, 128.5]]];

/** Satu misi: aturan main, pasukan, barang, dan pertemuan pemain. Tidak bergantung pada grafik. */
export class Game {
  /** mode: 'sendiri' | 'bersama' | 'balapan' */
  constructor(world, mission, skins, mode, opt = {}) {
    this.world = world; this.mission = mission; this.mode = mode; this.time = 0; this.elapsed = 0; this.level = opt.level ?? 0; const LV = LEVELS[this.level]; this.limit = timeFor(mission, this.level); this.easy = (opt.easy ?? 1.15) * LV.react; this.events = []; this.state = 'main'; this.result = null; this.rand = makeRng(opt.seed ?? 5);
    this.ants = skins.map((s, i) => new Ant(this, i, s)); if (this.ants.length > 1) { this.ants[0].letters = LETTERS.left; this.ants[1].letters = LETTERS.right; }
    this.camps = FRIENDS.map((f) => ({ ...f, done: false, marked: false, prog: 0 })); this.crew = this.camps.flatMap((c) => Array.from({ length: c.n }, (_, k) => new Crew(this, c, k)));
    this.items = Object.entries(ITEMS.spawns).flatMap(([k, L]) => L.map(([x, z]) => ({ k, x, z, y: world.height(x, z, world.indoor(x, z) ? 5 : 4), gone: 0 })));
    this.baits = []; this.cargos = this.plan(mission).map(([id, x, z, who, wait], i) => { const m = GOODS[id], T = world.map.kitchen.table, table = Math.abs(x - T.x) < T.w / 2 && Math.abs(z - T.z) < T.d / 2 && mission.id !== 'beras' && mission.id !== 'keju', y = world.height(x, z, table ? T.y + 1 : 4), race = mode === 'balapan'; return { m: { id, ...m }, i, who, wait, x, y, z, home: [x, y, z], h: 0.6 + i, up: [0, 1, 0], lift: 0, need: race ? m.needRace : m.need, best: race ? m.needRace + 3 : m.best, size: m.size, off: m.off, rad: m.rad, carriers: [], str: 0, quality: 1, bites: 0, tug: null, touched: false, taken: false, immune: 0, stolen: 0, done: false, t: 0 }; });
    const M = world.map; this.pits = M.pits.map((p) => new Antlion(this, p)); this.webs = M.webs.map((w) => new Web(this, w)); this.lizard = new Lizard(this, M.lizard); this.frog = new Frog(this, M.frog); this.mantis = new Mantis(this, M.mantis); this.rooster = new Rooster(this, M.rooster); this.reds = M.redSquads.map((s) => new RedSquad(this, s));
    this.enemies = [...this.pits, ...this.webs, this.lizard, this.frog, this.mantis, this.rooster, ...this.reds]; this.meet = null; this.meetCd = 0; this.wind = { t: 6, k: 0, on: false }; this.water = { t: 0, k: 0 };
    for (const p of world.pads) { p.sink = 0; p.load = 0; }
  }
  /** Daftar barang: [jenis, x, z, pemilik, belum giliran]. Misi acak mulai dari gula, lalu diminta satu per satu. */
  plan(m) {
    const n = countFor(m, this.level, this.mode === 'balapan'), sides = this.mode === 'balapan' ? ['spots', 'spots2'] : ['spots']; if (m.id === 'teman') return [];
    if (m.id !== 'acak') return sides.flatMap((k, w) => m[k].slice(0, n).map((q) => [m.id, ...q, w, false]));
    const pool = MISSIONS.filter((q) => q.spots && q.id !== 'gula').map((q) => ({ q, r: this.rand() })).sort((a, b) => a.r - b.r).map((o) => o.q); let big = 0; const pick = pool.filter((q) => GOODS[q.id].size < 3 || !big++).slice(0, n - 1).sort((a, b) => GOODS[a.id].need - GOODS[b.id].need), at = Math.floor(this.rand() * 4);
    return sides.flatMap((k, w) => [MISSIONS[0], ...pick].map((q, i) => [q.id, ...q[k][(at + i) % 4], w, i > 0]));
  }
  emit(type, d = {}) { this.events.push({ type, ...d }); }
  toast(p, text) { this.emit('toast', { p, text }); }
  partner(p) { return this.ants[1 - p.i] ?? null; }
  /** 0 = siang, 1 = matahari terbenam. Mode dua pemain tidak dibatasi waktu, tapi harinya tetap berjalan. */
  get timed() { return this.mode === 'sendiri'; }
  get day() { return !this.timed ? Math.min(0.72, this.elapsed / 900) : clamp01(this.elapsed / this.limit); }
  get left() { return !this.timed ? Infinity : Math.max(0, this.limit - this.elapsed); }
  has(p, skill) { return this.crew.some((c) => c.camp.skill === skill && c.owner && (c.owner === p || this.mode === 'bersama')); }
  mine(p) { return this.mode === 'balapan' ? this.cargos.filter((c) => c.who === p.i) : this.cargos; }
  /** Barang yang sedang dituju pemain: yang dibawa, yang dicuri, lalu yang terdekat dan belum dipegang teman. */
  goal(p) { if (p.cargo) return p.cargo; const rank = (c) => (c.taken ? -1e6 : 0) + (c.carriers.length ? 1e6 : 0) + near(p, c.x, c.z), L = this.mine(p), open = L.filter((c) => !c.done && !c.wait); return (open.length ? open : L).reduce((a, b) => (!a || rank(b) < rank(a) ? b : a), null); }
  /** [sudah, diminta]. Di misi mencari saudara yang dihitung adalah pasukan yang ikut. */
  count(p) { if (this.mission.id === 'teman') return [this.crew.filter((c) => c.owner && c.state === 'ikut' && (this.mode === 'bersama' || c.owner === p)).length, countFor(this.mission, this.level, this.mode === 'balapan')]; const L = this.mine(p); return [L.filter((c) => c.done).length, L.length]; }

  update(dt, inputs) {
    if (this.state !== 'main') return; this.time += dt; this.elapsed += dt; if (this.meetCd > 0) this.meetCd -= dt;
    this.updateCargoStrength(); this.updateWeather(dt); for (const p of this.world.pads) p.load = 0;
    for (const p of this.ants) { p.threat.lv = 0; p.prompt = null; }
    for (const e of this.enemies) e.update(dt);
    this.ants.forEach((p, i) => {
      const c = inputs[i] ?? noInput(), busy = p.qte || p.trap || p.mash;
      const pad = this.world.padAt(p.x, p.z); if (pad && p.y < 2 && !p.rail) pad.load += 1 + (p.cargo ? 0.8 : 0);
      p.hidden = !p.cargo && this.world.map.hides.some(([x, z, r]) => near(p, x, z) < r) && p.y < 4; p.safe = this.world.map.posts.some(([x, z]) => near(p, x, z) < 5) && p.y < 8;
      if (!busy) this.interact(p, c, dt); p.update(dt, busy ? c : { ...c, qte: { syms: [], letters: [], hit: false } });
      if (this.state !== 'main') return;
    });
    for (const p of this.world.pads) { p.sink = clamp(p.sink + (p.load > 0 ? dt * 0.27 * p.load : -dt * 0.35), 0, 1); if (p.sink >= 0.9 && !p.sunk) { p.sunk = true; this.emit('splash', { x: p.x, z: p.z, s: 1 }); } if (p.sink < 0.3) p.sunk = false; }
    this.updateMeet(dt, inputs); this.updateTug(dt, inputs); this.updateItems(dt); this.updateCargos(dt);
    for (const p of this.ants) { const L = p.crew; L.forEach((c, i) => c.update(dt, { i, n: L.length })); } for (const c of this.crew) if (!c.owner || c.state !== 'ikut') c.update(dt, { i: 0, n: 1 });
    this.rejoin(); if (this.timed && this.elapsed >= this.limit && this.state === 'main') this.finish(null);
  }

  // ---------- aksi dan petunjuk ----------
  interact(p, c, dt) {
    const w = this.world, y = p.y, o = this.partner(p); if (c.next && p.pocket.length) { const k = p.pocket[p.sel]; let n = p.sel; do n = (n + 1) % p.pocket.length; while (n !== p.sel && p.pocket[n] === k); p.sel = n; } if (c.whistle) this.whistle(p);
    // Ambil benda kecil otomatis saat dilewati.
    if (!p.rail) for (const it of this.items) { if (it.by === p && near(p, it.x, it.z) > 4) it.by = null; if (it.gone <= 0 && it.by !== p && Math.abs(it.y - y) < 3 && near(p, it.x, it.z) < 1.5) { if (p.take(it.k)) { it.gone = ITEMS.respawn; this.emit('pick', { p, k: it.k, x: it.x, y: it.y, z: it.z }); } else if (!(p.fullT > this.time)) { p.fullT = this.time + 5; this.toast(p, 'Kantong pipi penuh, buang satu dulu'); } } }
    const say = (text, fn, o2) => { if (p.prompt) return; p.prompt = { text, go: !!fn || o2?.prog !== undefined, ...o2 }; if (fn && c.act) { p.act = 0.35; fn(); } };
    if (p.rail) { if (this.meet && !p.mash) this.meetPrompt(p, say, c); return; }
    if (o?.trap && near(p, o.x, o.z) < 5) { say(this.mode === 'balapan' ? 'Tolong lawan, upahnya 1 makanan' : 'Tarik temanmu', () => { o.trap.prog += 0.07; this.emit('mash', { p }); }); }
    for (const k of this.camps) { if (k.done) continue; const [kx, kz] = k.free === 'hanyut' ? [70, 62] : k.at, d = near(p, kx, kz); if (d > 6 || Math.abs(y - w.height(kx, kz, y + 1)) > 5) continue; this.campPrompt(p, c, k, say, dt); }
    let foe = false; for (const g of this.cargos) { if (g.done || g.wait || p.cargo) continue; if (near(p, g.x, g.z) > g.rad[1] + 2.4 || Math.abs(g.y - y) > 3) continue;
      if (this.mode === 'balapan' && g.who !== p.i) { foe = true; continue; }
      if (g.carriers.length) { if (g.size === 1) say('Terima barang dari teman', () => { this.release(g, g.carriers[0]); this.grab(g, p); }); else say('Bantu angkat bersama', () => this.grab(g, p)); }
      else say(g.taken ? 'Rebut kembali!' : `Angkat ${g.m.name.toLowerCase()}`, () => this.grab(g, p), { sub: g.need > 1 ? `Tenaga ${this.strengthOf(p)} dari ${g.need}${this.strengthOf(p) < g.need ? ', bisa tapi berat dan lambat' : ''}` : null }); }
    for (const r of w.rails) for (const end of [0, 1]) { const e = end ? r.exitB : r.exitA, m = r.at(end ? r.len : 0).p; if (Math.min(near(p, e[0], e[1]), near(p, m[0], m[2])) > 3.4 || Math.abs(m[1] - y) > 4.5) continue;
      const block = this.railBlock(p, r); say(block ?? r.ends[end], block ? null : () => this.enterRail(p, r, end)); }
    if (p.cargo && !p.cargo.tug) say(p.cargo.carriers.length > 1 && p.cargo.carriers[0] !== p ? 'Lepas pegangan' : 'Letakkan barang', () => this.release(p.cargo, p), { quiet: true });
    if (foe) say('Ini barang milik lawan');
    if (c.use) this.useItem(p);
  }
  campPrompt(p, c, k, say, dt) {
    if (k.free) {
      const cure = k.free === 'jaring' ? 'embun' : 'ranting', i = p.pocket.indexOf(cure); if (c.actHeld) { k.prog = Math.min(1, k.prog + dt / 3); p.act = 0.2; } else k.prog = Math.max(0, k.prog - dt * 0.4);
      say(k.free === 'jaring' ? 'Tahan untuk melepas jaring' : 'Tahan untuk menarik daun ke tepi', null, { prog: k.prog, sub: i >= 0 ? `Atau pakai ${ITEMS.types[cure].name.toLowerCase()} dari kantong` : null });
      if (i >= 0 && c.use) { p.drop(i); c.use = false; k.prog = 1; this.emit('use', { p, k: cure }); } if (k.prog >= 1) this.recruit(p, k); return;
    }
    const cost = p.skin.cheap ? 1 : k.cost, n = p.count(k.food), name = ITEMS.types[k.food].name.toLowerCase();
    // Semua makanan diterima, tapi yang bukan kesukaan harus lebih banyak satu.
    const any = p.pocket.filter((q) => ITEMS.types[q].food).length, ok = n >= cost, alt = !ok && any >= cost + 1;
    if (ok || alt) say(`Beri ${ok ? cost + ' ' + name : cost + 1 + ' makanan'}, ajak ${k.n} semut`, () => { for (let j = 0; j < (ok ? cost : cost + 1); j++) p.drop(ok ? p.pocket.indexOf(k.food) : p.pocket.findIndex((q) => ITEMS.types[q].food)); this.recruit(p, k); });
    else { if (!k.marked) { k.marked = true; this.emit('mark', { p, k }); } say(`Mereka minta ${cost} ${name}`, null, { sub: `Kamu punya ${n}. Tempat ini ditandai di peta.` }); }
  }
  recruit(p, k) { k.done = true; k.by = p.i; p.fed += k.n; for (const c of this.crew) if (c.camp === k) c.join(p); this.emit('recruit', { p, k }); if (k.note) this.toast(p, k.note); }
  whistle(p) {
    const L = p.crew, W = this.crew.filter((c) => c.owner === p && c.state === 'tunggu'); if (W.length) { W.forEach((c) => c.join(p)); this.toast(p, 'Pasukan, ikut!'); } else if (L.length && !p.cargo) { L.forEach((c) => (c.state = 'tunggu')); this.toast(p, 'Pasukan menunggu di sini'); }
    this.emit('whistle', { p }); p.act = 0.5;
  }
  /** Semua isi kantong bisa dikeluarkan: makanan dilempar jadi umpan, daun dipakai menyamar, sisanya ditaruh di tanah. */
  useItem(p) {
    const k = p.pocket[p.sel], o = this.partner(p); if (!k) return this.toast(p, 'Kantong pipi kosong');
    if (this.mode === 'bersama' && o && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 3.6) { if (o.take(k)) { p.drop(p.sel); this.toast(o, `Dapat ${ITEMS.types[k].name.toLowerCase()} dari teman`); this.emit('pick', { p: o, k, x: o.x, y: o.y, z: o.z }); } else this.toast(p, 'Kantong temanmu penuh'); return; }
    if (ITEMS.types[k].food) { p.drop(p.sel); const x = p.x + Math.sin(p.h) * 11, z = p.z + Math.cos(p.h) * 11; this.baits.push({ x, z, y: this.world.height(x, z, p.y + 2), t: 9, k, from: [p.x, p.y + 1, p.z], fly: 0 }); this.emit('throw', { p, k }); }
    else if (k === 'daun') { p.drop(p.sel); p.disguise = 10; this.emit('use', { p, k }); }
    else { p.drop(p.sel); const x = p.x - Math.sin(p.h) * 2.2, z = p.z - Math.cos(p.h) * 2.2; this.items.push({ k, x, z, y: this.world.height(x, z, p.y + 1.5), gone: 0, once: true, by: p }); this.toast(p, `${ITEMS.types[k].name} dibuang`); this.emit('throw', { p, k }); }
  }
  /** Sebagian pasukan lari ke pos daun terdekat. */
  scatter(p, part) { const L = p.crew, n = Math.ceil(L.length * part); if (!n) return; const post = this.nearestPost(p); L.slice(-n).forEach((c) => c.flee(post)); this.toast(p, `${n} teman lari ke ${post[2].toLowerCase()}`); this.emit('scatter', { p, post }); }
  nearestPost(p) { const ind = this.world.indoor(p.x, p.z); return this.world.map.posts.filter((q) => ind === (q[1] < -50)).sort((a, b) => near(p, a[0], a[1]) - near(p, b[0], b[1]))[0]; }
  rejoin() { for (const c of this.crew) if (c.state === 'pos' && near(c.owner, c.x, c.z) < 6 && !c.owner.trap && Math.abs(c.y - c.owner.y) < 5 && near(c, c.post[0], c.post[1]) < 4) { c.join(c.owner); this.emit('rejoin', { p: c.owner }); } }

  // ---------- jalan pintas ----------
  railBlock(p, r) { const g = p.cargo; if (!g || r.id === 'sarang') return null; if (g.size > r.size) return `${r.name}: barangmu tidak muat`; if (g.size > 1 && r.id === 'terowongan' && !this.has(p, 'gali')) return 'Terlalu sempit, ajak semut penggali dulu'; return null; }
  enterRail(p, r, end) { const f = end ? -1 : 1; p.rail = { rail: r, s: end ? r.len - 0.4 : 0.4, face: f, cam: f, v: 4, lat: 0, turn: 0, end }; p.speed = 0; p.vy = 0; p.gliding = false; p.disguise = 0; p.poseRail(); this.emit('rail', { p, r }); }
  leaveRail(p, end) {
    const R = p.rail, r = R.rail; p.rail = null; p.up = [0, 1, 0]; const [x, z] = end ? r.exitB : r.exitA; p.x = x; p.z = z; const inNest = r.at(end ? r.len : 0).p[1] < -12; p.y = this.world.height(x, z, inNest ? -20 : r.at(end ? r.len : 0).p[1] + 2);
    const T = r.at(end ? r.len : 0).t, s = end ? 1 : -1; p.h = p.camYaw = r.id === 'sarang' && end ? Math.PI : Math.atan2(T[0] * s, T[2] * s); p.immune = Math.max(p.immune, 1.5); if (R.slide) p.stun = 0.6; this.emit('railout', { p, r }); p.pushTrail(true);
  }
  updateWeather(dt) {
    const W = this.wind, F = this.world.railById.pagar, S = this.world.railById.selang; W.t -= dt; W.k = damp(W.k, W.on ? 1 : 0, 3, dt);
    for (const p of this.ants) if (p.rail?.rail === F && p.y > 18) { if (W.t < 1.8 && !p.qte && !p.mash) p.sense(W.t < 0.9 ? 2 : 1, p.x + 12, p.z);
      if (W.t <= 0 && !W.on && !p.mash) p.startQte('angin', 1.2, null, () => {}, () => { this.fall(p); }); }
    if (W.t <= 0 && !W.on) { W.on = true; W.t = 1.6; this.emit('gust', {}); } else if (W.t <= 0) { W.on = false; W.t = 7 + this.rand() * 4; }
    const Q = this.water; Q.t += dt; const c = Q.t % 17; Q.warn = c > 11.5 && c < 14; Q.k = damp(Q.k, c >= 14 ? 1 : 0, 5, dt); if (c >= 14 && !Q.on) { Q.on = true; this.emit('flush', {}); } if (c < 11) Q.on = false;
    for (const p of this.ants) if (p.rail?.rail === S) { const at = S.at(Math.min(S.len, p.rail.s + 9)).p; if (Q.warn && !p.qte && !p.mash) p.sense(c > 12.8 ? 2 : 1, at[0], at[2]); if (Q.on && !p.rail.hit) { p.rail.hit = true; const go = () => { if (p.rail) { p.rail.slide = -1; p.mash = null; if (this.meet) this.meet = null; } }; if (p.mash) go(); else p.startQte('air', 1.2, null, () => { p.rail && (p.rail.drift = -2); }, go); } if (!Q.on) { p.rail.hit = false; p.rail.drift = 0; } }
  }
  /** Jatuh dari pagar ke semak di bawahnya. */
  fall(p) { if (!p.rail) return; p.rail = null; const x = clamp(p.x - 5, -110, 112), z = p.z < -44 ? -42 : p.z; p.x = x; p.z = z; p.vy = -2; p.grounded = false; p.up = [0, 1, 0]; p.immune = 2; p.stun = 1; if (this.world.indoor(p.x, p.z)) p.y = Math.min(p.y, 20); this.emit('fall', { p }); }

  // ---------- pertemuan dua pemain ----------
  meetPrompt(p, say, c) {
    const M = this.meet, o = this.partner(p); if (M.hop > 0) return;
    if (this.mode === 'bersama') { say('Salam! Panjat lewat punggung teman', () => this.pass()); if (c.use) this.useItem(p); return; }
    const i = p.has(['roti', 'gula', 'biskuit']); if (p.sneaks) say('Menyelinap lewat langit-langit', () => { p.sneaks--; this.pass(); }); else if (i >= 0) say('Tawarkan 1 makanan supaya diberi jalan', () => { if (o.take(p.pocket[i])) { p.drop(i); this.toast(o, 'Lawan membayar upah lewat'); this.pass(); } else this.toast(p, 'Kantong lawan penuh'); }, { sub: 'Atau bersiap adu dorong' }); else say('Bersiap adu dorong');
  }
  pass() { const [a, b] = this.ants, s = a.rail.s, d = Math.sign(b.rail.s - s) || 1; a.rail.s = b.rail.s + d * 1.4; b.rail.s = s - d * 1.4; a.rail.hop = 0.7; a.rail.block = b.rail.block = false; a.mash = b.mash = null; this.meet = null; this.meetCd = 1.6; this.emit('hop', { p: a }); }
  updateMeet(dt, inputs) {
    const [a, b] = this.ants; if (!b) return; const same = a.rail && b.rail && a.rail.rail === b.rail.rail; if (!same) { if (this.meet) { this.meet = null; for (const p of [a, b]) { if (p.mash?.kind === 'dorong') p.mash = null; if (p.rail) p.rail.block = false; } } return; }
    const r = a.rail.rail, ds = b.rail.s - a.rail.s, d = Math.abs(ds); if (d < 26) for (const p of this.ants) if (!p.qte && p.threat.lv === 0) { const o = this.partner(p); p.threat = { lv: 3, x: o.x, z: o.z }; }
    if (this.meetCd > 0 || r.inRoom(a.rail.s) || a.rail.slide || b.rail.slide) return;
    if (d < 2.6) {
      const q = Math.sign(ds) || 1, toB = a.rail.face === q, toA = b.rail.face === -q, facing = toA && toB;
      // Berhadapan: saling tertahan. Searah: hanya yang di belakang yang menunggu, supaya yang di depan tetap bisa keluar.
      if (facing) { const mid = (a.rail.s + b.rail.s) / 2; a.rail.s = clamp(mid - q * 1.3, 0.1, r.len - 0.1); b.rail.s = clamp(mid + q * 1.3, 0.1, r.len - 0.1); } else if (toB) a.rail.s = clamp(b.rail.s - q * 2.6, 0.1, r.len - 0.1); else if (toA) b.rail.s = clamp(a.rail.s + q * 2.6, 0.1, r.len - 0.1);
      if (!this.meet && facing) { this.meet = { t: 0, v: 0, dir: q }; this.emit('meet', { p: a }); }
    }
    const M = this.meet; if (!M) return; if (d > 5 && !M.duel) { this.meet = null; return; }
    if (this.mode !== 'balapan') return; M.t += dt;
    if (!M.duel && M.t > 2.6 && !a.qte && !b.qte) { M.duel = true; M.t = 0; for (const p of this.ants) { p.mash = p.roll({ kind: 'dorong', v: 0 }); p.rail.block = true; } this.emit('duel', {}); }
    if (!M.duel) return; const power = (p) => (1 + Math.min(5, p.crew.length) * 0.09) * (p.skin.push ?? 1) * (p.skin.id === 'kilat' ? 1.12 : 1);
    this.ants.forEach((p, i) => { const k = p.check(p.mash, inputs[i] ?? noInput()); if (k) { M.v += (i ? -1 : 1) * (k > 0 ? 0.13 : -0.05) * power(p); if (k > 0) { p.roll(p.mash); p.mash.good = 0.15; this.emit('mash', { p }); } } });
    M.v += (power(a) - power(b)) * 0.05 * dt; a.mash.v = M.v; b.mash.v = -M.v; const shift = M.v * 6 * M.dir * dt; a.rail.s += shift; b.rail.s += shift;
    if (Math.abs(M.v) >= 1 || M.t > 5.5) { const win = M.v >= 0 ? a : b, lose = win === a ? b : a; lose.rail.slide = (win === a ? 1 : -1) * M.dir; a.mash = b.mash = null; a.rail.block = b.rail.block = false; this.meet = null; this.meetCd = 3; this.toast(win, 'Menang dorong!'); this.toast(lose, 'Terdorong sampai mulut jalan'); this.emit('duelend', { p: win }); }
  }

  // ---------- barang ----------
  strengthOf(p) { return p.skin.lift + p.crew.length; }
  updateCargoStrength() { for (const g of this.cargos) g.str = g.carriers.reduce((s, p) => s + p.skin.lift + p.crew.filter((c) => Math.hypot(c.x - g.x, c.y - g.y, c.z - g.z) < 14).length, 0); }
  grab(g, p) { if (p.cargo || g.done) return; if (g.taken) { const sq = this.reds.find((r) => r.cargo === g); g.taken = false; g.carriers.push(p); p.cargo = g; if (sq) { sq.state = 'tarik'; this.startTug(g, sq); } return; } g.carriers.push(p); p.cargo = g; if (!g.touched) { g.touched = true; this.toast(p, 'Bawa masuk lubang, antar sampai ke Ratu!'); } this.emit('grab', { p }); }
  release(g, p) { g.carriers = g.carriers.filter((q) => q !== p); p.cargo = null; g.immune = 4; if (!g.carriers.length) { if (g.tug) this.endTug(g, false); const w = this.world; if (g.size === 1 && !p.rail) { g.x = p.x + Math.sin(p.h) * 1.6; g.z = p.z + Math.cos(p.h) * 1.6; } g.floor = p.rail ? p.y : w.height(g.x, g.z, g.y + 1); } this.emit('drop', { p }); }
  startTug(g, squad) { g.tug = { squad, v: 0, t: 0 }; for (const p of g.carriers) { p.mash = p.roll({ kind: 'tarik', v: 0 }); p.speed = 0; } this.emit('tug', { p: g.carriers[0] }); }
  updateTug(dt, inputs) {
    for (const g of this.cargos) { const T = g.tug; if (!T) continue; if (!g.carriers.length) { this.endTug(g, false); continue; } T.t += dt; T.v += dt * (Math.min(g.str, 8) * 0.045 - 0.17);
      for (const p of g.carriers) { if (!p.mash) p.mash = p.roll({ kind: 'tarik', v: 0 }); const k = p.check(p.mash, inputs[p.i] ?? noInput()); if (k > 0) { T.v += 0.13 * (p.skin.push ?? 1); p.roll(p.mash); p.mash.good = 0.15; this.emit('mash', { p }); } else if (k < 0) T.v -= 0.05; p.mash.v = T.v; }
      if (Math.abs(T.v) >= 1) this.endTug(g, T.v > 0); }
  }
  endTug(g, won) {
    const T = g.tug, L = [...g.carriers]; g.tug = null; for (const p of L) { p.mash = null; p.immune = 5; } const S = T.squad;
    if (won) { S.state = 'kabur'; S.cd = 22; S.cargo = null; L.forEach((p) => this.toast(p, 'Semut merah kabur!')); this.emit('tugwin', { p: L[0] }); }
    else { L.forEach((p) => { p.cargo = null; p.stun = 0.8; this.toast(p, 'Barang direbut! Kejar dan rebut kembali'); }); g.carriers = []; if (L.length) { g.taken = true; g.stolen = 7; S.state = 'bawa'; S.cargo = g; this.emit('tuglose', { p: L[0] }); } else S.state = 'patroli'; }
  }
  updateCargos(dt) {
    const w = this.world, N = w.map.nest;
    if (this.mission.id === 'teman') for (const p of this.ants) { const [n, all] = this.count(p); if (n >= all && p.y < -12 && !p.rail && near(p, 0, N.chamber.z + 1.5) < 4) return this.finish({}, p); }
    for (const g of this.cargos) {
      if (g.wait) continue; if (g.done) { if (g.pile) { g.x = damp(g.x, g.pile[0], 3, dt); g.y = damp(g.y, g.pile[1], 3, dt); g.z = damp(g.z, g.pile[2], 3, dt); } continue; } g.t += dt; g.immune -= dt; const p = g.carriers[0]; g.lift = damp(g.lift, g.carriers.length || g.taken ? 1 : 0, 6, dt);
      if (p) {
        const up = p.up;
        if (g.size === 1) { const f = p.rail ? p.fwd : [Math.sin(p.h), 0, Math.cos(p.h)], k = 1.55 * p.skin.scale; g.x = p.x + f[0] * k; g.y = p.y + f[1] * k; g.z = p.z + f[2] * k; g.h = p.h; g.up = up; g.fwd = f; }
        else { // Di jalan sempit barang ditarik lebih jauh supaya tidak menutupi kamera.
          const q = p.behind(p.rail ? Math.max(g.off, 6.4 + g.rad[1] * 0.75) : g.off), o = g.carriers[1]; g.x = damp(g.x, q.x, 9, dt); g.z = damp(g.z, q.z, 9, dt); g.y = q.rail ? damp(g.y, q.y, 9, dt) : damp(g.y, w.height(g.x, g.z, Math.max(p.y, g.y) + 1), 12, dt); g.h = dampAngle(g.h, Math.atan2(p.x - g.x, p.z - g.z), 6, dt); const n = q.rail ? q.u : w.normal(g.x, g.z, g.y); g.up = g.up.map((v, i) => damp(v, n[i], 5, dt)); g.fwd = null;
          // Pemain kedua memegang sisi belakang barang; terlalu jauh berarti pegangannya lepas.
          if (o) { const d = near(o, g.x, g.z), m = g.rad[1] + 0.9; if (d > m + 7 || !!o.rail !== !!p.rail) this.release(g, o); else if (d > m && !o.rail) { const k = 1 - Math.exp(-6 * dt); o.x += (g.x + ((o.x - g.x) / d) * m - o.x) * k; o.z += (g.z + ((o.z - g.z) / d) * m - o.z) * k; } } }
        if (g.size > 1 && p.y > -5) for (const q of g.carriers) if (w.inWater(g.x, g.z, g.y - 1) && !w.padAt(g.x, g.z)) q.wet = 1;
        if (p.y < -12 && !p.rail && !g.tug && Math.min(near(p, 0, N.chamber.z + 1.5), near(g, 0, N.chamber.z + 1.5)) < 4) { this.deliver(g, p); if (this.state !== 'main') return; }
      } else if (!g.taken) { const f = g.floor ?? w.height(g.x, g.z, g.y + 1); g.y = damp(g.y, f, 8, dt); }
    }
  }
  updateItems(dt) { this.items = this.items.filter((i) => !(i.once && i.gone > 0)); for (const it of this.items) if (it.gone > 0) it.gone -= dt; for (const b of this.baits) { b.fly = Math.min(1, b.fly + dt * 2); b.t -= dt * (b.eat ? 2.2 : 0.6); } this.baits = this.baits.filter((b) => b.t > 0); }
  /** Barang sampai di depan Ratu. Misi selesai kalau semuanya sudah diantar. */
  deliver(g, p) {
    g.done = true; for (const q of g.carriers) q.cargo = null; g.carriers = []; g.up = [0, 1, 0]; g.fwd = null; const [x, z] = PILE[g.who][(this.count(p)[0] - 1) % 4]; g.pile = [x, this.world.height(x, z, -20), z]; const [n, all] = this.count(p); if (n >= all) return this.finish(g, p);
    const next = this.mine(p).find((c) => c.wait); if (next) next.wait = false;
    this.emit('deliver', { p }); for (const q of this.mode === 'bersama' ? this.ants : [p]) this.toast(q, `Ratu menerima ${n} dari ${all}. ${next ? `Sekarang: ${next.m.name.toLowerCase()} di ${this.world.placeName(next.x, next.z, next.y).toLowerCase()}` : 'Ambil lagi!'}`);
  }
  finish(g, p) {
    this.state = 'selesai'; for (const q of this.ants) q.qte = q.trap = q.mash = q.prompt = null; const m = this.mission, ok = !!g, left = !this.timed ? 0 : this.left / this.limit, L = g ? this.mine(p) : [], q = !g ? 0 : L.length ? L.reduce((s, c) => s + c.quality, 0) / L.length : 1, C = this.count(p ?? this.ants[0]);
    const crew = this.crew.filter((c) => c.owner).length, score = ok ? Math.round(700 * q * (L.length || 3) + 600 * left + crew * 20 + this.ants.reduce((s, a) => s + a.dodged, 0) * 10) : 0, stars = !ok ? 0 : 1 + (q > 0.99 ? 1 : 0) + (!this.timed || left > 0.25 ? 1 : 0);
    this.result = { ok, winner: this.mode === 'balapan' ? p?.i ?? null : null, quality: q, left: !this.timed ? null : this.left, time: this.elapsed, crew, score, stars, sent: C[0], all: C[1], dodged: this.ants.map((a) => a.dodged), fed: this.ants.map((a) => a.fed) }; this.emit('finish', { ok, p });
  }
}
