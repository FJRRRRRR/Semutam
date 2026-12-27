// Noise prosedural bersama.
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p, int o){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ if (i >= o) break; s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
// Riak cahaya di dasar air.
float caustic(vec2 p, float t){
  p = mod(p, 6.28318) - 250.0; float c = 1.0; vec2 i = p; const float k = 0.0052;
  for (int n = 0; n < 4; n++){ float q = t * (1.0 - 3.5 / float(n + 1)); i = p + vec2(cos(q - i.x) + sin(q + i.y), sin(q - i.y) + cos(q + i.x)); c += 1.0 / max(0.02, length(vec2(p.x / (sin(i.x + q) / k), p.y / (cos(i.y + q) / k)))); }
  c = 1.17 - pow(c / 4.0, 1.4); return min(pow(clamp(abs(c), 0.0, 1.3), 8.0), 3.0);
}
