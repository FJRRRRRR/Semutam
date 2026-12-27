// Langkah kaki tripod, antena, dan rahang digerakkan di GPU, jadi seluruh pasukan cukup sekali gambar.
// aLeg: x fase, y bobot (0 pangkal, 1 ujung), z sisi, w jenis (1 kaki, 2 antena, 3 rahang). aAnim: x fase langkah, y besar langkah, z waspada.
if (aLeg.w > 0.5 && aLeg.w < 1.5) { float p = aAnim.x + aLeg.x, w = aLeg.y; transformed.z += cos(p) * 0.36 * w * aAnim.y; transformed.y += max(0.0, -sin(p)) * 0.30 * w * aAnim.y; transformed.x += aLeg.z * max(0.0, -sin(p)) * 0.07 * w * aAnim.y; }
else if (aLeg.w > 1.5 && aLeg.w < 2.5) { float w = aLeg.y * aLeg.y, q = uTime * (2.3 + aAnim.z * 22.0) + aLeg.z * 1.3 + aAnim.x * 0.6; transformed.y += sin(q) * (0.09 + aAnim.z * 0.05) * w; transformed.x += cos(q * 0.8) * 0.08 * w; transformed.z -= aAnim.z * 0.1 * w; }
else if (aLeg.w > 2.5) { transformed.x += aLeg.z * aLeg.y * (0.05 + 0.05 * sin(uTime * 3.0 + aAnim.x)); }
else { transformed.y += sin(aAnim.x * 2.0) * 0.02 * aAnim.y; }
