// Cahaya tepi (fresnel), cahaya tembus (subsurface), dan pantulan riak air.
{
  vec3 vV = normalize(vViewPosition), sL = normalize((viewMatrix * vec4(uSun, 0.0)).xyz); float fr = pow(1.0 - clamp(dot(vV, normal), 0.0, 1.0), 3.2);
  vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; vec3 rimC = mix(vec3(0.32, 0.38, 0.62), uSunCol * 0.34, clamp(dot(normal, sL) * 0.5 + 0.5, 0.0, 1.0));
  outgoingLight += rimC * fr * uFx.x * (0.45 + 0.55 * clamp(dot(normal, upV) + 0.4, 0.0, 1.0)) * mix(0.35, 1.0, uOut);
  float thru = pow(clamp(dot(vV, -normalize(sL + normal * 0.35)), 0.0, 1.0), 3.0) + 0.35 * clamp(-dot(normal, sL), 0.0, 1.0);
  outgoingLight += diffuseColor.rgb * uSunCol * thru * uFx.y * uOut;
  #ifdef CAUSTIC
    float ca = caustic(vWP.xz * 0.42, uTime * 0.7) * smoothstep(7.0, -0.8, vWP.y) * smoothstep(1.35, 1.0, length((vWP.xz - 46.0) / vec2(26.0, 18.0))) * uFx.z; outgoingLight += diffuseColor.rgb * uSunCol * ca * 0.5 * uOut;
  #endif
}
