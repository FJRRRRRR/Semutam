import ITEMS from '../data/items.json' with { type: 'json' };
import { clamp01 } from '../core/math.js';
import { esc, fmt, icon, keyFor, qteFace } from './glyph.js';

const TRAPS = { pasir: 'Terseret undur-undur', jaring: 'Terjerat jaring', belalang: 'Dicengkeram belalang', kadal: 'Ekor kadal menahanmu', katak: 'Kena lidah katak', ayam: 'Terinjak cakar ayam' }, QTES = { pasir: 'Panjat keluar!', jaring: 'Hindari jaring!', belalang: 'Belalang menyergap!', kadal: 'Kadal menerkam!', katak: 'Lidah katak!', ayam: 'Patukan ayam!', merah: 'Semut merah!', angin: 'Pegangan, angin kencang!', air: 'Air datang!' };
const HTML = `<div class="goal"><i class="gi"></i><div><b class="gt"></b><span class="gs"></span></div></div>
<div class="toasts"></div>
<div class="pocket"><div class="slots"></div><div class="stam"><i></i></div><span class="pk"></span></div>
<div class="act"><div class="pr"><span class="pk1"></span><div><b></b><small></small><em class="bar"><i></i></em></div></div></div>
<div class="chal"><span class="ct"></span><button type="button" class="qbtn" tabindex="-1"><svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="r" cx="50" cy="50" r="44" pathLength="100"/></svg><span class="face"></span></button><em class="bar big"><i></i></em><span class="cs"></span></div>
<canvas class="mini" width="300" height="300"></canvas>`;

/** Tampilan satu pemain. Hanya menulis ke DOM saat isinya berubah. */
export class Hud {
  constructor(root, i, map, input) {
    this.i = i; this.map = map; this.input = input; const e = (this.el = document.createElement('section')); e.className = 'hud'; e.dataset.p = i; e.innerHTML = HTML; root.append(e); this.q = (s) => e.querySelector(s); this.c = new Map(); this.t = 0;
    this.q('.qbtn').addEventListener('pointerdown', (ev) => { ev.preventDefault(); input.T.qte = true; }); this.q('.slots').addEventListener('pointerdown', (ev) => { const k = ev.target.closest('[data-n]'); if (k && this.p && +k.dataset.n < this.p.pocket.length) this.p.sel = +k.dataset.n; });
  }
  set(k, v, fn) { if (this.c.get(k) === v) return; this.c.set(k, v); fn(v); }
  html(s, v) { this.set(s, v, () => (this.q(s).innerHTML = v)); }
  cls(s, name, on) { this.set(s + name, on, () => (s ? this.q(s) : this.el).classList.toggle(name, on)); }
  sx(s, v) { this.set(s + 'x', Math.round(v * 200), () => (this.q(s).style.transform = `scaleX(${clamp01(v)})`)); }
  reset() { this.c.clear(); this.q('.toasts').innerHTML = ''; }
  toast(t) { const L = this.q('.toasts'), old = [...L.children].find((d) => d.textContent === t); old?.remove(); const d = document.createElement('div'); d.textContent = t; L.append(d); while (L.children.length > 3) L.firstChild.remove(); setTimeout(() => d.remove(), 3400); }
  update(g, dt) {
    const p = (this.p = g.ants[this.i]), hint = this.input.hint(this.i), G = g.goal(p), q = p.qte, t = p.trap, m = p.mash, race = g.mode === 'balapan', kin = g.mission.id === 'teman', [dn, all] = g.count(p); this.html('.gi', icon(G?.m.id ?? 'semut'));
    this.html('.gt', kin ? (dn < all ? 'Kumpulkan saudaramu' : p.y < -12 ? 'Bawa ke depan Ratu' : 'Pulang masuk lubang ke Ratu') : G.taken ? 'Barang dicuri semut merah!' : p.cargo ? (p.y < -12 ? 'Bawa ke depan Ratu' : 'Bawa masuk lubang ke Ratu') : G.carriers.length ? 'Bantu temanmu mengangkat' : `Ambil ${esc(G.m.name.toLowerCase())}`); const str = p.cargo ? G.str : g.strengthOf(p), have = Math.floor(str * 10) / 10;
    this.html('.gs', `${kin ? 'Sudah ikut' : 'Sudah diantar'} ${dn} dari ${all}<br>` + (G?.need > 1 ? `<span class="${str >= G.need ? 'ok' : ''}">Tenaga ${String(have).replace('.', ',')} dari ${G.need}</span>${p.crew.length ? `, ${p.crew.length} teman` : ''}${p.cargo && str < G.need ? ', berat!' : ''}` : esc(g.world.placeName(p.x, p.z, p.y)))); this.cls('.goal', 'warn', !!G?.taken);
    this.html('.slots', Array.from({ length: p.skin.pocket }, (_, i) => `<i data-n="${i}" class="${p.pocket[i] ? 'has' : ''}${i === p.sel && p.pocket.length ? ' sel' : ''}">${p.pocket[i] ? icon(p.pocket[i]) : ''}</i>`).join('')); this.html('.pk', p.pocket.length ? `${esc(ITEMS.types[p.pocket[p.sel]]?.name ?? '')} ${keyFor(hint, 'use')} ${ITEMS.types[p.pocket[p.sel]]?.food ? 'lempar' : p.pocket[p.sel] === 'daun' ? 'menyamar' : 'buang'}` : 'Kantong pipi kosong'); this.sx('.stam i', p.stam); this.cls('.stam', 'low', p.tired);
    const busy = q || t || m, r = !busy && g.state === 'main' ? p.prompt : null; this.cls('.act', 'on', !!r); if (r) { this.html('.pk1', r.go ? keyFor(hint, 'act') || (hint === 'touch' ? '<kbd>Aksi</kbd>' : '') : ''); this.html('.pr b', esc(r.text)); this.html('.pr small', esc(r.sub ?? '')); this.cls('.act', 'quiet', !!r.quiet); this.cls('.act', 'prog', !!r.prog); if (r.prog) this.sx('.pr .bar i', r.prog); }
    const o = q ?? t ?? m; this.cls('.chal', 'on', !!o); if (o) {
      this.html('.face', qteFace(hint, o)); this.html('.ct', q ? QTES[q.kind] ?? 'Awas!' : t ? TRAPS[t.kind] ?? 'Terjebak!' : m.kind === 'dorong' ? 'Adu dorong!' : 'Tarik-menarik!'); this.cls('.chal', 'qte', !!q); this.cls('.chal', 'tug', !!m);
      const item = t && (t.cure ? `Pakai ${ITEMS.types[t.cure].name.toLowerCase()}` : t.bite ? 'Gigit barang supaya lepas' : ''), sk = hint === 'pad' ? '<kbd>L1</kbd>' : keyFor(hint, 'use'); this.html('.cs', t ? `${t.partner ? 'Temanmu sedang menolong' : t.help ? `${t.help} teman menarikmu` : 'Tekan terus, atau tunggu ditolong'}${item ? `<br>${sk} ${item}` : ''}` : m ? 'Tekan tombol yang muncul secepatnya' : ''); if (t) this.sx('.big i', t.prog); if (m) this.sx('.big i', (m.v + 1) / 2);
      this.cls('.qbtn', 'bad', (q?.wrong ?? 0) > 0); if (q?.wrong) q.wrong -= dt; if (o.good) o.good = Math.max(0, o.good - dt); this.cls('.qbtn', 'good', (o.good ?? 0) > 0); const off = q ? Math.round((q.t / q.dur) * 100) : 0; this.set('ring', off, () => (this.q('.r').style.strokeDashoffset = off));
      const pos = hint === 'touch' && q ? Math.round(o.spot * 100) : -1; this.set('pos', pos, () => { const S = this.q('.chal').style; S.setProperty('--qx', pos < 0 ? '0vw' : `${(pos - 50) * 0.32}vw`); S.setProperty('--qy', pos < 0 ? '0vh' : `${((pos * 7) % 100 - 50) * 0.18}vh`); });
    }
    this.cls('', 'danger', p.threat.lv === 2 || !!q); if ((this.t -= dt) <= 0) { this.t = 0.09; this.map.mini(this.q('.mini'), g, p); }
  }
}
/** Bagian bersama: matahari sebagai penunjuk waktu. */
export class SunBar {
  constructor(root) { const e = (this.el = document.createElement('div')); e.className = 'sun'; e.innerHTML = '<svg viewBox="0 0 200 74" aria-hidden="true"><path class="arc" d="M14 66A86 70 0 0 1 186 66"/><path class="arc go" pathLength="100" d="M14 66A86 70 0 0 1 186 66"/><path class="hor" d="M4 67h192"/><g class="orb"><circle r="11"/><path d="M0-17v-4M0 17v4M17 0h4M-17 0h-4M12-12l3-3M-12-12l-3-3M12 12l3 3M-12 12l-3 3"/></g></svg><b></b><span></span>'; root.append(e); this.b = e.querySelector('b'); this.s = e.querySelector('span'); this.orb = e.querySelector('.orb'); this.go = e.querySelector('.go'); }
  update(g, wins) { const race = g.mode === 'balapan', d = g.day, a = Math.PI * (1 - d), t = g.timed ? fmt(Math.ceil(g.left)) : String(Math.round(d * 100)); if (t !== this.t) { this.t = t; this.b.textContent = g.timed ? t : ''; this.orb.setAttribute('transform', `translate(${100 + Math.cos(a) * 86},${66 - Math.sin(a) * 70 + 1})`); this.go.style.strokeDashoffset = 100 - d * 100; this.el.classList.toggle('low', g.left < 30); this.el.classList.toggle('dusk', d > 0.7); this.s.textContent = race ? `Menang ${wins[0]} lawan ${wins[1]}` : g.timed ? 'sampai matahari terbenam' : 'Tanpa batas waktu'; } }
}
