// Kabut volumetrik: cahaya matahari dihimpun sepanjang pandangan, terpotong bayangan sungguhan.
varying vec2 vUv; uniform sampler2D tDepth; uniform sampler2DShadow tShadow; uniform mat4 uInvVP, uShM; uniform vec3 uEye, uSun, uSunCol, uAmb; uniform float uDens, uTime, uOut, uHasSh;
void main(){
  float d = texture2D(tDepth, vUv).x; vec4 q = uInvVP * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0); vec3 w = q.xyz / q.w, r = w - uEye; float L = min(length(r), 130.0); r = normalize(r);
  float jit = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))), st = L / float(STEPS), tr = 1.0, mu = max(dot(r, uSun), 0.0), ph = 0.16 + 0.5 * pow(mu, 4.0) + 0.9 * pow(mu, 24.0); vec3 sum = vec3(0.0);
  for (int i = 0; i < STEPS; i++){
    vec3 p = uEye + r * st * (float(i) + jit); float den = uDens * (0.25 + 1.3 * exp(-max(p.y, 0.0) * 0.13)) * (0.45 + 1.1 * vnoise(p.xz * 0.055 + vec2(uTime * 0.12, p.y * 0.08 + uTime * 0.05)));
    float lit = 1.0; if (uHasSh > 0.5) { vec4 s = uShM * vec4(p, 1.0); s.xyz /= s.w; if (all(greaterThan(s.xyz, vec3(0.0))) && all(lessThan(s.xyz, vec3(1.0)))) lit = texture(tShadow, s.xyz - vec3(0.0, 0.0, 0.0012)); }
    float a = 1.0 - exp(-den * st); sum += tr * a * (uAmb + uSunCol * ph * lit * uOut); tr *= 1.0 - a;
  }
  gl_FragColor = vec4(sum, tr);
}
