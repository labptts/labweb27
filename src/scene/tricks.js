import * as THREE from "three";
import { cat, clamp, lerp, smooth } from "./caterpillar.js";
/* What the caterpillar does when it is clicked. Each trick writes into a pose M for a time u = 0..1:
   y lift, rz roll forward, ry spin, sx/sy squash, size, fur (length multiplier), blink 0..1, s (body stretch), look {x, y}, wings 0..1, flap */
const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
const springy = u => u <= 0 || u >= 1 ? 0 : Math.sin(u * 20) * Math.exp(-u * 5);
const squash = (M, k) => { M.sy *= 1 - k; M.sx *= 1 + k * 0.5; };
export const TRICKS = [
  { name: "Сальто", dur: 1.5, land: 0.66, run(u, M) {
    const j = seg(u, 0.16, 0.66); squash(M, 0.34 * Math.sin(Math.PI * seg(u, 0, 0.2)));
    M.y = 2.7 * 4 * j * (1 - j); M.rz = -Math.PI * 2 * smooth(seg(j, 0.08, 0.92)); if (j > 0 && j < 1) squash(M, -0.14 * Math.abs(1 - 2 * j));
    squash(M, 0.36 * springy(seg(u, 0.66, 1))); } },
  { name: "Щекотка", dur: 1.7, run(u, M) {
    const e = Math.sin(Math.PI * seg(u, 0, 1)) ** 0.5; M.rz = 0.10 * e * Math.sin(u * 44); M.ry = 0.12 * e * Math.sin(u * 31); squash(M, 0.09 * e * Math.sin(u * 62));
    M.fur = 1 + 0.75 * e; M.blink = 0.72 * smooth(seg(u, 0.03, 0.12)) * (1 - smooth(seg(u, 0.85, 0.95))); } },
  { name: "Шарик", dur: 4.2, land: 0.86, run(u, M) {
    const a = smooth(seg(u, 0, 0.26)), d = smooth(seg(u, 0.62, 0.82)), k = a * (1 - d), w = seg(u, 0.62, 0.86);
    M.size = 1 + 0.42 * k + 0.05 * k * Math.sin(u * 60) * (1 - seg(u, 0.2, 0.4)); M.fur = 1 + 0.5 * k; M.sx *= 1 - 0.16 * k; M.sy *= 1 + 0.12 * k;
    M.y = 2.0 * smooth(seg(u, 0.16, 0.6)) * (1 - w * w) + (w > 0 && w < 1 ? 0.5 * Math.sin(w * 9) * (1 - w) : 0);
    M.rz = 0.14 * Math.sin(u * 17) * k + (w > 0 && w < 1 ? 0.5 * Math.sin(w * 16) * (1 - w) : 0); M.ry = Math.PI * 2 * smooth(w); M.look.y = 0.9 * k; squash(M, 0.28 * springy(seg(u, 0.86, 1))); } },
  { name: "Прятки", dur: 3.4, land: 0.90, run(u, M) {
    const down = smooth(seg(u, 0, 0.14)), peek = smooth(seg(u, 0.30, 0.38)), up = seg(u, 0.70, 0.90);
    M.y = up > 0 ? lerp(-0.47, 0, seg(up, 0, 0.35)) + 1.3 * 4 * seg(up, 0.1, 1) * (1 - seg(up, 0.1, 1)) : -1.75 * down + 1.28 * peek;
    M.look.x = peek * (1 - seg(u, 0.66, 0.70)) * (u < 0.50 ? -1.5 : 1.5); M.blink = Math.max(1 - seg(Math.abs(u - 0.50), 0, 0.025), 0); squash(M, 0.32 * springy(seg(u, 0.90, 1) * 0.8)); } },
  { name: "Бабочка", dur: 5.0, land: 0.90, run(u, M) {
    M.wings = backOut(seg(u, 0.02, 0.14)) * (1 - smooth(seg(u, 0.90, 0.98))); const f = seg(u, 0.14, 0.90), e = Math.sin(Math.PI * f);
    M.flap = f > 0 && f < 1 ? 1 : 0.25; M.y = 2.3 * smooth(seg(f, 0, 0.3)) * (1 - smooth(seg(f, 0.72, 1))) + 0.16 * e * Math.sin(u * 40);
    M.dx = 1.5 * Math.sin(f * Math.PI * 2) * e; M.rz = 0.16 * Math.cos(f * Math.PI * 2) * e; M.look.y = 0.6 * e; squash(M, 0.24 * springy(seg(u, 0.90, 1))); } },
];
function backOut(u) { u = clamp(u, 0, 1) - 1; return 1 + u * u * (2.7 * u + 1.7); }

/* wings: two pairs of puffy plastic petals hinged on the back */
export const wings = (() => {
  const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.03, 0.08, 0.62), roughness: 0.22, clearcoat: 0.5, envMapIntensity: 0.4 }), spot = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 0.5 });
  const petal = (l, w) => { const g = new THREE.SphereGeometry(1, 32, 20); g.scale(w, 0.09, l); g.translate(0, 0, l * 0.92); return g; };
  const side = sg => { const h = new THREE.Group(); [[1.05, 0.72, 0.42, 0.45], [0.75, 0.52, -0.40, -0.55]].forEach(([l, w, x, a]) => { const p = new THREE.Mesh(petal(l, w), mat), d = new THREE.Mesh(petal(l * 0.36, w * 0.42), spot); d.position.set(0, 0.03, l * 0.85); d.scale.y = 1.6; p.add(d); p.position.x = x; p.rotation.y = a; p.castShadow = true; h.add(p); }); h.scale.z = sg; const o = new THREE.Group(); o.add(h); return o; };
  const o = new THREE.Group(); o.add(side(1), side(-1)); o.visible = false; cat.add(o); return o;
})();
