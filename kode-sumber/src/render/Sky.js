import * as THREE from 'three';
import { NOISE } from './materials.js';
import SKY from '../shaders/sky.frag.glsl?raw';

/** Warna hari dari siang (0) sampai matahari terbenam (1). Sedikit lebih gelap daripada Tebing Merah. */
const KEYS = [
  { t: 0, el: 50, sun: '#ffe2b8', i: 3.1, top: '#14275f', mid: '#3f5fa6', hor: '#a9b4bd', glow: '#ffcf8f', ca: '#5a6488', cb: '#d9d6dc', hemiA: '#b6bfdc', hemiB: '#5c5a35', h: 0.78, fog: 0.0032 },
  { t: 0.45, el: 32, sun: '#ffcf8c', i: 3.0, top: '#15245a', mid: '#4a5a9a', hor: '#bd9f92', glow: '#ffb868', ca: '#504d74', cb: '#e2c4b4', hemiA: '#a8acd0', hemiB: '#66502c', h: 0.7, fog: 0.0036 },
  { t: 0.78, el: 15, sun: '#ffac6a', i: 2.75, top: '#151a48', mid: '#5c4a82', hor: '#c97b52', glow: '#ff8a3c', ca: '#43345c', cb: '#e08a5c', hemiA: '#9c94b8', hemiB: '#5c4a34', h: 0.6, fog: 0.0044 },
  { t: 1, el: 4, sun: '#ffa070', i: 1.7, top: '#0c1030', mid: '#38305e', hor: '#9a4536', glow: '#ff5a26', ca: '#241d3c', cb: '#94484a', hemiA: '#8080a8', hemiB: '#40283a', h: 0.5, fog: 0.0056 },
];
const C = (s) => new THREE.Color(s);
export function daylight(day) {
  let i = 0; while (i < KEYS.length - 2 && day > KEYS[i + 1].t) i++; const a = KEYS[i], b = KEYS[i + 1], k = Math.min(1, Math.max(0, (day - a.t) / (b.t - a.t))), n = (q) => a[q] + (b[q] - a[q]) * k, c = (q) => C(a[q]).lerp(C(b[q]), k);
  const el = (n('el') * Math.PI) / 180, az = -2.35 + day * 0.5, dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
  return { dir, sun: c('sun'), i: n('i'), top: c('top'), mid: c('mid'), hor: c('hor'), glow: c('glow'), ca: c('ca'), cb: c('cb'), hemiA: c('hemiA'), hemiB: c('hemiB'), h: n('h'), fog: n('fog') };
}
/** Langit dilukis ke tekstur dan hanya digambar ulang saat matahari sudah bergeser. */
export class Sky {
  constructor(renderer, q) {
    this.r = renderer; const w = q ? 2048 : 1024; this.rt = new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, generateMipmaps: false }); this.rt.texture.mapping = THREE.EquirectangularReflectionMapping;
    this.mat = new THREE.ShaderMaterial({ uniforms: Object.fromEntries(['uSun', 'uTop', 'uMid', 'uHor', 'uGlow', 'uCloudA', 'uCloudB'].map((k) => [k, { value: null }])), vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: NOISE + SKY, depthTest: false, toneMapped: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); quad.frustumCulled = false; this.s2 = new THREE.Scene(); this.s2.add(quad); this.pm = new THREE.PMREMGenerator(renderer); this.env = null; this.last = -1; this.cam = new THREE.Camera();
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ uniforms: { t: { value: this.rt.texture }, k: { value: 1 } }, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }', fragmentShader: `varying vec3 vD; uniform sampler2D t; uniform float k; void main(){ vec3 d = normalize(vD); gl_FragColor = vec4(textureLod(t, vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5), 0.0).rgb * k, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -100;
  }
  update(day, L, scene) {
    if (Math.abs(day - this.last) < 0.012) return; const u = this.mat.uniforms; u.uSun.value = L.dir; u.uTop.value = L.top; u.uMid.value = L.mid; u.uHor.value = L.hor; u.uGlow.value = L.glow; u.uCloudA.value = L.ca; u.uCloudB.value = L.cb;
    const old = this.r.getRenderTarget(), at = this.r.autoClear; this.r.setRenderTarget(this.rt); this.r.render(this.s2, this.cam); this.r.setRenderTarget(old); this.r.autoClear = at;
    if (this.last < 0 || Math.abs(day - this.lastEnv) > 0.09) { const e = this.pm.fromEquirectangular(this.rt.texture); scene.environment = e.texture; this.env?.dispose(); this.env = e; this.lastEnv = day; } this.last = day;
  }
  dispose() { this.rt.dispose(); this.env?.dispose(); this.pm.dispose(); this.mat.dispose(); this.dome.geometry.dispose(); this.dome.material.dispose(); }
}
