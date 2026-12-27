// Ambient occlusion layar: seberapa banyak titik di sekitar yang menutupi cahaya.
varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uInvP; uniform vec2 uPx; uniform float uRad;
// Posisi dihitung dari tengah piksel kedalaman; di antara dua piksel hasilnya bergaris.
vec3 vpos(vec2 uv){ uv = (floor(uv / uPx) + 0.5) * uPx; float d = texture2D(tDepth, uv).x; vec4 p = uInvP * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){
  vec2 c = (floor(vUv / uPx + 0.25) + 0.5) * uPx; vec3 p = vpos(c); if (p.z < -150.0) { gl_FragColor = vec4(1.0); return; }
  vec3 a = vpos(c + vec2(uPx.x, 0.0)) - p, a2 = p - vpos(c - vec2(uPx.x, 0.0)), b = vpos(c + vec2(0.0, uPx.y)) - p, b2 = p - vpos(c - vec2(0.0, uPx.y));
  vec3 n = normalize(cross(abs(a.z) < abs(a2.z) ? a : a2, abs(b.z) < abs(b2.z) ? b : b2));
  float r = uRad * (0.6 + min(-p.z, 60.0) * 0.045), sc = r / -p.z, rot = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) * 6.2832, o = 0.0; sc = min(sc, 0.16);
  for (int i = 0; i < TAPS; i++){ float f = (float(i) + 0.5) / float(TAPS), g = rot + float(i) * 2.39996; vec2 q = c + vec2(cos(g), sin(g) * uPx.y / uPx.x) * sqrt(f) * sc; vec3 v = vpos(q) - p; float l = length(v); o += max(0.0, dot(v, n) / (l + 0.02) - 0.12) * smoothstep(r * 2.2, r * 0.4, l); }
  gl_FragColor = vec4(vec3(clamp(1.0 - o * 2.0 / float(TAPS), 0.0, 1.0)), 1.0);
}
