import * as THREE from 'three';
import { clamp, lerp, makeRng } from '../core/math.js';

/** Noise gradien yang berulang mulus tiap `per` sel. */
function tileNoise(seed) {
  const r = makeRng(seed), g = new Float32Array(64 * 64 * 2); for (let i = 0; i < 4096; i++) { const a = r() * 6.2832; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
  return (x, y, per) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, d = (ix, iy, dx, dy) => { const j = ((((iy % per) + per) % per) * 64 + (((ix % per) + per) % per)) * 2; return g[j] * dx + g[j + 1] * dy; }, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(d(xi, yi, fx, fy), d(xi + 1, yi, fx - 1, fy), u), lerp(d(xi, yi + 1, fx, fy - 1), d(xi + 1, yi + 1, fx - 1, fy - 1), u), v) * 1.5; };
}
/** Peta permukaan: RG = normal, B = variasi warna, A = kekasaran (roughness). */
function detail(size, height, strength, aniso, roughAt = (h) => 1 - h * 0.45) {
  const h = new Float32Array(size * size), out = new Uint8Array(size * size * 4); let lo = 1e9, hi = -1e9;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = height(x / size, y / size); h[y * size + x] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
  const at = (a, b) => h[((b + size) % size) * size + ((a + size) % size)], k = (strength * size) / 512;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const j = (y * size + x) * 4, v = (h[y * size + x] - lo) / (hi - lo); out[j] = clamp(128 + (at(x - 1, y) - at(x + 1, y)) * k, 0, 255); out[j + 1] = clamp(128 + (at(x, y - 1) - at(x, y + 1)) * k, 0, 255); out[j + 2] = v * 255; out[j + 3] = clamp(roughAt(v), 0, 1) * 255; }
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function pebbles(n, seed, lo, vary) {
  const r = makeRng(seed), G = Array.from({ length: 256 }, () => []); for (let i = 0; i < n; i++) { const s = { x: r(), y: r(), r: lo + r() ** 3 * vary, h: 0.5 + r() }; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) G[((Math.floor(s.y * 16) + b + 16) % 16) * 16 + ((Math.floor(s.x * 16) + a + 16) % 16)].push(s); }
  return (x, y) => { let v = 0; for (const s of G[Math.floor(y * 16) * 16 + Math.floor(x * 16)]) { let dx = Math.abs(x - s.x), dy = Math.abs(y - s.y); if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy; const q = (dx * dx + dy * dy) / (s.r * s.r); if (q < 1) v += Math.sqrt(1 - q) * s.h; } return v; };
}
/** Semua permukaan dibuat dari noise prosedural; tidak ada berkas gambar. */
export function makeTextures(q) {
  const S = [128, 256, 512][q], an = [2, 4, 8][q], a = tileNoise(3), b = tileNoise(9), c = tileNoise(21), peb = pebbles(260, 77, 0.004, 0.02), pore = pebbles(420, 5, 0.006, 0.012);
  return {
    soil: detail(S, (x, y) => a(x * 6, y * 6, 6) * 0.6 + a(x * 16, y * 16, 16) * 0.45 + a(x * 40, y * 40, 40) * 0.35 + a(x * 61, y * 61, 61) * 0.25 + peb(x, y) * 0.95, 190, an, (h) => 1 - h * 0.3),
    rock: detail(S, (x, y) => { const w = b(x * 4, y * 4, 4) * 0.35; return -Math.abs(b((x + w * 0.1) * 5, y * 5, 5)) * 1.2 - Math.abs(b(x * 11, (y + w * 0.1) * 11, 11)) * 0.6 + b(x * 27, y * 27, 27) * 0.35 + b(x * 58, y * 58, 58) * 0.2; }, 230, an, (h) => 0.98 - h * 0.35),
    wood: detail(S, (x, y) => { const w = c(x * 3, y * 2, 6) * 0.12; return Math.sin((x + w) * 6.2832 * 9) * 0.25 + c((x + w) * 48, y * 3, 48) * 0.7 + c(x * 60, y * 9, 60) * 0.35; }, 170, an, (h) => 0.92 - h * 0.35),
    skin: detail(S, (x, y) => -pore(x, y) * 0.8 + a(x * 22, y * 22, 22) * 0.25 + a(x * 50, y * 50, 50) * 0.2, 130, an, (h) => 0.75 + h * 0.25),
  };
}
/** Kanvas kecil untuk daun, bulu, dan semacamnya. */
export function canvasTex(w, h, draw, mip = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = mip; if (!mip) t.minFilter = THREE.LinearFilter; return t; }
