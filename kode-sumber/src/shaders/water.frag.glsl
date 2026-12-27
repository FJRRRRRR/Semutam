// Air kolam: pantulan langit, dasar yang membias dengan riak cahaya, dan lingkaran riak di bawah daun.
varying vec3 vWP; varying float vK; uniform float uTime, uOut; uniform vec3 uSun, uSunCol, uEye; uniform sampler2D tSky; uniform vec4 uRip[8]; uniform vec3 fogCol; uniform float fogDen;
float hgt(vec2 p){ float h = vnoise(p * 0.55 + uTime * 0.35) + 0.5 * vnoise(p * 1.4 - uTime * 0.5) + 0.22 * vnoise(p * 3.6 + uTime * 0.9); for (int i = 0; i < 8; i++){ float d = length(p - uRip[i].xy), a = uRip[i].z; h += uRip[i].w * sin(d * 3.2 - a * 9.0) * exp(-abs(d - a * 3.4) * 0.9) * exp(-a * 1.3); } return h; }
void main(){
  vec2 p = vWP.xz; float e = 0.08, h = hgt(p); vec3 n = normalize(vec3(-(hgt(p + vec2(e, 0.0)) - h) / e * 0.13, 1.0, -(hgt(p + vec2(0.0, e)) - h) / e * 0.13)), V = normalize(uEye - vWP), R = reflect(-V, n); R.y = abs(R.y);
  float F = 0.03 + 0.97 * pow(1.0 - max(dot(V, n), 0.0), 5.0), depth = smoothstep(1.0, 0.35, vK) * 4.0; vec2 q = p + n.xz * depth * 1.4 - V.xz / max(V.y, 0.25) * depth * 0.35;
  vec3 bed = mix(vec3(0.21, 0.17, 0.10), vec3(0.03, 0.10, 0.10), smoothstep(0.0, 3.2, depth)) * (0.6 + 0.7 * vnoise(q * 0.8)); float ca = caustic(q * 0.42, uTime * 0.7); bed += uSunCol * vec3(0.55, 0.75, 0.6) * ca * 0.55 * exp(-depth * 0.35) * uOut; bed = mix(bed, vec3(0.02, 0.085, 0.09), 1.0 - exp(-depth * 0.42));
  vec3 sky = textureLod(tSky, vec2(atan(R.z, R.x) * 0.15915494 + 0.5, asin(clamp(R.y, -1.0, 1.0)) * 0.31830989 + 0.5), 2.0).rgb; vec3 c = mix(bed, sky, F); c += uSunCol * pow(max(dot(R, uSun), 0.0), 260.0) * 9.0;
  float foam = smoothstep(0.94, 1.0, vK + (vnoise(p * 2.2 + uTime * 0.3) - 0.5) * 0.1); c = mix(c, vec3(0.5, 0.52, 0.42), foam * 0.35);
  float d = length(uEye - vWP); c = mix(c, fogCol, 1.0 - exp(-d * d * fogDen * fogDen)); gl_FragColor = vec4(c, 0.96);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
