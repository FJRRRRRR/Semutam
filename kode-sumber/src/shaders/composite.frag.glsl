varying vec2 vUv; uniform sampler2D t, tAO, tFog, tB1, tB2; uniform vec2 uPx; uniform float uT, uBoost, uAspect, uHurt, uBloom, uDanger;
float hh(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){
  vec2 c = vUv - vec2(0.5, 0.52); float r = length(c * vec2(min(uAspect, 1.6) / 1.35, 1.0)); vec3 s = texture2D(t, vUv).rgb;
  if (uBoost > 0.01) { for (int i = 1; i < 6; i++) s += texture2D(t, vUv - c * uBoost * smoothstep(0.2, 0.8, r) * 0.05 * float(i) / 5.0).rgb; s /= 6.0; }
  float ao = 0.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) ao += texture2D(tAO, vUv + vec2(float(x), float(y)) * uPx * 1.5).r; ao /= 9.0; s *= mix(vec3(0.16, 0.12, 0.14), vec3(1.0), ao);
  vec4 f = vec4(0.0); for (int i = 0; i < 4; i++) f += texture2D(tFog, vUv + (vec2(float(i & 1), float(i >> 1)) - 0.5) * uPx * 3.0); f *= 0.25; s = s * f.a + f.rgb;
  s += (texture2D(tB1, vUv).rgb * 0.55 + texture2D(tB2, vUv).rgb * 0.75) * uBloom;
  // Nada warna: bayangan agak ungu, terang agak jingga, lalu sudut digelapkan.
  float l = dot(s, vec3(0.3, 0.6, 0.1)); s = mix(vec3(l), s, 1.08); s *= mix(vec3(0.93, 0.95, 1.07), vec3(1.05, 1.0, 0.93), smoothstep(0.02, 0.7, l));
  s *= 1.0 - smoothstep(0.38, 1.05, r) * 0.46; s = mix(s, vec3(0.42, 0.05, 0.02), max(uHurt, uDanger * (0.35 + 0.2 * sin(uT * 9.0))) * smoothstep(0.35, 0.95, r) * 0.6);
  gl_FragColor = vec4(s + (hh(dot(gl_FragCoord.xy, vec2(0.7, 1.3)) + uT) - 0.5) * 0.004, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
