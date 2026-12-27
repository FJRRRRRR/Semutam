import * as THREE from 'three';
import NOISE from '../shaders/noise.glsl?raw';
import DETAIL from '../shaders/detail.glsl?raw';
import LIGHT from '../shaders/light.glsl?raw';

/** Nilai yang dibaca semua shader; Engine mengubahnya tiap tampilan digambar. */
export const G = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uOut: { value: 1 }, uAnt: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() } };
export { NOISE };
let TEX = null, Q = 1; export const setTextures = (t, q) => { TEX = t; Q = q; }; export const quality = () => Q;

/**
 * Bahan serbaguna: tekstur prosedural, normal map, roughness map, cahaya tepi, dan cahaya tembus.
 * space 'object' dipakai benda yang bergerak supaya teksturnya tidak meluncur.
 */
export function mat({ tex = 'rock', scale = 0.12, normal = 1, vary = 0.5, rough = 0.9, roughMap = 0.6, metal = 0, env = 0.5, rim = 0.25, sss = 0, caustic = 0, space = 'world', side = THREE.FrontSide, color = '#fff', vc = true, emissive, emissiveK = 1, vert, vertHead, key = '', alphaMap, transparent = false, opacity = 1, frag = '' } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, vertexColors: vc, roughness: rough, metalness: metal, envMapIntensity: env, side, transparent, opacity }); if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = emissiveK; } if (alphaMap) { m.alphaMap = alphaMap; m.alphaTest = 0.4; }
  const U = { ...G, tDet: { value: TEX[tex] }, uDet: { value: new THREE.Vector4(scale, Q ? normal : normal * 0.7, vary, roughMap) }, uFx: { value: new THREE.Vector3(rim, sss, caustic) } }; m.userData.u = U;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); if (vert) Object.assign(s.uniforms, vert.uniforms ?? {});
    s.vertexShader = `varying vec3 vDP; varying vec3 vDN; varying vec3 vWP; uniform float uTime; uniform vec3 uAnt, uEye;\n${vertHead ?? ''}\n` + s.vertexShader;
    if (vert) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert.code);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq = vec4(transformed, 1.0); vec3 oN = objectNormal;
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq; oN = mat3(instanceMatrix) * oN;
      #endif
      vWP = (modelMatrix * wq).xyz; ${space === 'world' ? 'vDP = vWP; vDN = normalize(mat3(modelMatrix) * oN);' : 'vDP = position; vDN = objectNormal;'}`);
    s.fragmentShader = (caustic ? '#define CAUSTIC\n' : '') + s.fragmentShader.replace('void main() {', NOISE + DETAIL + 'void main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>\n detail3(vDP, normalize(vDN)); diffuseColor.rgb *= mix(1.0, 0.45 + dTex.b * 1.1, uDet.z); ${frag}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * mix(1.0, dTex.a * 1.15, uDet.w), 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', space === 'world' ? 'normal = normalize(normal + (viewMatrix * vec4(dNrm, 0.0)).xyz * uDet.y * 1.6 * faceDirection);' : 'normal = normalize(normal + dNrm * uDet.y * 1.4);')
      .replace('#include <opaque_fragment>', LIGHT + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => ['mat', space, !!caustic, key, frag.length].join(); return m;
}
/** Bayangan untuk bahan yang titiknya digerakkan shader. */
export function depthMat(vertHead, vert) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = (s) => { Object.assign(s.uniforms, G, vert.uniforms ?? {}); s.vertexShader = 'uniform float uTime; uniform vec3 uAnt, uEye;\n' + vertHead + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert.code); }; return d; }
