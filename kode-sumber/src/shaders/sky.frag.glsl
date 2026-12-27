varying vec2 vUv; uniform vec3 uSun, uTop, uMid, uHor, uGlow, uCloudA, uCloudB;
void main(){
  float th = (vUv.x - 0.5) * 6.283185, ph = (vUv.y - 0.5) * 3.14159265; vec3 d = vec3(cos(ph) * cos(th), sin(ph), cos(ph) * sin(th));
  float y = max(d.y, 0.0), s = max(dot(d, uSun), 0.0);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.24, y)); c = mix(c, uTop, smoothstep(0.18, 0.85, y));
  vec2 q = d.xz / (y + 0.09) * vec2(0.62, 1.0); float w = fbm(q * 0.55 + 3.0, 6), k = fbm(q * vec2(0.8, 1.7) + w * 1.7 + 7.0, 6), k2 = fbm(q * vec2(0.8, 1.7) + w * 1.7 + 7.0 + uSun.xz * 0.22, 6);
  float cov = smoothstep(0.42, 0.70, k) * smoothstep(0.015, 0.16, y), lit = clamp(0.55 + (k - k2) * 3.2, 0.0, 1.0);
  vec3 cl = mix(uCloudA, uCloudB, lit) + uGlow * pow(s, 6.0) * 0.5; c = mix(c, cl, cov * 0.85);
  c += uGlow * (pow(s, 5.0) * 0.24 + pow(s, 60.0) * 0.7) + uGlow * smoothstep(0.9988, 0.9995, s) * 16.0 * (1.0 - cov * 0.8);
  if (d.y < 0.0) c = mix(uHor, uHor * vec3(0.35, 0.42, 0.25), smoothstep(0.0, 0.3, -d.y));
  gl_FragColor = vec4(c, 1.0);
}
