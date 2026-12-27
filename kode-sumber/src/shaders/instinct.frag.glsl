// Insting petir: kilatan bercabang dari sekitar kepala, paling kuat ke arah bahaya.
varying vec2 vP; varying vec2 vDir; uniform float uTime, uK; uniform vec3 uCol;
float bolt(vec2 p, float a, float len, float seed){
  vec2 d = vec2(cos(a), sin(a)); float x = dot(p, d) - 0.24, y = dot(p, vec2(-d.y, d.x)); if (x < 0.0 || x > len) return 0.0; float t = floor(uTime * 17.0) + seed * 7.0, u = x / len;
  float j = (vnoise(vec2(x * 13.0, t)) - 0.5) * 0.24 + (vnoise(vec2(x * 34.0, t + 9.0)) - 0.5) * 0.09; j *= smoothstep(0.0, 0.25, u); float w = abs(y - j), c = 0.0085 / (w + 0.003) * (1.0 - u * 0.75);
  float s = step(0.42, u) * max(0.0, 1.0 - abs(y - j - (u - 0.42) * len * 0.75 * sign(h21(vec2(seed, t)) - 0.5)) * 46.0) * 0.8; return (c + s) * smoothstep(1.0, 0.82, u);
}
void main(){
  float da = atan(vDir.y, vDir.x), fw = smoothstep(0.0, 0.25, length(vDir)), s = 0.0, r = length(vP);
  for (int i = 0; i < 9; i++){ float f = float(i), k = h21(vec2(f, floor(uTime * 9.0 + f * 0.37))); float a = f * 0.698 + sin(uTime * 2.0 + f) * 0.2, al = 0.5 + 0.5 * cos(a - da); s += bolt(vP, a, 0.2 + 0.2 * k, f) * step(0.25, k) * mix(1.0, 0.35 + al, fw); }
  s += (bolt(vP, da - 0.13, 0.72, 11.0) + bolt(vP, da + 0.13, 0.7, 12.0) + bolt(vP, da, 0.75, 13.0)) * fw * 1.2;
  float ring = 0.35 * exp(-abs(r - 0.25) * 28.0); s = (s + ring) * uK; if (s < 0.02) discard; gl_FragColor = vec4(uCol * s * 1.7 + vec3(1.0) * smoothstep(1.3, 3.2, s), min(1.0, s));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
