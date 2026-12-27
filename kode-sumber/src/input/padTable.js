/**
 * Urutan tombol adaptor USB PS2/PS1 dan joystick generik, dari SDL_GameControllerDB (lisensi zlib),
 * https://github.com/mdqinc/SDL_GameControllerDB. Browser tidak mengenali alat ini, jadi urutannya harus dicocokkan sendiri.
 * Tiap baris: [✕ ○ □ △ L1 R1 L2 R2 Select Start R3 atas bawah kiri kanan] (-1 = tidak ada), lalu daftar kode vendor+produk.
 */
const ROWS = [
  ['2 1 3 0 4 5 6 7 8 9 11', '00790002 00790006 00790007 0079000a 00790122 00790126 007918d2 0e8f0003 0e8f0008 0f300107 0f30010b 20bc1260 20bc1263 20bc1264 20bc2163 20bc9100 25630523 25630575 25630578 2563057a'],
  ['1 2 0 3 4 5 6 7 8 9 11', '00791800 0079181a 0079181b 06a30621 06a3f620 0e8f1114 0e8f310d 0e8f3114 0f301112 20bc5656'],
  ['2 1 3 0 6 7 4 5 9 8 11', '05e30596 05e30732 09251801 09251802 09258800 09258866 09258888 0f30010a 66668801'],
  ['0 1 3 4 6 7 8 9 10 11 14', '0079181c 0079184f 20bc504d 20bc5500 25630526 25630623'],
  ['0 1 2 3 4 5 6 7 8 9 11', '0583a009 0583b031 0c120005 13451000 13453008 146b0303'],
  ['2 1 3 0 6 7 4 5 8 9 11', '04d90002 04d90f16 08100001 08100003 11ff3341'],
  ['0 1 2 3 4 6 5 7 8 9 11', '0d9d3011 0d9d3013 0e8f0012'],
  ['2 1 3 0 6 7 4 5 8 11 10', '0e8f1006 0e8f1009 12415004'],
  ['2 1 3 0 6 7 4 5 9 8 11 12 14 15 13', '1a152262 66668802 66668804'],
  ['1 2 0 3 4 5 6 7 8 9', '00790016 00791830'],
  ['2 3 0 1 4 5 6 7 10 11 9', '056e2005 12415044'],
  ['2 1 3 0 4 5 6 7 8 9', '0e8f0013 11ff3347'],
  ['0 1 3 2 4 5 6 7 8 9 11', '0e8f310f 22ba0107'],
  ['2 3 0 1 4 6 5 7 8 9 11', '0f300110 0f300112'],
  ['2 3 0 1 4 5 6 7 8 9', '00791803'],
  ['0 1 2 3 4 5 6 7 10 11 9', '05832050'],
  ['0 2 1 3 4 5 6 7', '05832061'],
  ['0 1 4 4 6 2 7 3', '05836001'],
  ['0 1 4 5 6 2 7 3', '05836009'],
  ['2 1 0 3 6 7 4 5 9 8 11', '09250005'],
  ['2 1 3 0 5 7 4 6 9 8', '09251700'],
  ['1 2 5 6 0 3 4 7 8 9', '09252801'],
  ['2 1 3 0 5 7 4 6 9 8 11', '09258868'],
  ['2 1 3 0 6 7 4 5 8 9 11 12 14 15 13', '0b430003'],
  ['2 3 0 1 4 6 5 7 -1 9 11', '0f300111'],
  ['0 1 2 3 5 4 7 6 8 9', '0f301012'],
  ['1 2 0 3 4 5 6 7 8 10', '0f301100'],
  ['1 0 2 3 4 5 6 7 8 9 11', '0f301102'],
  ['2 3 0 1 4 5 6 7 8 9 11', '11ff3331'],
  ['2 1 3 0 4 5 6 7 8 15 11', '11ff3340'],
  ['0 2 1 3 8 9 10 11 4 5 7', '12098844'],
  ['0 2 1 3 4 6 5 7 8 9 11', '12415045'],
  ['0 1 2 3 4 6 5 7 -1 -1 11 12 14 15 13', '14fe232a'],
  ['2 1 3 0 6 7 4 5 8 9', '1d790301'],
  ['0 1 3 4 6 7 8 9 2 15 5', '20bc5052'],
  ['1 2 0 3 6 7 8 9 5 4 11 12 13 14 15', '289b0044'],
  ['2 1 3 0 6 7 4 5 8 11 10 12 14 15 13', '66660667'],
  ['2 1 3 0 4 5 6 7 8 11 10', '88880308'],
  ['14 13 15 12 10 11 8 9 0 3 2 4 6 7 5', '88880408'],
];
const TABLE = new Map(); for (const [l, ids] of ROWS) for (const k of ids.split(' ')) TABLE.set(k, l.split(' ').map(Number));

/** Chrome: "Nama (Vendor: 0810 Product: 0001)"; Firefox: "810-1-Nama". */
export function usbId(id) {
  const m = /Vendor: *([0-9a-f]{4}).*Product: *([0-9a-f]{4})/i.exec(id) ?? /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id); return m ? (m[1].padStart(4, '0') + m[2].padStart(4, '0')).toLowerCase() : '';
}
const PS2 = [2, 1, 3, 0, 6, 7, 4, 5, 8, 9, 11], GENERIC = [2, 1, 3, 0, 4, 5, 6, 7, 8, 9, 11];
export const knownPad = (id) => TABLE.has(usbId(id));
/** Tata letak untuk alat yang tidak dikenali browser: dari tabel, dari namanya, atau yang paling umum. */
export const layoutOf = (id) => TABLE.get(usbId(id)) ?? (/ps ?2|psx|twin|dual ?shock|playstation|adapt/i.test(id) ? PS2 : GENERIC);

/** Stik kanan: sebagian adaptor PS2 menukar sumbunya (tegak dulu, baru datar), sebagian memakai sumbu Rx dan Ry. */
const SWAP = new Set('0f30010a 0e8f0012 0b430003 0f30010b 08100001 0f300112 0f300110 0f300111 0e8f1009 04d90f16 22ba0107 04d90002 0f300107 0c120005 08100003 11ff3341 0e8f1006'.split(' ')), RXRY = new Set('20bc5052 20bc5500 25630526 88880308 289b0044 0079181c 12415004 0079184f'.split(' '));
export function rightStick(id, axes) { const k = usbId(id), usage = axes >= 10, a = RXRY.has(k) ? [3, 4] : usage ? [2, 5] : [2, 3]; return SWAP.has(k) ? [a[1], a[0]] : a; }
