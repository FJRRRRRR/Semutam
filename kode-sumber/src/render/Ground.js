import * as THREE from 'three';
import GROUND from '../shaders/ground.frag.glsl?raw';
import WATER from '../shaders/water.frag.glsl?raw';
import { clamp01, fbm, polyDist, smoothstep } from '../core/math.js';
import { G, mat, NOISE } from './materials.js';

const X0 = -160, Z0 = -170, W = 320, H = 340;
/** Peta wilayah: R pasir dan jalur, G basah, B semanggi, A teduh di sekitar benda besar. */
function splat(world, n) {
  const M = world.map, out = new Uint8Array(n * n * 4), rocks = [...M.rocks.map(([x, z, r]) => [x, z, r]), ...world.bushes.map(([x, z, r]) => [x, z, r * 0.8]), [M.redNest.x, M.redNest.z, 7]];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = X0 + ((i + 0.5) / n) * W, z = Z0 + ((j + 0.5) / n) * H, k = (j * n + i) * 4; let s = 0, wet = 0, cl = 0, ao = 1;
    if (z > -60) { let d = 1e9; for (const p of world.paths) if (p.id !== 'pijak') d = Math.min(d, polyDist(x, z, p.line) - p.w / 2); s = Math.max(smoothstep(3, -1.5, d), smoothstep(M.sandZ - 8, M.sandZ + 6, z + (fbm(x * 0.06, z * 0.06, 2, 3) - 0.5) * 16)); if (Math.hypot(x - M.redNest.x, z - M.redNest.z) < 18) s = Math.max(s, smoothstep(18, 11, Math.hypot(x - M.redNest.x, z - M.redNest.z)));
      const pk = world.pondK(x, z); wet = smoothstep(1.22, 1.02, pk); if (pk < 1.3) s = Math.max(s * 0.6, smoothstep(1.3, 1.08, pk) * 0.75); for (const [a, b, r] of M.clover) cl = Math.max(cl, smoothstep(r + 3, r - 5, Math.hypot(x - a, z - b)));
      for (const [a, b, r] of rocks) ao = Math.min(ao, 0.3 + 0.7 * smoothstep(r * 0.75, r * 1.45, Math.hypot(x - a, z - b))); const e = Math.max(Math.abs(x) - 65, z + 2); if (e < 9) ao = Math.min(ao, 0.45 + 0.55 * smoothstep(-0.5, 6, Math.abs(x) < 14 ? z - 5 : e)); for (const r of world.rails) if (r.look === 'logam' || r.look === 'selang') for (let q = 0; q < r.p.length; q += 6) if (r.p[q][1] < 5) ao = Math.min(ao, 0.5 + 0.5 * smoothstep(1.5, 4.4, Math.hypot(x - r.p[q][0], z - r.p[q][2]))); }
    out[k] = clamp01(s) * 255; out[k + 1] = clamp01(wet) * 255; out[k + 2] = clamp01(cl) * 255; out[k + 3] = ao * 255;
  }
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
function chunk(world, x0, z0, w, d, step, drop = 0) {
  const nx = Math.round(w / step), nz = Math.round(d / step), pos = [], idx = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (i / nx) * w, z = z0 + (j / nz) * d; pos.push(x, world.ground(x, z) - drop, z); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) if (!i || !j || i === nx || j === nz) { const a = j * (nx + 1) + i, x = pos[a * 3], z = pos[a * 3 + 2], e = 0.6, v = new THREE.Vector3(world.ground(x - e, z) - world.ground(x + e, z), 2 * e, world.ground(x, z - e) - world.ground(x, z + e)).normalize(); n.setXYZ(a, v.x, v.y, v.z); } return g;
}
export function buildGround(world, tex, q) {
  const grp = new THREE.Group(), sp = splat(world, [192, 256, 384][q]), m = mat({ tex: 'soil', vc: false, rim: 0.06, key: 'ground' }), base = m.onBeforeCompile;
  m.onBeforeCompile = (s) => { base(s); Object.assign(s.uniforms, { tSplat: { value: sp }, tSoil: { value: tex.soil }, tRock: { value: tex.rock }, uOrg: { value: new THREE.Vector4(X0, Z0, 1 / W, 1 / H) } });
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vDP;', 'uniform sampler2D tSplat, tSoil, tRock; uniform vec4 uOrg; vec3 gNrm; float gRough;\nvarying vec3 vDP;').replace(/detail3\(vDP, normalize\(vDN\)\);[^\n]*/, GROUND).replace(/float roughnessFactor = [^\n]*/, 'float roughnessFactor = gRough;').replace(/normal = normalize\(normal \+ \(viewMatrix[^\n]*/, 'normal = normalize(normal + (viewMatrix * vec4(gNrm * 1.7, 0.0)).xyz);'); };
  const step = [1.7, 1.25, 1][q]; const add = (g) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; grp.add(o); }; for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) add(chunk(world, -132 + i * 44, -56 + j * 40, 44, 40, step));
  for (const [x, z, w, d] of [[-170, -180, 105, 126], [65, -180, 105, 126], [-180, -56, 50, 230], [130, -56, 50, 230], [-140, 142, 280, 40]]) add(chunk(world, x, z, w, d, 6, 0.4));
  { const g = new THREE.CircleGeometry(620, 40); g.rotateX(-Math.PI / 2); g.translate(0, -2.6, 0); add(g); }
  return { group: grp, sp };
}
export function buildPond(world, sky, tex, q) {
  const P = world.map.pond, pos = [], k = [], idx = [], R = 14, S = 72; for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { const a = (j / S) * 6.283185, r = (i / R) * 1.12, w = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); pos.push(P.x + Math.cos(a) * P.rx * r * w, P.level, P.z + Math.sin(a) * P.rz * r * w); k.push(r); } for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1)); g.setIndex(idx); g.computeBoundingSphere();
  const rip = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 99, 0)), m = new THREE.ShaderMaterial({ uniforms: { ...G, tSky: { value: sky }, uRip: { value: rip }, fogCol: { value: new THREE.Color() }, fogDen: { value: 0 } }, vertexShader: 'attribute float aK; varying float vK; varying vec3 vWP; void main(){ vK = aK; vWP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: NOISE + WATER, transparent: true, side: THREE.DoubleSide });
  const o = new THREE.Mesh(g, m); o.renderOrder = 2; let next = 0; o.onBeforeRender = (_r, s) => { m.uniforms.fogCol.value.copy(s.fog.color); m.uniforms.fogDen.value = s.fog.density; m.uniformsNeedUpdate = true; };
  return { mesh: o, ripple: (x, z, a = 0.6) => { rip[next].set(x, z, 0, a); next = (next + 1) % 8; }, update: (dt) => { for (const r of rip) r.z += dt; } };
}
