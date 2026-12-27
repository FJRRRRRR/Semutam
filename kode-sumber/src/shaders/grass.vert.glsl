// Rumput bergoyang ditiup angin, merunduk di antara kamera dan semut, dan mengecil di kejauhan.
{
  vec3 b = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vec2 ab = uAnt.xz - uEye.xz; float t = clamp(dot(b.xz - uEye.xz, ab) / max(dot(ab, ab), 0.01), 0.0, 1.08), dS = length(b.xz - uEye.xz - ab * t), far = distance(b.xz, uEye.xz);
  float k = mix(0.1, 1.0, smoothstep(1.3, 3.6, dS)) * (1.0 - smoothstep(GFAR * 0.78, GFAR, far)), H = position.y; transformed.y *= k; transformed.xz *= mix(0.35, 1.0, k);
  float ph = b.x * 0.11 + b.z * 0.09, w = sin(uTime * 1.5 + ph) * 0.6 + sin(uTime * 3.7 + ph * 2.7) * 0.22; transformed.x += w * H * H * SWAY * k; transformed.z += cos(uTime * 1.2 + ph) * H * H * SWAY * 0.5 * k;
  vec2 pu = b.xz - uAnt.xz; float pd = length(pu); if (uAnt.y < 8.0) transformed.xz += (pu / (pd + 0.2)) * smoothstep(3.2, 0.4, pd) * H * 0.22;
}
