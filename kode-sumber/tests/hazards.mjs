/** Memeriksa tiap bahaya, jalan pintas, dan pertemuan dua pemain satu per satu. */
import SKINS from '../src/data/skins.json' with { type: 'json' };
import MISSIONS from '../src/data/missions.json' with { type: 'json' };
import { Game, noInput } from '../src/game/Game.js';
import { World } from '../src/world/World.js';

const world = new World(), DT = 1 / 60; let bad = 0;
const ok = (name, v, info = '') => { if (!v) bad++; console.log(v ? 'ok   ' : 'GAGAL', name, info); };
const make = (mode = 'sendiri', skins = [2], m = 0) => { m = [0, 6, 12][m] ?? m; const g = new Game(world, MISSIONS[m], skins.map((i) => SKINS[i]), mode, { seed: 1 }); g.log = []; return g; };
const run = (g, sec, fn = () => []) => { for (let i = 0; i < sec / DT && g.state === 'main'; i++) { const c = fn(i * DT) ?? []; g.update(DT, [c[0] ?? noInput(), c[1] ?? noInput()]); g.log.push(...g.events); g.events.length = 0; } };
const until = (g, sec, test, fn) => { let t = 0; while (t < sec && !test()) { run(g, DT, fn); t += DT; } return t; };
const army = (g, p, n) => g.crew.slice(0, n).forEach((c) => { c.x = p.x; c.z = p.z; c.y = p.y; c.camp.done = true; c.join(p); });
const press = (p) => { const c = noInput(), o = p.qte ?? p.mash ?? p.trap; if (o) c.qte.letters.push(o.letter); return c; };

// Waktu lepas dari jebakan sesuai jumlah teman.
for (const [n, want] of [[0, 12], [1, 5], [3, 2]]) { const g = make(), p = g.ants[0]; p.warp(-10, 50); army(g, p, n); p.startTrap('jaring', g.webs[0]); const t = until(g, 20, () => !p.trap); ok(`lepas dengan ${n} teman`, Math.abs(t - want) < 0.4, t.toFixed(1) + ' dtk'); }
// Tiap musuh: berhasil menghindar, gagal menghindar, lalu lepas dengan benda.
const spots = { pasir: [-21, 90, 'ranting'], jaring: [-87, 27.6, 'embun'], belalang: [-67, 66, 'roti'], kadal: [-72, 36, 'roti'], katak: [40, 23, 'roti'], ayam: [15, -24, 'gula'] };
for (const [kind, [x, z, cure]] of Object.entries(spots)) for (const good of [true, false]) {
  const g = make(), p = g.ants[0]; p.warp(x, z); p.y = world.height(x, z, 4); let warned = 0;
  if (good) { until(g, 25, () => { warned = Math.max(warned, p.threat.lv); return g.log.some((e) => e.type === 'dodge') || p.trap; }, () => [p.qte && p.qte.t > 0.3 ? press(p) : null]); ok(`${kind}: hindar`, !p.trap && g.log.some((e) => e.type === 'dodge'), `insting ${warned}`); }
  else { until(g, 25, () => p.trap); const k = p.trap?.kind; p.pocket = [cure]; run(g, DT * 2, () => [{ ...noInput(), use: true, save: true }]); ok(`${kind}: terjebak lalu lepas dengan ${cure}`, k === kind && !p.trap); run(g, 4); ok(`${kind}: tidak langsung terjebak lagi`, !p.trap); }
}
// Jalan pintas dua arah.
for (const r of world.rails) for (const end of [0, 1]) { const g = make(), p = g.ants[0], e = end ? r.exitB : r.exitA; g.wind.t = 999; p.warp(e[0], e[1]); if (r.at(end ? r.len : 0).p[1] < -12) p.y = -30; g.enterRail(p, r, end); run(g, 60 * 0 + DT, () => [{ ...noInput(), my: 1 }]); g.water.t = 0; const t = until(g, 40, () => !p.rail, () => [{ ...noInput(), my: 1 }]); const goal = end ? r.exitA : r.exitB; run(g, 0.3); ok(`${r.name} dari ujung ${end ? 'B' : 'A'}`, !p.rail && Math.hypot(p.x - goal[0], p.z - goal[1]) < 1.5, `${t.toFixed(1)} dtk, y ${p.y.toFixed(1)}`); }
// Masuk mulut jalan pintas lewat tombol aksi.
for (const r of world.rails) for (const end of [0, 1]) { const g = make(), p = g.ants[0], e = end ? r.exitB : r.exitA; p.warp(e[0], e[1]); p.immune = 1; if (r.at(end ? r.len : 0).p[1] < -12) p.y = -30; run(g, DT); ok(`tombol masuk ${r.name} ${end ? 'B' : 'A'}`, p.prompt?.text === r.ends[end], p.prompt?.text); }
{ const g = make(), p = g.ants[0]; g.wind.t = 999; g.enterRail(p, world.railById.selang, 0); g.water.t = 13.5; until(g, 6, () => !p.rail, () => [{ ...noInput(), my: 1 }]); ok('selang: air mendorong keluar', !p.rail && Math.hypot(p.x - 79, p.z - 28) < 6); }
{ const g = make(), p = g.ants[0]; g.enterRail(p, world.railById.pagar, 0); p.rail.s = 60; g.wind.t = 0.5; run(g, 4); ok('pagar: angin menjatuhkan', !p.rail && p.y < 3, `y ${p.y.toFixed(1)}`); }
// Bertemu di dalam pipa.
const face = (mode, skins) => { const g = make(mode, skins), [a, b] = g.ants, r = world.railById.pipa; g.enterRail(a, r, 0); g.enterRail(b, r, 1); a.rail.s = 30; b.rail.s = 50; return g; }, fwd = () => ({ ...noInput(), my: 1 });
{ const g = face('bersama', [0, 1]), [a, b] = g.ants; let blue = false; until(g, 9, () => g.meet, () => { blue ||= a.threat.lv === 3; return [fwd(), fwd()]; }); ok('kerja sama: petir biru dan bertemu', blue && g.meet); run(g, DT * 2, () => [{ ...fwd(), act: true }, fwd()]); ok('kerja sama: saling lewat', a.rail.s > b.rail.s); run(g, 20, () => [fwd(), fwd()]); ok('kerja sama: keduanya keluar', !a.rail && !b.rail); }
{ const g = face('balapan', [2, 5]), [a, b] = g.ants; until(g, 9, () => g.meet?.duel, () => [fwd(), fwd()]); ok('balapan: adu dorong mulai', !!g.meet?.duel); const t = until(g, 9, () => !g.meet, (() => { let k = 0; return () => [++k % 18 === 0 ? press(a) : null, null]; })()); ok('balapan: adu dorong selesai', t < 6 && b.rail?.slide, t.toFixed(1) + ' dtk'); run(g, 12, () => [fwd(), null]); ok('balapan: yang kalah keluar', !b.rail); }
{ const g = face('balapan', [2, 5]), [a, b] = g.ants; a.pocket = ['roti']; until(g, 9, () => g.meet, () => [fwd(), fwd()]); run(g, DT * 3, () => [{ ...fwd(), act: true }, fwd()]); ok('balapan: bayar upah lewat', a.rail.s > b.rail.s && b.pocket.length === 1); }
// Adu tarik dengan semut merah.
for (const n of [6, 0]) { const g = make('sendiri', [2], 1), p = g.ants[0], c = g.cargos[0]; p.warp(80, 78); army(g, p, n); c.x = 80; c.z = 81; c.y = p.y; run(g, DT); g.grab(c, p); let k = 0; const t = until(g, 20, () => g.log.some((e) => e.type === 'tugwin' || e.type === 'tuglose'), () => [n && ++k % 24 === 0 ? press(p) : null]); ok(`adu tarik dengan ${n} teman`, g.log.some((e) => e.type === (n ? 'tugwin' : 'tuglose')), t.toFixed(1) + ' dtk'); if (!n) { run(g, 3); ok('barang dibawa semut merah', c.taken); p.x = c.x; p.z = c.z + 3; run(g, DT * 2, () => [{ ...noInput(), act: true }]); ok('barang bisa direbut lagi', p.cargo === c); } }
{ const g = make('sendiri', [2], 1), p = g.ants[0], c = g.cargos[0]; p.warp(-20, -20); p.y = 3; g.grab(c, p); run(g, 1, () => [fwd()]); p.pocket = []; p.startTrap('ayam', g.rooster); run(g, DT, () => [{ ...noInput(), use: true, save: true }]); ok('menggigit barang untuk kabur', !p.trap && c.quality < 1, 'mutu ' + c.quality); }
{ const g = make(), p = g.ants[0]; p.warp(30.5, 44); p.y = -0.4; run(g, 5); ok('daun teratai tenggelam', p.wet, `y ${p.y.toFixed(1)}`); }
{ const g = make('bersama', [0, 1], 2), [a, b] = g.ants, c = g.cargos[0]; a.warp(34, -101); a.y = 28; b.warp(36, -101); b.y = 28; run(g, DT, () => [{ ...noInput(), act: true }]); run(g, DT, () => [null, { ...noInput(), act: true }]); g.updateCargoStrength(); ok('dua pemain mengangkat bersama', c.carriers.length === 2 && c.str === 2.5, 'kekuatan ' + c.str); }
{ const g = make(); g.elapsed = g.limit - 0.5; run(g, 1); ok('waktu habis', g.result && !g.result.ok); }
// Barang selalu bisa dibawa; makin sedikit semut makin lambat.
{ const v = [0, 2, 4, 6].map((n) => { const g = make('sendiri', [2], 1), p = g.ants[0], c = g.cargos[0]; p.warp(-20, -28); p.y = 3; army(g, p, n); run(g, DT); g.grab(c, p); g.enemies = []; const z = p.z; p.camYaw = 0; run(g, 4, () => [fwd()]); return p.z - z; }); ok('makin sedikit semut makin lambat', v[0] > 2 && v.every((q, i) => !i || q > v[i - 1]), v.map((q) => q.toFixed(1)).join(' < ')); }
// Mulut lubang belum cukup: barang harus sampai ke Ratu, dan semua barang harus diantar.
for (const m of [0, 1, 2]) { const g = make('sendiri', [2], m), p = g.ants[0]; g.enemies = []; for (const c of g.cargos) { p.warp(2, 106); army(g, p, 8); c.x = p.x; c.z = p.z; c.y = p.y; g.grab(c, p); run(g, 1); const mouth = c.done; g.enterRail(p, world.railById.sarang, 1); until(g, 60, () => !p.rail, () => [fwd()]); until(g, 20, () => c.done || g.state !== 'main', () => { p.camYaw = Math.atan2(-p.x, 121 - p.z); return [fwd()]; }); ok(`${g.mission.id}: diterima Ratu, bukan di mulut lubang`, !mouth && c.done); } ok(`${g.mission.id}: selesai setelah ${g.cargos.length} barang`, g.result?.ok && g.result.sent === g.cargos.length); }
{ const g = make(), p = g.ants[0]; p.warp(3, 96); g.enemies = []; ok('kantong muat 10', Array.from({ length: 11 }, () => p.take('ranting')).filter(Boolean).length === 10); for (const k of ['ranting', 'embun', 'daun', 'roti', 'gula', 'biskuit']) { p.pocket = [k]; p.sel = 0; run(g, DT, () => [{ ...noInput(), use: true }]); ok(`${k} bisa dikeluarkan`, p.pocket.length === 0); } const n = g.items.filter((i) => i.once).length; run(g, 1); p.warp(3, 90); run(g, DT); p.warp(3, 98.2); run(g, 0.2); ok('barang buangan bisa diambil lagi', n === 2 && p.pocket.length === 2, p.pocket.join()); }
{ const g = make(), p = g.ants[0]; p.startQte('ayam', 3, null, () => {}, () => {}); g.finish(null); ok('tantangan hilang saat misi selesai', !p.qte && !p.trap && !p.mash); }
{ const g = make('balapan', [2, 3]), [a, b] = g.ants, r = world.railById.sarang; g.enemies = []; for (const p of [a, b]) p.warp(2, 106); g.enterRail(a, r, 1); g.enterRail(b, r, 1); a.rail.s = 6; b.rail.s = 8; ok('dua pemain searah bisa keluar lorong', until(g, 12, () => !a.rail && !b.rail, () => [fwd(), fwd()]) < 11); }
console.log(bad ? `${bad} gagal` : 'Semua lolos'); process.exit(bad ? 1 : 0);
