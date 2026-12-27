// Tanah halaman: pasir, rumput, semanggi, dan tanah basah dicampur dari peta wilayah.
vec2 suv = (vWP.xz - uOrg.xy) * uOrg.zw; vec4 sp = texture2D(tSplat, suv); float m1 = vnoise(vWP.xz * 0.05), m2 = vnoise(vWP.xz * 0.27 + 7.0);
vec4 d1 = texture2D(tSoil, vWP.xz * 0.115), d2 = texture2D(tSoil, vWP.zx * 0.031 + 0.37), d3 = texture2D(tRock, vWP.xz * 0.06); float det = d1.b * 0.6 + d2.b * 0.4;
vec3 sand = mix(vec3(0.50, 0.34, 0.19), vec3(0.66, 0.50, 0.32), m1 * 0.6 + m2 * 0.4) * mix(0.55, 1.3, det);
vec3 lawn = mix(vec3(0.105, 0.155, 0.035), vec3(0.22, 0.27, 0.07), m2) * mix(0.55, 1.35, det); lawn = mix(lawn, vec3(0.20, 0.13, 0.07) * mix(0.6, 1.3, det), smoothstep(0.52, 0.75, m1 * 0.5 + d2.b * 0.5) * 0.7);
vec3 clov = mix(vec3(0.05, 0.12, 0.035), vec3(0.10, 0.2, 0.055), m2) * mix(0.6, 1.3, det);
float ks = smoothstep(0.3, 0.7, sp.r + (d2.b - 0.5) * 0.55 + (m2 - 0.5) * 0.15), kc = smoothstep(0.35, 0.7, sp.b + (d2.b - 0.5) * 0.4), wet = sp.g;
vec3 gc = mix(mix(lawn, clov, kc), sand, ks); gc = mix(gc, gc * vec3(0.42, 0.40, 0.42), smoothstep(0.25, 0.8, wet)); gc *= mix(0.32, 1.0, sp.a);
diffuseColor.rgb = gc; gRough = mix(mix(0.98, 0.9, ks) * mix(0.85, 1.08, d1.a), 0.28, smoothstep(0.45, 0.9, wet)); gNrm = (vec3(d1.r - 0.5, 0.0, d1.g - 0.5) * 0.85 + vec3(d2.r - 0.5, 0.0, d2.g - 0.5) * 0.8 + vec3(d3.r - 0.5, 0.0, d3.g - 0.5) * 0.25) * mix(0.8, 1.15, ks);
