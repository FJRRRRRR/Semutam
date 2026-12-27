import * as THREE from 'three';
import AO from '../shaders/ao.frag.glsl?raw';
import FOGV from '../shaders/fog.frag.glsl?raw';
import COMP from '../shaders/composite.frag.glsl?raw';
import { G, NOISE, setTextures } from './materials.js';
import { daylight, Sky } from './Sky.js';
import { makeTextures } from './textures.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', _v = new THREE.Vector3();
const pass = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), defines, depthTest: false, depthWrite: false, toneMapped: false });

/**
 * Renderer, matahari, langit, dan pasca-proses: ambient occlusion, kabut volumetrik, bloom, ACES.
 * Kualitas 0 rendah (tanpa bayangan dan pasca-proses), 1 sedang, 2 tinggi.
 */
export class Engine {
  constructor(canvas) {
    this.canvas = canvas; const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false })); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.96; r.shadowMap.type = THREE.PCFShadowMap;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera(); this.split = false; this.scale = 1; this.auto = true; this.ft = 16; this.slow = 0; this.q = -1;
  }
  build(q) {
    this.dispose(); this.q = q; this.scale = 1; const r = this.r, s = (this.scene = new THREE.Scene()); r.shadowMap.enabled = q > 0; this.tex = makeTextures(q); setTextures(this.tex, q);
    s.fog = new THREE.FogExp2(0xffffff, 0.003); this.sky = new Sky(r, q); s.add(this.sky.dome); this.hemi = new THREE.HemisphereLight(0xffffff, 0x555533, 1); this.sun = new THREE.DirectionalLight(0xffffff, 3); this.lamp = new THREE.PointLight(0xffc488, 0, 46, 1.15); s.add(this.hemi, this.sun, this.sun.target, this.lamp);
    if (q) { const S = this.sun, m = q === 2 ? 2048 : 1024, e = q === 2 ? 40 : 32; S.castShadow = true; S.shadow.mapSize.set(m, m); Object.assign(S.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 260 }); S.shadow.bias = -0.0006; S.shadow.normalBias = 0.06; S.shadow.radius = q === 2 ? 3.2 : 2; }
    if (q) { this.pAO = pass(AO, { tDepth: null, uInvP: new THREE.Matrix4(), uPx: new THREE.Vector2(), uRad: 1.1 }, { TAPS: q === 2 ? 14 : 8 }); this.pFog = pass(NOISE + 'precision highp sampler2DShadow;\n' + FOGV, { tDepth: null, tShadow: null, uInvVP: new THREE.Matrix4(), uShM: new THREE.Matrix4(), uEye: new THREE.Vector3(), uSun: null, uSunCol: new THREE.Color(), uAmb: new THREE.Color(), uDens: 0.004, uTime: 0, uOut: 1, uHasSh: 0 }, { STEPS: q === 2 ? 16 : 9 });
      this.pBright = pass('varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; void main(){ vec3 s = vec3(0.0); for (int i = 0; i < 4; i++) s += min(texture2D(t, vUv + (vec2(float(i & 1), float(i >> 1)) - 0.5) * uPx * 2.0).rgb, vec3(12.0)); s *= 0.25; float l = max(s.r, max(s.g, s.b)); gl_FragColor = vec4(s * smoothstep(0.95, 2.0, l), 1.0); }', { t: null, uPx: new THREE.Vector2() });
      this.pBlur = pass('varying vec2 vUv; uniform sampler2D t; uniform vec2 uD; void main(){ vec3 s = texture2D(t, vUv).rgb * 0.227; s += (texture2D(t, vUv + uD * 1.385).rgb + texture2D(t, vUv - uD * 1.385).rgb) * 0.316 + (texture2D(t, vUv + uD * 3.231).rgb + texture2D(t, vUv - uD * 3.231).rgb) * 0.0703; gl_FragColor = vec4(s, 1.0); }', { t: null, uD: new THREE.Vector2() });
      this.pComp = pass(COMP, { t: null, tAO: null, tFog: null, tB1: null, tB2: null, uPx: new THREE.Vector2(), uT: 0, uBoost: 0, uAspect: 1, uHurt: 0, uBloom: 0.7, uDanger: 0 }); this.pComp.toneMapped = true; }
    this.resize(); return s;
  }
  dispose() {
    if (!this.scene) return; this.scene.traverse((o) => { o.geometry?.dispose?.(); for (const m of [o.material, o.customDepthMaterial].flat()) if (m) { m.map?.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); }); for (const t of Object.values(this.tex)) t.dispose(); this.sky.dispose(); this.sun.shadow.map?.dispose(); this.freeRT(); for (const k of ['pAO', 'pFog', 'pBright', 'pBlur', 'pComp']) this[k]?.dispose();
  }
  freeRT() { this.rt?.depthTexture?.dispose(); for (const k of ['rt', 'rAO', 'rFog', 'b1', 'b1b', 'b2', 'b2b']) { this[k]?.dispose(); this[k] = null; } }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, cap = [1, 1.25, this.split ? 1.4 : 1.8][this.q], vw = this.split ? w / 2 : w; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, cap) * this.scale); this.r.setSize(w, h, false); this.freeRT(); this.aspect = vw / h; const d = this.r.getDrawingBufferSize(new THREE.Vector2());
    if (this.q > 0) { const X = this.split ? Math.ceil(d.x / 2) : d.x, Y = d.y, H = { type: THREE.HalfFloatType, depthBuffer: false }, mk = (k, o = H) => new THREE.WebGLRenderTarget(Math.max(2, Math.ceil(X / k)), Math.max(2, Math.ceil(Y / k)), o); const dt = new THREE.DepthTexture(X, Y, THREE.UnsignedIntType); this.rt = new THREE.WebGLRenderTarget(X, Y, { type: THREE.HalfFloatType, samples: this.q === 2 ? 4 : 2, depthTexture: dt }); this.rAO = mk(this.q === 2 ? 1.5 : 2, { depthBuffer: false }); this.rFog = mk(3); this.b1 = mk(4); this.b1b = mk(4); this.b2 = mk(12); this.b2b = mk(12); this.px = new THREE.Vector2(1 / X, 1 / Y); }
    return this.aspect;
  }
  setDay(day) { this.day = daylight(day); this.sky.update(day, this.day, this.scene); G.uSun.value.copy(this.day.dir); }
  run(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  render(views, dt) {
    G.uTime.value = (G.uTime.value + dt) % 3600; const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, r = this.r; r.setScissorTest(views.length > 1);
    views.forEach((v, i) => { const x = Math.round((w * i) / views.length), x2 = Math.round((w * (i + 1)) / views.length); this.draw(v, x, x2 - x, h); });
  }
  /** Gelap di bawah tanah dan teduh di dalam rumah diatur per tampilan. */
  draw(v, x, w, h) {
    const D = this.day, r = this.r, un = v.under ?? 0, ind = v.indoor ?? 0, out = 1 - un, s = this.scene; v.before?.();
    G.uAnt.value.copy(v.ant); G.uEye.value.copy(v.cam.position); G.uSunCol.value.copy(D.sun).multiplyScalar(D.i / 3); G.uOut.value = out * (1 - ind * 0.6);
    this.sun.color.copy(D.sun); this.sun.intensity = D.i * out; this.hemi.intensity = D.h * (1 - ind * 0.18) * (this.q ? 1 : 1.35) * (1 + un * 0.25); this.hemi.color.copy(D.hemiA).lerp(_c1, ind * 0.85).lerp(_c2, un); this.hemi.groundColor.copy(D.hemiB).lerp(_c3, un); s.environmentIntensity = 0.5 * (1 - un * 0.6) * (1 - ind * 0.45); this.lamp.intensity = un * 70; this.lamp.position.copy(v.ant).addScaledVector(v.up ?? _up, v.ant.y < -20 && v.up?.y > 0.9 ? 5 : 2.6);
    s.fog.color.copy(D.hor).lerp(_c4, un).lerp(_c5, ind * 0.6); s.fog.density = (this.q ? D.fog * 0.45 : D.fog) + un * 0.006; this.sky.dome.visible = un < 0.98;
    const sh = this.sun.shadow; if (this.q) { const step = ((sh.camera.right - sh.camera.left) / sh.mapSize.x) * 8, f = _v.copy(v.focus); f.set(Math.round(f.x / step) * step, Math.round(f.y / step) * step, Math.round(f.z / step) * step); this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(D.dir, 140); } else { this.sun.target.position.set(0, 0, 0); this.sun.position.copy(D.dir).multiplyScalar(100); }
    if (!this.rt) { r.setRenderTarget(null); r.setViewport(x, 0, w, h); r.setScissor(x, 0, w, h); r.render(s, v.cam); return; }
    r.setScissorTest(false); r.setRenderTarget(this.rt); r.render(s, v.cam); const cam = v.cam, depth = this.rt.depthTexture, u = (p) => p.uniforms;
    u(this.pAO).tDepth.value = depth; u(this.pAO).uInvP.value.copy(cam.projectionMatrixInverse); u(this.pAO).uPx.value.copy(this.px); this.run(this.pAO, this.rAO);
    const F = u(this.pFog), map = sh.map?.depthTexture ?? null; F.tDepth.value = depth; F.uInvVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); F.uEye.value.copy(cam.position); F.uSun.value = D.dir; F.uSunCol.value.copy(D.sun).multiplyScalar(D.i * 0.62); F.uAmb.value.copy(s.fog.color).multiplyScalar(0.42 * (1 - un * 0.6)); F.uDens.value = D.fog * 1.5 * (1 + ind * 0.5) + un * 0.012; F.uTime.value = G.uTime.value; F.uOut.value = out; F.tShadow.value = map; F.uHasSh.value = map && map.compareFunction ? 1 : 0; if (F.uHasSh.value) F.uShM.value.copy(sh.matrix); this.run(this.pFog, this.rFog);
    u(this.pBright).t.value = this.rt.texture; u(this.pBright).uPx.value.copy(this.px); this.run(this.pBright, this.b1); const B = u(this.pBlur), blur = (a, b, k) => { for (const i of k) { B.t.value = a.texture; B.uD.value.set(i / a.width, 0); this.run(this.pBlur, b); B.t.value = b.texture; B.uD.value.set(0, i / a.height); this.run(this.pBlur, a); } }; blur(this.b1, this.b1b, [1, 1.6]); B.t.value = this.b1.texture; B.uD.value.set(0, 0); this.run(this.pBlur, this.b2); blur(this.b2, this.b2b, [1, 1.7]);
    const C = u(this.pComp); C.t.value = this.rt.texture; C.tAO.value = this.rAO.texture; C.tFog.value = this.rFog.texture; C.tB1.value = this.b1.texture; C.tB2.value = this.b2.texture; C.uPx.value.copy(this.px); C.uT.value = G.uTime.value % 100; C.uBoost.value = v.boost ?? 0; C.uAspect.value = this.aspect; C.uHurt.value = v.hurt ?? 0; C.uDanger.value = v.danger ?? 0;
    r.setRenderTarget(null); r.setScissorTest(true); r.setViewport(x, 0, w, h); r.setScissor(x, 0, w, h); this.quad.material = this.pComp; r.render(this.qs, this.qc);
  }
  /** Turunkan resolusi otomatis bila frame terus-menerus lambat. */
  adapt(ms) { if (!this.auto) return; this.ft = this.ft * 0.95 + ms * 0.05; this.slow = this.ft > 24 ? this.slow + ms : this.ft < 18 ? Math.max(0, this.slow - ms) : this.slow; if (this.slow > 2500 && this.scale > 0.55) { this.scale = Math.max(0.55, this.scale - 0.15); this.slow = 0; this.ft = 16; this.resize(); } }
}
const _up = new THREE.Vector3(0, 1, 0), _c1 = new THREE.Color('#ffdcae'), _c2 = new THREE.Color('#ffd2a4'), _c3 = new THREE.Color('#5a4030'), _c4 = new THREE.Color('#1c100a'), _c5 = new THREE.Color('#6d5a48');
