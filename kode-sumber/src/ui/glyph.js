import { ICON } from '../icons/index.js';
import { KEYNAME } from '../input/Input.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const icon = (k) => ICON[k] ?? '';
export const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const PS = ['<path d="M7 7l10 10M17 7 7 17"/>', '<circle cx="12" cy="12" r="5.700"/>', '<path d="M6.800 6.800h10.400v10.400H6.800z"/>', '<path d="M12 6l6.300 11H5.700z"/>'];
/** Tombol bergambar ala PS2: 0 silang, 1 lingkaran, 2 kotak, 3 segitiga. */
export const psKey = (i) => `<span class="ps ps${i}"><svg viewBox="0 0 24 24" role="img" aria-label="${['silang', 'lingkaran', 'kotak', 'segitiga'][i]}">${PS[i]}</svg></span>`;
const PSI = { act: 0, use: 1, jump: 2, whistle: 3 };
/** Tombol untuk satu aksi, sesuai alat yang dipegang pemain. */
export function keyFor(hint, a) { if (hint === 'pad' && a in PSI) return psKey(PSI[a]); const t = KEYNAME[hint]?.[a]; return t ? `<kbd>${esc(t)}</kbd>` : ''; }
/** Tombol tantangan. */
export const qteFace = (hint, o) => (hint === 'pad' ? psKey(o.sym) : hint === 'touch' ? '<span class="tap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5a2 2 0 0 1 4 0v5l4 1a3 3 0 0 1 2 3l-1 6H9l-4-6 2-1.500 2 1.500z"/></svg></span>' : `<kbd>${o.letter}</kbd>`);
const S = { full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', pause: 'M8 5v14M16 5v14', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', sound: 'M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11', mute: 'M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5', back: 'M15 5l-7 7 7 7' };
export const line = (k) => `<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="${S[k]}"/></svg>`;
export const star = (on) => `<svg class="star${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500l2.900 6.200 6.800.8-5 4.600 1.300 6.700L12 17.500 6 20.800l1.300-6.700-5-4.600 6.800-.8z"/></svg>`;
