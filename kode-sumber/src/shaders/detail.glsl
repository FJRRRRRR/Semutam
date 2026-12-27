// Normal map dan roughness map diproyeksikan dari tiga arah, jadi semua bentuk mendapat tekstur tanpa UV.
varying vec3 vDP; varying vec3 vDN; varying vec3 vWP;
uniform sampler2D tDet; uniform vec4 uDet; // skala, kuat normal, variasi warna, campuran roughness
uniform vec3 uSun, uSunCol; uniform float uOut, uTime; uniform vec3 uFx; // rim, sss, kaustik
vec3 dNrm; vec4 dTex;
void detail3(vec3 p, vec3 n){
  vec3 w = pow(abs(n), vec3(5.0)); w /= (w.x + w.y + w.z); p *= uDet.x;
  vec4 a = texture2D(tDet, p.zy), b = texture2D(tDet, p.xy), c = texture2D(tDet, p.xz); dTex = a * w.x + b * w.z + c * w.y;
  dNrm = vec3(0.0, a.g - 0.5, a.r - 0.5) * w.x + vec3(b.r - 0.5, b.g - 0.5, 0.0) * w.z + vec3(c.r - 0.5, 0.0, c.g - 0.5) * w.y;
}
