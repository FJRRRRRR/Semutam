/** Pemain otomatis menamatkan tiap misi tanpa layar. Gagal bila ada misi yang tidak selesai atau posisi rusak. */
import SKINS from '../src/data/skins.json' with { type: 'json' };
import MISSIONS from '../src/data/missions.json' with { type: 'json' };
import { Game, noInput } from '../src/game/Game.js';
import { World } from '../src/world/World.js';

const world = new World(), DT = 1 / 60, W = (p) => p; // titik singgah
/** Grid kasar untuk mencari jalan; hanya dipakai pemain otomatis. */
const CELL = 3, key = (i, j) => i * 1000 + j;
const cost = (() => { const m = new Map(); return (i, j) => { const k = key(i, j); if (!m.has(k)) { const x = i * CELL, z = j * CELL, p = { x, z, y: world.height(x, z, 4) }; world.collide(p, 1.2); let c = Math.hypot(p.x - x, p.z - z) > 0.3 || world.pondK(x, z) < 1.08 ? 99 : 1; for (const [a, b, r] of world.map.pits) if (Math.hypot(a - x, b - z) < r + 2.5) c += 30; for (const [a, b, r] of world.map.webs) if (Math.hypot(a - x, b - z) < r + 2) c += 20; if (Math.hypot(x + 67, z - 72) < 13) c += 12; m.set(k, c); } return m.get(k); }; })();
function route(a, b) {
  const s = [Math.round(a.x / CELL), Math.round(a.z / CELL)], e = [Math.round(b[0] / CELL), Math.round(b[1] / CELL)], open = [[0, ...s]], g = new Map([[key(...s), 0]]), from = new Map(); let n = 0;
  while (open.length && n++ < 9000) { let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i; const [, i, j] = open.splice(bi, 1)[0]; if (i === e[0] && j === e[1]) break;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + di, y = j + dj, end = x === e[0] && y === e[1], c = end ? 1 : cost(x, y); if (c >= 99) continue; const q = g.get(key(i, j)) + c * Math.hypot(di, dj); if (q < (g.get(key(x, y)) ?? 1e9)) { g.set(key(x, y), q); from.set(key(x, y), [i, j]); open.push([q + Math.hypot(x - e[0], y - e[1]), x, y]); } } }
  const out = [b]; let c = from.get(key(...e)); while (c) { out.unshift([c[0] * CELL, c[1] * CELL]); c = from.get(key(...c)); } if (out.length > 1) out.shift(); return out;
}
/** Teman yang dijemput, sesuai kebutuhan: sedikit, sedang, atau semua. 'a' = tekan aksi, 'h' = tahan aksi, 'n' = lewat. */
const GATHER = [[], [['n', 8, 103], ['a', -11, 107], ['n', 14, 112], ['a', 30, 119], ['h', 70, 62]], [['n', 8, 103], ['a', -11, 107], ['n', 14, 112], ['a', 30, 119], ['n', -4, 86], ['n', -30, 82], ['a', -40, 70], ['h', 70, 62], ['n', -30, -20], ['n', -44, -22], ['a', -50, -36], ['n', -34, -74], ['n', -30, -100], ['a', -45, -98]]];
function bot(plan) {
  let step = 0, path = null, key = '', wait = 0, react = 0, stuck = 0, lx = 0, lz = 0, side = 0;
  const to = (k, make) => { if (key !== k) { key = k; path = make(); wait = 0; } };
  return (p, g) => {
    const c = noInput(), o = p.qte ?? p.trap ?? p.mash; if (o) { react += DT; if (react > (p.qte ? 0.55 : 0.3)) { react = 0; if (!(p.qte && (g.time * 7) % 1 < bot.miss)) c.qte.letters.push(o.letter); } if (p.trap && g.time % 1 < DT) c.save = true; key = ''; return c; } react = 0;
    const kin = g.mission.id === 'teman', [n, all] = g.count(p), home = p.cargo || (kin && n >= all);
    if (p.rail) { c.my = 1; key = ''; return c; } if (p.y < -12) { p.camYaw = home ? Math.atan2(-p.x, 121 - p.z) : Math.atan2(-p.x, 107 - p.z); c.my = 1; c.act = !home && p.prompt?.text === 'Naik ke halaman'; key = ''; return c; }
    const q = g.goal(p); let act = null; if (home) {
      if (Math.hypot(p.x - 2, p.z - 108.5) < 5 && p.prompt?.text === 'Masuk sarang') { c.act = true; return c; } if (p.y > 8) to('turun', () => [[16, -106], [6, -106], [-18, -106]]); else to('pulang', () => route(p, [2, 108.5]));
    } else if (plan[step]) { const s = plan[step]; act = s[0]; to('kumpul' + step, () => route(p, [s[1], s[2]])); }
    else if (kin) { step = 0; return c; }
    else { act = 'g'; if (q.y > 8 && p.y < 8 && !(key === 'naik' || Math.hypot(p.x + 17, p.z + 106) < 3)) to('kaki', () => route(p, [-19, -106])); else if (q.y > 8) to('naik', () => [...(p.y < 8 ? [[-14, -106], [8, -106]] : []), [q.x, q.z]]); else to(`ambil${q.i},${Math.round(q.x / 3)},${Math.round(q.z / 3)}`, () => (p.y > 8 ? [[16, -106], [6, -106], [-18, -106]] : route(p, [q.x, q.z]))); }
    if (act === 'g' && p.prompt?.text.startsWith(q.taken ? 'Rebut' : q.carriers.length ? 'Bantu' : 'Angkat')) { c.act = true; key = ''; return c; }
    const d = path[0] ? Math.hypot(path[0][0] - p.x, path[0][1] - p.z) : 0; if (path[0] && d < (path.length > 1 ? 2.2 : 1.4)) path.shift();
    if (!path.length) { wait += DT; if (act === 'a') { c.act = !!p.prompt && !p.prompt.quiet; if (c.act || wait > 1.5) step++; } else if (act === 'h') { c.actHeld = true; if (wait > 3.6) step++; } else if (act === 'n') step++; else if (wait > 0.5) key = ''; return c; }
    p.camYaw = Math.atan2(path[0][0] - p.x, path[0][1] - p.z) + side; c.my = 1; c.run = true; if (g.time % 1 < DT) { stuck = Math.hypot(p.x - lx, p.z - lz) < 0.5 && !p.stun ? stuck + 1 : 0; side = stuck ? (Math.random() - 0.5) * 3 : 0; if (stuck > 5) { key = ''; stuck = 0; } lx = p.x; lz = p.z; } return c;
  };
}
// Setiap barang harus bisa dicapai: tidak di dalam batu, air, corong pasir, jaring, atau penghalang.
let fail = 0; for (const m of MISSIONS) for (const [x, z] of [...(m.spots ?? []), ...(m.spots2 ?? [])]) { const T = world.map.kitchen.table, up = ['permen', 'donat', 'ayam'].includes(m.id), p = { x, z, y: world.height(x, z, up ? 29 : 4) }, y = p.y, bad = []; world.collide(p, 1); if (Math.hypot(p.x - x, p.z - z) > 0.1) bad.push('tertabrak'); if (up !== y > 20) bad.push('tinggi ' + y); if (world.pondK(x, z) < 1.1) bad.push('kolam'); if (world.map.pits.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 3)) bad.push('corong'); if (world.map.webs.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 3)) bad.push('jaring'); if (bad.length) { fail++; console.log('  tempat', m.id, x, z, bad.join()); } }
 const only = process.argv[2], miss = Number(process.argv[3] ?? 0.25); bot.miss = miss;
const rows = []; const NAMES = { sendiri: [2], bersama: [0, 1], balapan: [3, 4] };
for (const mode of Object.keys(NAMES)) for (const m of MISSIONS) {
  if (only && !`${mode}:${m.id}`.includes(only)) continue;
  const g = new Game(world, m, NAMES[mode].map((i) => SKINS[i]), mode, { seed: 3, level: Number(process.argv[4] ?? 0) }), most = m.id === 'teman' ? 99 : Math.max(...g.cargos.map((c) => c.need)), kinRace = m.id === 'teman' && mode === 'balapan', bots = g.ants.map((_, i) => bot(kinRace ? (i ? [...GATHER[1].slice(3), ...GATHER[2].slice(8)] : [GATHER[1][1], ...GATHER[2].slice(5, 7), ...GATHER[2].slice(8)]) : GATHER[most < 2 ? 0 : most < 9 ? 1 : 2])), n = {}; let traps = 0;
  if (mode === 'bersama') bots[1] = (p, q) => { const c = noInput(), o = p.qte ?? p.trap ?? p.mash, a = q.ants[0]; if (o) { if (q.time % 0.6 < DT) c.qte.letters.push(o.letter); return c; } if (p.rail) { c.my = 1; return c; } if (p.y < -12) { p.camYaw = Math.atan2(-p.x, 107 - p.z); c.my = 1; c.act = !!p.prompt; return c; } const d = Math.hypot(a.x - p.x, a.z - p.z); p.camYaw = Math.atan2(a.x - p.x, a.z - p.z); if (d > 5) c.my = 1; c.run = true; if (a.cargo && !p.cargo && p.prompt?.text.startsWith('Bantu')) c.act = true; if (p.cargo && p.cargo.carriers[0] === p && a.cargo === p.cargo) c.act = true; return c; };
  while (g.state === 'main' && g.time < 1500) { g.update(DT, g.ants.map((p, i) => bots[i](p, g))); for (const e of g.events) { n[e.type] = (n[e.type] ?? 0) + 1; if (e.type === 'trap') traps++; } g.events.length = 0; for (const e of [...g.ants, ...g.crew, ...g.cargos, ...g.enemies]) if (![e.x, e.y, e.z].every(Number.isFinite)) throw new Error('Posisi rusak: ' + (e.type ?? e.skin?.id ?? 'semut')); }
  const r = g.result; if (!r?.ok) { fail++; const p = g.ants[0]; console.log('  berhenti di', p.x.toFixed(0), p.y.toFixed(0), p.z.toFixed(0), 'pasukan', p.crew.length, 'kantong', p.pocket.join(), p.prompt?.text, m.id, mode, 'tujuan', g.goal(p) && [g.goal(p).m.id, g.goal(p).x | 0, g.goal(p).y | 0, g.goal(p).z | 0, g.goal(p).carriers.length, g.goal(p).taken].join(), g.count(p).join('/'), '\n', ...g.ants.map((a) => JSON.stringify({ x: a.x | 0, y: a.y | 0, z: a.z | 0, v: +a.speed.toFixed(1), stun: a.stun, cargo: a.cargo?.i, mash: a.mash?.kind, trap: a.trap?.kind, trapT: a.trap?.t | 0, qte: a.qte?.kind, rail: a.rail && { ...a.rail, rail: a.rail.rail.id } })), 'meet', JSON.stringify(g.meet)); }
  rows.push({ mode, misi: m.id, selesai: !!r?.ok, detik: Math.round(g.elapsed), batas: g.limit, pasukan: r?.crew, mutu: r?.quality, bintang: r?.stars, hindar: n.dodge ?? 0, jebak: traps, tarik: n.tug ?? 0 });
}
console.table(rows); process.exit(fail ? 1 : 0);
