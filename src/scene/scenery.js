import * as THREE from "three";
import { LIGHT_DIR, SOFT, clamp, lerp, smooth } from "./caterpillar.js";
/* The location: everything here is modelled in code (signed distance fields -> mesh, plus shell fur for grass).
   Exposes makeScenery(quality) -> { build(layout, portrait), update(now, pan), blades uniforms }. */
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = smooth(x - i), g = smooth(y - j), h = smooth(z - k);
  const L = (a, b, t) => a + (b - a) * t, c = (a, b, d) => hash3(i + a, j + b, k + d);
  return L(L(L(c(0,0,0), c(1,0,0), f), L(c(0,1,0), c(1,1,0), f), g), L(L(c(0,0,1), c(1,0,1), f), L(c(0,1,1), c(1,1,1), f), g), h) * 2 - 1;
}
const rng = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
const ball = (x, y, z, b) => { const s = b[4] || 1; return (Math.hypot(x - b[0], (y - b[1]) / s, z - b[2]) - b[3]) * Math.min(s, 1); };
const blobs = (list, k) => (x, y, z) => list.reduce((d, b) => smin(d, ball(x, y, z, b), k), 1e3);
const capsule = (x, y, z, a, b) => {                          // a, b = [x, y, z, r]
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], p = [x - a[0], y - a[1], z - a[2]];
  const t = clamp((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), 0, 1);
  return Math.hypot(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) - lerp(a[3], b[3], t);
};

/* naive surface nets: distance field -> smooth mesh, with ambient occlusion sampled from the same field */
function sdfGeo(f, lo, hi, h, aoDist) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  const C = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]], E = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = C.map(c => val[at(i + c[0], j + c[1], k + c[2])]); let m = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += lerp(C[a][0], C[b][0], t); y += lerp(C[a][1], C[b][1], t); z += lerp(C[a][2], C[b][2], t); m++; }
    if (m) { id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h); }
  }
  const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; flip ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = val[at(i, j, k)] < 0;
    if (a !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[at(i, j, k)], !a);
    if (a !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], a);
    if (a !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[at(i, j, k)], !a);
  }
  const N = [], FX = [], e = h * 0.35;
  for (let q = 0; q < P.length; q += 3) {
    const x = P[q], y = P[q + 1], z = P[q + 2];
    let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    N.push(a, b, c); FX.push(1, clamp(f(x + a * aoDist, y + b * aoDist, z + c * aoDist) / aoDist, 0, 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute("fx", new THREE.Float32BufferAttribute(FX, 2)); g.setIndex(I); return g;
}
/* per-vertex colour and grass mask from a callback (x, y, z, nx, ny, nz, ao) -> [r, g, b, mask] */
function paint(g, fn) {
  const p = g.attributes.position, n = g.attributes.normal, fx = g.attributes.fx, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const r = fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), fx.getY(i));
    col[i * 3] = r[0]; col[i * 3 + 1] = r[1]; col[i * 3 + 2] = r[2]; if (r[3] != null) fx.setX(i, r[3]);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
}

/* ---------------------------------------------------------------- grass fur for any mesh: strands live in 3D cells of the rest position */
export const FOG = [20, 88];                                          // everything behind the project wall fades into the fog colour
const shared = { sunMap: { value: null }, sunMat: { value: new THREE.Matrix4() }, sunOn: { value: 0 }, fogR: { value: new THREE.Vector2(FOG[0], FOG[1]) }, time: { value: 0 }, catPos: { value: new THREE.Vector4(0, 0, 0, 1) }, wave: { value: new THREE.Vector4(0, 0, 0, 0) }, lightDir: { value: LIGHT_DIR },
  /* set by light.js */
  fogCol: { value: new THREE.Vector3(1, 1, 1) }, lit: { value: new THREE.Vector3(1, 1, 1) }, shade: { value: new THREE.Vector3(1, 1, 1) }, form: { value: 0 }, soft: { value: 1 }, water: { value: new THREE.Vector3(1, 1, 1) }, tone: { value: new THREE.Vector3(1, 1, 1) }, flies: { value: 0 }, px: { value: 400 },
  poolGlow: { value: 0 }, poolPos: { value: new THREE.Vector3() } };
const SUN_GLSL = `#include <packing>
  uniform sampler2D sunMap; uniform mat4 sunMat; uniform float sunOn, soft, poolGlow; uniform vec3 fogCol, lit, shade, poolPos;
  vec3 pool(vec3 w) { vec3 d = w - poolPos; return vec3(0.16, 0.42, 0.95) * poolGlow * exp(-dot(d, d) * 0.13); }      // the lit pool colours the grass around it
  float sunlit(vec3 w, vec2 jit, float bias) {                  // one jittered tap of the sun's shadow map; strands turn the jitter into a soft edge
    vec4 s = sunMat * vec4(w, 1.0); s.xyz /= s.w; if (sunOn < 0.5 || s.x < 0.01 || s.x > 0.99 || s.y < 0.01 || s.y > 0.99 || s.z > 1.0) return 1.0;
    return step(s.z - bias, unpackRGBAToDepth(texture2D(sunMap, s.xy + jit * 0.0045 * soft))); }
`;
const FUR_VS = `
  attribute float shell; attribute vec2 fx;
  uniform float furLen, time;
  varying vec3 vP, vN, vView, vW; varying float vShell, vDepth; varying vec2 vFx;
  void main() {
    vP = position; vShell = shell; vFx = fx;
    float k = shell * shell;
    vec3 p = position + normal * furLen * shell * smoothstep(0.25, 0.7, fx.x);
    vec4 w = modelMatrix * vec4(p, 1.0);
    w.x += sin(time * 1.3 + w.x * 0.9 + w.z * 0.7) * 0.18 * furLen * k; w.y -= 0.22 * furLen * k;
    vW = w.xyz; vec4 mv = viewMatrix * w;
    vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz); vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const FUR_FS = SUN_GLSL + `
  uniform float density, patchy, form, haze; uniform vec2 fogR; uniform vec3 lightDir, rootCol, tipCol; uniform vec4 catPos;
  varying vec3 vP, vN, vView, vW; varying float vShell, vDepth; varying vec2 vFx;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(vec3(i, 0.0)), hash(vec3(i + vec2(1.0, 0.0), 0.0)), f.x), mix(hash(vec3(i + vec2(0.0, 1.0), 0.0)), hash(vec3(i + 1.0, 0.0)), f.x), f.y); }
  void main() {
    vec3 g = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60) * vP * density, id = floor(g); float a = hash(id), b = hash(id + 17.3), c = hash(id + 5.1);
    vec3 f = fract(g) - 0.5 - (vec3(b, c, a) - 0.5) * 0.45;
    float px = density * length(fwidth(vP)), far = smoothstep(0.9, 2.8, px), tuft = vnoise((vP.xz + vec2(0.7, 0.4) * vP.y) * density * 0.27), len = 0.5 + 0.5 * mix(a, tuft, 0.7 * far), alpha = 1.0;      // px: strands per pixel; thinner than a pixel = even lawn, no flicker
    float rag = 0.30 + 0.40 * b, rw = clamp(fwidth(vFx.x), 0.01, 0.3); alpha = smoothstep(rag - rw, rag + rw, vFx.x); if (alpha < 0.02) discard;      // ragged edge between grass and rock
    if (vShell > 0.02) { if (vShell > len) discard; float q = length(f), e = 0.80 * (1.0 - 0.55 * vShell / len), w = clamp(px * 0.45, 0.04, 0.40), s = 1.0 - smoothstep(e - w, e + w, q);
      alpha *= mix(s, clamp(2.4 * e * e, 0.0, 1.0), far) * (1.0 - smoothstep(0.82, 1.0, vShell / len)); if (alpha < 0.02) discard; }
    vec3 n = normalize(vN), l = normalize((viewMatrix * vec4(lightDir, 0.0)).xyz);
    float wrap = dot(n, l) * 0.5 + 0.5, h = clamp(vShell / len, 0.0, 1.0);
    vec3 col = mix(rootCol, tipCol, pow(h, 0.7) * (0.55 + 0.45 * wrap));
    col *= 0.52 + 0.62 * wrap * wrap; col *= 0.86 + 0.28 * mix(c, 0.5, far); col *= 1.0 + 0.36 * (tuft - 0.5) * (0.4 + 0.6 * far); col *= mix(0.48, 1.0, vFx.y);
    col *= 1.0 + patchy * (vnoise(vW.xz * 1.4) - 0.5) * 0.45;
    col = mix(tipCol * 0.85, col, mix(1.0, smoothstep(0.3, 0.95, vFx.x), patchy));
    float rim = pow(1.0 - max(dot(n, vView), 0.0), 3.0); col += tipCol * rim * 0.25 * h;
    /* every strand has its own tint, some are dry; light runs along the strand like on real grass */
    float big = vnoise(vW.xz * 0.55 + vW.y * 0.4); vec3 dry = vec3(dot(col, vec3(0.42, 0.55, 0.10))) * vec3(1.22, 1.08, 0.52);
    col = mix(col, dry, clamp((mix(b, 0.5, far) - 0.62) * 1.1 + (big - 0.5) * 0.55, 0.0, 0.62)); col *= 0.90 + 0.22 * big;
    vec3 tdir = normalize(n + (vec3(c, a, b) - 0.5) * 0.9), hv = normalize(l + vView); float th = dot(tdir, hv); col += vec3(0.95, 1.0, 0.72) * pow(max(1.0 - th * th, 0.0), 26.0) * 0.16 * h * wrap * (1.0 - far);
    vec3 own = col; col *= mix(shade, lit, sunlit(vW, vec2(a, c) - 0.5, 0.003) * mix(1.0, smoothstep(0.30, 0.78, wrap), form)); col += own * pool(vW) * 1.5;
    float d = length((vW.xz - catPos.xz)) / catPos.w; col *= 1.0 - 0.45 * patchy * (1.0 - smoothstep(0.35, 1.25, d));   // contact shadow
    alpha = sqrt(alpha); gl_FragColor = vec4(mix(col, fogCol, smoothstep(fogR.x, fogR.y, vDepth) * haze) * alpha, alpha);
  }`;
function furMaterial(o) {
  return new THREE.ShaderMaterial({ vertexShader: FUR_VS, fragmentShader: FUR_FS, side: o.side || THREE.FrontSide, ...SOFT, uniforms: Object.assign({
    furLen: { value: o.len }, density: { value: o.density }, patchy: { value: o.patchy || 0 }, haze: { value: o.haze || 1 },
    rootCol: { value: new THREE.Color(...o.root) }, tipCol: { value: new THREE.Color(...o.tip) } }, shared) });
}
function shells(g, mat, count) {
  const s = new THREE.InstancedBufferGeometry(); s.index = g.index;
  for (const k of ["position", "normal", "fx"]) s.setAttribute(k, g.attributes[k]);
  const a = new Float32Array(count); for (let i = 0; i < count; i++) a[i] = i / (count - 1);
  s.setAttribute("shell", new THREE.InstancedBufferAttribute(a, 1)); s.instanceCount = count;
  g.computeBoundingSphere(); s.boundingSphere = g.boundingSphere.clone(); s.boundingSphere.radius += 0.5;
  const m = new THREE.Mesh(s, mat); m.renderOrder = 2; return m;
}
const std = (o, phys) => { const m = new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(o); if (o.color != null) m.color.convertSRGBToLinear().multiplyScalar(0.72); return m; };   // lights add up to more than 1
/* rock, bark, plaster, wood, clay: colour variation and real relief from 3D noise, computed in the material itself */
function detail(m, o) {
  const f = v => Number(v).toFixed(4), key = JSON.stringify(o);
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vDP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDP = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vDP; vec3 dG = vec3(0.0);
      float hs(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
        return mix(mix(mix(hs(i), hs(i + e.yxx), f.x), mix(hs(i + e.xyx), hs(i + e.yyx), f.x), f.y), mix(mix(hs(i + e.xxy), hs(i + e.yxy), f.x), mix(hs(i + e.xyy), hs(i + 1.0), f.x), f.y), f.z); }
      float fb(vec3 p) { return vn(p) * 0.50 + vn(p * 2.1 + 7.0) * 0.27 + vn(p * 4.3 + 3.0) * 0.15 + vn(p * 8.9) * 0.08; }
      float groove(vec3 p) { return pow(1.0 - abs(vn(p * 0.8 + 11.0) * 0.7 + vn(p * 1.9 + 4.0) * 0.3 - 0.5) * 2.0, 9.0); }
      float relief(vec3 p) { return fb(p) - groove(p) * ${f(o.crack || 0)}; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      { vec3 sc = vec3(${o.scale.map(f).join(",")}), q = vDP * sc + 50.0; q += (vn(q * 0.6) - 0.5) * ${f(o.warp || 0)};
        float a = fb(q), r = groove(q), h0 = a - r * ${f(o.crack || 0)}, fade = 1.0 - smoothstep(0.25, 1.1, length(fwidth(vDP * sc)));       // r: cracks and grooves; fine relief fades out with distance
        vec2 e = vec2(0.09, 0.0); if (fade > 0.01) dG = (vec3(relief(q + e.xyy), relief(q + e.yxy), relief(q + e.yyx)) - h0) / e.x * sc * fade;
        diffuseColor.rgb *= 1.0 + ${f(o.tint)} * (a - 0.5) * 2.0; diffuseColor.rgb *= 1.0 - ${f((o.crack || 0) * 0.62)} * r * fade;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(${(o.stain || [1, 1, 1]).map(f).join(",")}), smoothstep(0.45, 0.70, fb(q * 0.23 + 20.0))); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { vec3 g = dG, px = dFdx(vDP), py = dFdy(vDP), vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition), bu = cross(vy, normal), bv = cross(normal, vx); float dt = dot(vx, bu);
        normal = normalize(abs(dt) * normal - sign(dt) * (dot(g, px) * bu + dot(g, py) * bv) * ${f(o.bump)}); }`);
  };
  return m;
}
const mesh = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.position.set(x || 0, y || 0, z || 0); return o; };
const tube = (pts, r, m, seg) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg || 32, r, 12), m);
const group = (...a) => { const g = new THREE.Group(); if (a.length) g.add(...a); return g; };
const rockCol = (x, y, z, ao) => { const v = (0.80 + 0.16 * noise(x * 2.2, y * 2.2, z * 2.2) + 0.10 * noise(x * 9, y * 9, z * 9)) * lerp(0.55, 1, ao); return [0.150 * v, 0.140 * v, 0.172 * v]; };

export function makeScenery(lite) {
  const SH = lite ? 10 : 16;
  /* ---- trees and bush */
  const bark = detail(std({ color: 0x7d5a40, roughness: 0.95, envMapIntensity: 0.5 }), { scale: [8.5, 1.7, 8.5], warp: 1.4, crack: 0.95, tint: 0.40, bump: 0.13, stain: [0.86, 0.90, 0.74] });
  function tree(list, trunk, colours, k) {
    const f0 = blobs(list, k), f = (x, y, z) => f0(x, y, z) + 0.05 * noise(x * 2.6, y * 2.6, z * 2.6);
    const lo = [9, 9, 9], hi = [-9, -9, -9]; list.forEach(b => [0, 1, 2].forEach(i => { lo[i] = Math.min(lo[i], b[i] - b[3] - 0.4); hi[i] = Math.max(hi[i], b[i] + b[3] + 0.4); }));
    const g = sdfGeo(f, lo, hi, lite ? 0.2 : 0.16, 0.5), mat = furMaterial(Object.assign({ len: 0.27, density: 25 }, colours));
    const base = mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(...colours.root).multiplyScalar(0.5), colorWrite: false, depthWrite: false }));   // only casts the shadow
    let tg = null;
    if (trunk) { tg = sdfGeo((x, y, z) => trunk.reduce((d, c) => smin(d, capsule(x, y, z, c[0], c[1]), 0.12), 1e3) + 0.015 * noise(x * 6, y * 2, z * 6), [-1.3, -0.1, -0.6], [1.5, 2.6, 0.6], 0.07, 0.2); }
    return () => { const o = group(shells(g, mat, SH), base); if (tg) o.add(mesh(tg, bark)); return o; };
  }
  const TREE_A = tree([[0, 3.7, 0, 1.15], [-0.95, 3.15, 0.1, 0.85], [0.95, 3.25, 0, 0.85], [0.1, 2.75, 0.6, 0.85], [0.75, 4.15, -0.1, 0.65], [-0.6, 4.1, 0, 0.7], [0.75, 2.75, 0.35, 0.6], [-0.7, 2.6, 0.35, 0.6]],
    [[[0, 0, 0, 0.24], [0, 1.5, 0, 0.18]], [[0, 1.5, 0, 0.18], [-0.1, 2.5, 0, 0.16]], [[0, 1.35, 0, 0.15], [0.6, 1.7, 0, 0.13]], [[0.6, 1.7, 0, 0.13], [0.75, 2.5, 0, 0.12]]], { root: [0.02, 0.10, 0.05], tip: [0.21, 0.45, 0.20] }, 0.16);
  const TREE_B = tree([[-0.45, 2.7, 0.25, 1.15], [0.55, 3.3, -0.1, 1.05], [-0.4, 3.7, -0.2, 0.75], [1.1, 2.6, 0, 0.75], [-1.05, 2.35, 0.1, 0.7], [0.35, 2.3, 0.55, 0.75]],
    [[[0.2, 0, 0, 0.23], [0.1, 1.6, 0, 0.17]], [[0.15, 1.0, 0, 0.13], [-0.45, 1.3, 0, 0.13]], [[-0.45, 1.3, 0, 0.13], [-0.6, 2.2, 0, 0.11]]], { root: [0.09, 0.15, 0.02], tip: [0.50, 0.61, 0.20] }, 0.14);
  const BUSH = tree([[0, 0.5, 0, 0.62], [-0.6, 0.35, 0.1, 0.45], [0.6, 0.4, 0, 0.48], [0.2, 0.75, -0.1, 0.42], [-0.3, 0.72, 0, 0.42], [0.2, 0.3, 0.4, 0.42]], null, { root: [0.02, 0.12, 0.07], tip: [0.24, 0.48, 0.24], len: 0.17, density: 32 }, 0.1);

  /* ---- mossy rocks */
  const moss = { root: [0.10, 0.20, 0.02], tip: [0.42, 0.66, 0.10] }, rockMat = detail(std({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.6 }), { scale: [3.0, 4.2, 3.0], warp: 1.6, crack: 0.75, tint: 0.42, bump: 0.22, stain: [1.12, 1.02, 0.84] }),
    cliffMat = detail(std({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.6 }), { scale: [1.5, 0.75, 1.5], warp: 1.8, crack: 0.85, tint: 0.40, bump: 0.50, stain: [1.12, 1.02, 0.84] });
  const mossMat = furMaterial(Object.assign({ len: 0.10, density: 32 }, moss));
  const RB = [[0, 1.0, -0.1, 0.72, 0.82, 0.62, 0.3], [-1.35, 0.5, 0, 0.75, 0.42, 0.5, 0.25], [1.35, 0.45, 0.05, 0.72, 0.45, 0.52, 0.25], [0.1, 0.35, 0.75, 0.62, 0.40, 0.42, 0.22]];
  const rocksF = (x, y, z) => { let d = 1e3; for (const b of RB) { const q = [Math.abs(x - b[0]) - b[3] + b[6], Math.abs(y - b[1]) - b[4] + b[6], Math.abs(z - b[2]) - b[5] + b[6]];
    d = smin(d, Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - b[6], 0.08); } return d + 0.10 * noise(x * 1.7, y * 1.7, z * 1.7 + 4) + 0.03 * noise(x * 5, y * 5, z * 5); };
  const rg = paint(sdfGeo(rocksF, [-2.4, -0.3, -1.1], [2.4, 2.2, 1.6], lite ? 0.11 : 0.09, 0.3), (x, y, z, nx, ny, nz, ao) => [...rockCol(x, y, z, ao), smooth(clamp((ny + 0.35 * noise(x * 1.8, y * 1.8, z * 1.8 + 9) - 0.42) / 0.3 + 0.5, 0, 1))]);
  const ROCKS = () => group(mesh(rg, rockMat), shells(rg, mossMat, SH));

  /* ---- mountain island: a height field with peaks, a cliff plateau and terraces; steep = rock, flat = grass */
  const bump = (d, w) => Math.pow(Math.max(1 - d / w, 0), 1.25), cliff = (d, w, e) => smooth(clamp((w - d) / e, 0, 1));
  function islandH(x, z) {
    const w = 0.45 * noise(x * 0.8, 0, z * 0.8) + 0.16 * noise(x * 2.3, 3, z * 2.3), rid = 0.55 * Math.abs(noise(x * 0.9, 7, z * 0.5));
    let h = 0.25 + 0.12 * noise(x * 0.7, 1, z * 0.7);
    h = Math.max(h, 8.6 * bump(Math.hypot(x + 1.6, (z + 2.2) * 1.05) + w + rid, 4.6));
    h = Math.max(h, 7.0 * bump(Math.hypot(x - 3.6, (z + 2.4) * 1.05) + w + rid, 3.9));
    h = Math.max(h, 3.4 * cliff(Math.hypot(x + 4.2, z + 0.9) + w, 2.5, 1.1));
    h = Math.max(h, 2.5 * cliff(Math.max(Math.abs(x - 7.4) / 1.25, Math.abs(z + 0.4)) + w, 1.9, 0.5));
    const t = Math.hypot((x + 4.4) * 0.62, z - 0.6) + w * 0.5; if (t < 3.4) { const v = (3.4 - t) * 1.05, i = Math.floor(v * 1.9), f = v * 1.9 - i; h = Math.max(h, 0.25 + (i + smooth(clamp((f - 0.05) / 0.4, 0, 1))) / 1.9 * 0.8); }
    return h;
  }
  /* cliff with a ledge the waterfall runs over */
  function fallsH(x, z) {
    const ch = smooth(clamp(1 - Math.abs(x - 0.2) / 1.5, 0, 1)), w = (0.55 * noise(x * 0.8, 2, z * 0.8) + 0.18 * noise(x * 2.3, 6, z * 2.3)) * (1 - ch), rid = 0.5 * Math.abs(noise(x * 0.9, 4, z * 0.5));
    let h = 0.25 + 0.10 * noise(x * 0.7, 8, z * 0.7);
    h = Math.max(h, 5.4 * cliff(Math.max(Math.abs(x - 0.2) / 1.35, Math.abs(z + 2.2)) + w, 3.1, 0.7) - 0.55 * smooth(clamp(ch * 1.6, 0, 1)));
    h = Math.max(h, 2.7 * cliff(Math.hypot((x - 5.6) * 0.8, z + 0.6) + w, 2.3, 0.6));
    h = Math.max(h, 1.7 * cliff(Math.hypot((x + 5.2) * 0.8, z - 0.1) + w, 2.2, 0.6));
    h = Math.max(h, 9.4 * bump(Math.hypot(x + 3.6, z + 3.2) + w + rid, 4.4)); h = Math.max(h, 7.8 * bump(Math.hypot(x - 4.0, z + 3.3) + w + rid, 3.8));
    return lerp(h, 0.03, smooth(clamp((1.12 - Math.hypot((x - 0.2) / 2.3, (z - 2.5) / 1.35)) / 0.25, 0, 1)));                       // pond bed
  }
  /* high range with snow caps */
  function snowH(x, z) {
    const w = 0.5 * noise(x * 0.7, 9, z * 0.7) + 0.18 * noise(x * 2.1, 13, z * 2.1), rid = 0.8 * Math.abs(noise(x * 0.8, 17, z * 0.5));
    let h = 0.25 + 0.35 * Math.max(noise(x * 0.5, 11, z * 0.6), 0);
    for (const [a, b, H, W] of [[0.6, -1.4, 11.4, 5.4], [-4.6, -1.8, 7.6, 4.3], [5.2, -1.6, 6.6, 4.0], [-1.8, 0.6, 4.4, 3.2]]) h = Math.max(h, H * bump(Math.hypot(x - a, (z - b) * 1.05) + w + rid, W));
    return h;
  }
  function fieldGeo(H, snow) {
    const nx = lite ? 100 : 140, nz = lite ? 50 : 70, X = 10.5, Z = 5.2, P = [], NN = [], FX = [], I = [], inside = [], e = 0.07;
    for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) {
      const x = lerp(-X, X, i / nx), z = lerp(-Z, Z, k / nz), out = Math.hypot(x / X, z / Z) + 0.10 * noise(x * 0.6, 5, z * 0.6), h = H(x, z), y = h * smooth(clamp((1.0 - out) / 0.10, 0, 1));
      const a = H(x - e, z) - H(x + e, z), b = H(x, z - e) - H(x, z + e), l = Math.hypot(a, 2 * e, b), around = (H(x + 0.7, z) + H(x - 0.7, z) + H(x, z + 0.7) + H(x, z - 0.7)) / 4;
      P.push(x, y, z); NN.push(a / l, 2 * e / l, b / l); FX.push(smooth(clamp((0.99 - out) / 0.07, 0, 1)), clamp(1 - (around - h) * 0.55, 0.35, 1)); inside.push(out < 1.0);
    }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const a = k * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (inside[a] && inside[b] && inside[c] && inside[d]) I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute("fx", new THREE.Float32BufferAttribute(FX, 2)); g.setIndex(I);
    return paint(g, (x, y, z, a, b, c, ao) => {
      if (snow && y > snow + 1.1 * noise(x * 1.3, 3, z * 1.3) + 0.5 * noise(x * 3.7, 3, z * 3.7)) { const t = lerp(0.6, 1, ao); return [0.36 * t, 0.42 * t, 0.55 * t, 0]; }
      const rock = rockCol(x * 0.6, y * 0.6, z * 0.6, ao).map(v => lerp(v, 1, 0.06));
      if (y < 0.5) return y < 0.12 && Math.hypot(x, z) < 4.6 ? [...rock, 0] : [0.13, 0.22, 0.03, null];
      return [...rock, y < 1.6 && b > 0.5 ? null : smooth(clamp((b + 0.42 * noise(x * 0.75, y * 0.5, z * 0.75 + 3) - 0.40) / 0.25 + 0.5, 0, 1))]; });
  }
  const FSH = lite ? 7 : 11, islandFur = furMaterial({ len: 0.15, density: 17, root: [0.16, 0.24, 0.07], tip: [0.46, 0.60, 0.23] });
  const field = (H, snow) => { const g = fieldGeo(H, snow); return () => group(mesh(g, cliffMat), shells(g, islandFur, FSH)); };
  const ISLAND = field(islandH), SNOW = field(snowH, 5.4), CLIFF = field(fallsH);
  const fallMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: shared, vertexShader: "varying vec2 q; varying float d; void main(){ q = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); d = -m.z; gl_Position = projectionMatrix * m; }",
    fragmentShader: `uniform float time; uniform vec2 fogR; uniform vec3 fogCol, tone; varying vec2 q; varying float d;
      float h(float x) { return fract(sin(x * 91.7) * 4375.3); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = i.x + i.y * 57.0; return mix(mix(h(a), h(a + 1.0), f.x), mix(h(a + 57.0), h(a + 58.0), f.x), f.y); }
      void main(){ float s = n(vec2(q.x * 11.0, q.y * 3.0 - time * 2.4)) * 0.6 + n(vec2(q.x * 23.0, q.y * 6.0 - time * 3.6)) * 0.4, e = min(q.x, 1.0 - q.x);
        if (e < 0.05 + 0.07 * n(vec2(q.y * 9.0 - time * 2.0, 3.0))) discard;
        vec3 c = mix(vec3(0.42, 0.68, 0.80), vec3(0.95, 0.98, 1.0), smoothstep(0.36, 0.68, s) * 0.90 + smoothstep(0.80, 1.0, q.y) * 0.6);
        gl_FragColor = vec4(mix(c * tone, fogCol, smoothstep(fogR.x, fogR.y, d)), 1.0); }` });
  const foamMat = std({ color: 0xffffff, roughness: 0.3, envMapIntensity: 0.3 });
  function FALLS() {
    const o = CLIFF(), path = new THREE.CatmullRomCurve3([[0.2, 5.0, -2.6], [0.2, 4.98, -0.6], [0.2, 4.85, 0.35], [0.2, 4.1, 0.95], [0.2, 2.4, 1.25], [0.2, 0.1, 1.4]].map(v => new THREE.Vector3(...v))), P = [], U = [], I = [], n = 40;
    for (let i = 0; i <= n; i++) { const c = path.getPoint(i / n), w = lerp(0.85, 1.15, i / n); for (let j = 0; j <= 6; j++) { const u = j / 6; P.push(c.x + (u * 2 - 1) * w, c.y, c.z + 0.12 * Math.sin(Math.PI * u)); U.push(u, i / n); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j; I.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); o.add(new THREE.Mesh(g, fallMat));
    const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 40), waterMat(false)); pond.scale.set(2.35, 1.4, 1); pond.rotation.x = -Math.PI / 2; pond.position.set(0.2, 0.17, 2.5); o.add(pond);
    const foam = []; for (let i = 0; i < 9; i++) { const f = mesh(new THREE.SphereGeometry(0.24 + 0.12 * hash3(i, 1, 2), 14, 10), foamMat, 0.2 + (i - 4) * 0.29, 0.2, 1.55 + 0.25 * hash3(i, 5, 1)); f.castShadow = false; foam.push(f); o.add(f); }
    o.userData.tick = t => foam.forEach((f, i) => { const k = 1 + 0.28 * Math.sin(t * 3.2 + i * 2.1); f.scale.set(k, k * 0.8, k); });
    return o;
  }

  /* ---- glossy clouds */
  const cloudMat = std({ vertexColors: true, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.20 }, true);
  const cloud = list => { const g = paint(sdfGeo(blobs(list, 0.22), [-2.9, -1.1, -1.2], [2.9, 1.9, 1.2], lite ? 0.13 : 0.10, 0.4), (x, y, z, nx, ny, nz, ao) => { const t = smooth(clamp(ny * 0.55 + 0.55 + y * 0.12, 0, 1)) * lerp(0.6, 1, ao); return [lerp(0.36, 0.535, t), lerp(0.48, 0.55, t), lerp(0.76, 0.58, t)]; }); return () => { const m = mesh(g, cloudMat); m.castShadow = false; m.receiveShadow = false; return group(m); }; };
  const CLOUD_A = cloud([[0, 0.55, 0, 1.0], [-1.0, 0.1, 0.1, 0.72], [0.95, 0.2, 0, 0.72], [-1.85, -0.25, 0, 0.5], [1.85, -0.2, 0, 0.55], [0.2, -0.25, 0.3, 0.72], [-0.6, -0.35, 0.2, 0.6]]);
  const CLOUD_B = cloud([[-0.2, 0.45, 0, 0.82], [-1.1, -0.05, 0, 0.55], [0.75, 0.15, 0.1, 0.6], [1.45, -0.1, 0, 0.45], [0.1, -0.25, 0.2, 0.6]]);

  /* ---- pool with a flamingo ring */
  const plastic = c => std({ color: c, roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 0.55 }, true);
  const mPool = plastic(0x1f9fdc), mPink = plastic(0xef4a8c), mInk = plastic(0x15151a), mChair = plastic(0x35b83a), mChair2 = plastic(0x1c8a40), chrome = std({ color: 0xd8dde2, roughness: 0.15, metalness: 0.9 }), white = plastic(0xffffff), beak = plastic(0xf4b48c);
  const rr = (w, h, r, C) => { const s = new (C || THREE.Shape)(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); return s; };
  const waterMat = pondLit => new THREE.ShaderMaterial({ uniforms: Object.assign({}, shared, pondLit ? {} : { water: shared.tone }), vertexShader: "varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time; uniform vec3 water; varying vec2 q;
      void main(){ vec2 p = q * 3.2; float t = time * 0.7, c = 0.0; for (int i = 0; i < 4; i++) { p += vec2(sin(p.y * 1.3 + t), cos(p.x * 1.2 - t * 0.8)) * 0.55; c += abs(sin(p.x) * cos(p.y)); }
        c = pow(1.0 - abs(c * 0.5 - 0.95), 5.0); vec3 a = mix(vec3(0.05, 0.56, 0.86), vec3(0.26, 0.78, 0.96), smoothstep(-1.2, 1.2, q.y)); gl_FragColor = vec4(mix(a, vec3(0.80, 0.96, 1.0), clamp(c, 0.0, 1.0) * 0.55) * water, 1.0); }` });
  function POOL() {
    const s = rr(2.1, 1.15, 0.7); s.holes.push(rr(1.85, 0.9, 0.5, THREE.Path));
    const rim = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 4, curveSegments: 14 }), mPool); rim.rotation.x = -Math.PI / 2;
    const water = new THREE.Mesh(new THREE.ShapeGeometry(rr(1.9, 0.95, 0.52), 14), waterMat(true)); water.rotation.x = -Math.PI / 2; water.position.y = 0.40;
    const fl = group(mesh(new THREE.TorusGeometry(0.36, 0.15, 16, 36), mPink), tube([[-0.36, 0, 0.05], [-0.50, 0, 0.35], [-0.38, 0, 0.62], [-0.44, 0, 0.88], [-0.62, 0, 0.90]], 0.085, mPink), mesh(new THREE.SphereGeometry(0.135, 20, 14), mPink, -0.60, 0, 0.90), mesh(new THREE.ConeGeometry(0.16, 0.34, 12), mPink, 0.52, 0, 0.12));
    fl.children[3].rotation.z = -Math.PI / 2 + 0.5;
    const bk = mesh(new THREE.ConeGeometry(0.075, 0.2, 14), beak, -0.76, 0, 0.84), tip = mesh(new THREE.SphereGeometry(0.052, 12, 10), mInk, -0.83, 0, 0.77); bk.rotation.z = Math.PI / 2 + 0.2; bk.rotation.y = -0.5; fl.add(bk, tip);
    [-1, 1].forEach(q => fl.add(mesh(new THREE.SphereGeometry(0.042, 12, 10), white, -0.64, q * 0.115, 0.94), mesh(new THREE.SphereGeometry(0.024, 10, 8), mInk, -0.65, q * 0.15, 0.94)));
    fl.rotation.x = -Math.PI / 2; const float = group(fl); float.position.set(0.35, 0.48, 0.05);
    const o = group(rim, water, float); [-0.16, 0.16].forEach(q => o.add(tube([[1.25 + q, 0.15, -0.72], [1.25 + q, 0.85, -0.75], [1.25 + q, 1.02, -0.92], [1.25 + q, 0.85, -1.08], [1.25 + q, 0.55, -1.1]], 0.03, chrome)));
    o.userData.tick = t => { float.position.y = 0.48 + Math.sin(t * 1.4) * 0.03; float.rotation.y = 0.3 + Math.sin(t * 0.35) * 0.7; float.position.x = 0.25 + Math.sin(t * 0.22) * 0.6; };
    return o;
  }
  /* ---- umbrella and two loungers */
  function LOUNGE() {
    const o = group(); const N = 8, top = 1.95, r = 1.0;
    for (let i = 0; i < N; i++) { const P = [], I = [], a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, U = 6, V = 8;
      for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) { const q = v / V, a = lerp(a0, a1, u / U), rad = r * Math.sin(q * 1.35) / Math.sin(1.35), sag = 1 - 0.06 * q * Math.sin(Math.PI * u / U); P.push(Math.cos(a) * rad * sag, top - 0.52 * (1 - Math.cos(q * 1.35)) / (1 - Math.cos(1.35)) + 0.03 * q * Math.sin(Math.PI * u / U), Math.sin(a) * rad * sag); }
      for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const a = v * (U + 1) + u, b = a + 1, c = a + U + 1, d = c + 1; I.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = (i % 2 ? mChair : mChair2); m.side = THREE.DoubleSide; o.add(mesh(g, m)); }
    o.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 10), white, 0, 1.0, 0), mesh(new THREE.SphereGeometry(0.05, 12, 8), mChair2, 0, 2.0, 0), mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 28), mChair, 0, 0.42, 0.2), mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.42, 14), mChair, 0, 0.21, 0.2));
    const slab = (w, l) => { const g = new THREE.ExtrudeGeometry(rr(w / 2, l / 2, 0.09), { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }); g.rotateX(-Math.PI / 2); return g; };
    const gs = slab(0.5, 0.95), gb = slab(0.5, 0.7), leg = new THREE.CylinderGeometry(0.035, 0.03, 0.3, 8);
    [[-0.85, 0.7], [0.85, -0.7]].forEach(([x, ry]) => { const c = group(mesh(gs, mChair, 0, 0.3, 0.25)), b = mesh(gb, mChair, 0, 0.56, -0.42); b.rotation.x = 1.0; c.add(b);
      [[-0.2, 0.6], [0.2, 0.6], [-0.2, -0.15], [0.2, -0.15]].forEach(p => c.add(mesh(leg, mChair, p[0], 0.15, p[1]))); [-0.3, 0.3].forEach(q => c.add(tube([[q, 0.32, 0.35], [q, 0.52, 0.28], [q, 0.54, -0.2]], 0.03, mChair, 12))); c.position.set(x, 0, 0.35); c.rotation.y = ry; o.add(c); });
    return o;
  }
  /* ---- toy houses and a windmill for the second plane */
  const matte = (c, o, rough) => detail(std({ color: c, roughness: rough || 0.9, envMapIntensity: 0.5 }), o), plaster = { scale: [5, 5, 5], warp: 1, crack: 0.10, tint: 0.13, bump: 0.035, stain: [0.90, 0.86, 0.78] };
  const wall = matte(0xe9e2d3, plaster), wood = matte(0x6e4a30, { scale: [16, 1.6, 16], warp: 0.8, crack: 0.7, tint: 0.35, bump: 0.02 }, 0.75), stone = matte(0x9a948c, { scale: [4.5, 6.5, 4.5], warp: 1.2, crack: 1, tint: 0.35, bump: 0.08 }), frame = matte(0xf4f1ea, plaster, 0.6), sail = matte(0xeee7d8, { scale: [3, 26, 3], warp: 0.2, crack: 0.25, tint: 0.12, bump: 0.01 });
  const glass = std({ color: 0x27384a, roughness: 0.08, metalness: 0.2, envMapIntensity: 0.9 }), CLAY = [0xb3583a, 0x5d6f86, 0xb58a45], clayMat = detail(std({ color: 0xffffff, roughness: 0.88, envMapIntensity: 0.5 }), { scale: [9, 9, 9], warp: 1, crack: 0.2, tint: 0.28, bump: 0.02 });
  clayMat.side = THREE.DoubleSide;
  const roofBase = CLAY.map(c => matte(new THREE.Color(c).multiplyScalar(0.6), plaster)), tileGeo = new THREE.CylinderGeometry(0.105, 0.125, 0.30, 9, 1, true, -Math.PI / 2, Math.PI); tileGeo.rotateX(-Math.PI / 2); tileGeo.rotateY(Math.PI / 2);      // half-round clay tile lying along x
  function tiles(c, len, wide, dir) {                            // rows of separate tiles, each with its own shade; dir: +1 slope falls to +x
    const nx = Math.round(len / 0.235), nz = Math.round(wide / 0.205), im = new THREE.InstancedMesh(tileGeo, clayMat, nx * nz), o = new THREE.Object3D(), col = new THREE.Color();
    for (let i = 0, q = 0; i < nx; i++) for (let j = 0; j < nz; j++, q++) { const v = hash3(i, j, c); o.position.set((i + 0.5) / nx * len - len / 2, 0.02 + 0.012 * v, ((j + 0.5) / nz - 0.5) * wide); o.rotation.set(0, dir > 0 ? 0 : Math.PI, 0); o.rotateZ(0.09); o.rotateY((v - 0.5) * 0.09); o.updateMatrix(); im.setMatrixAt(q, o.matrix);
      col.set(CLAY[c]).convertSRGBToLinear().multiplyScalar(0.55 + 0.50 * hash3(j, i, 7)); im.setColorAt(q, col); }
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im;
  }
  const box = (w, h, d, b) => { const g = new THREE.ExtrudeGeometry(rr(w / 2 - b, h / 2 - b, Math.min(w, h) * 0.12), { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 6 }); g.translate(0, h / 2, -d / 2 + b); return g; };
  const gW = box(0.44, 0.48, 0.07, 0.015), gG = box(0.34, 0.38, 0.03, 0.005), gV = box(0.03, 0.38, 0.03, 0.005), gH = box(0.34, 0.03, 0.03, 0.005), gS = box(0.52, 0.05, 0.14, 0.01);
  const win = (x, y, z, ry) => { const o = group(mesh(gW, frame), mesh(gG, glass, 0, 0.05, 0.03), mesh(gV, frame, 0, 0.05, 0.05), mesh(gH, frame, 0, 0.225, 0.05), mesh(gS, stone, 0, -0.04, 0.05)); o.position.set(x, y, z); o.rotation.y = ry; return o; };      // frame, glass, bars, sill
  const HOUSE = (c, tall) => () => {
    const h = tall ? 1.9 : 1.25, w = 1.7, d = 1.5, o = group(), g = new THREE.Shape(); g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.lineTo(w / 2, h); g.lineTo(0, h + 0.85); g.lineTo(-w / 2, h);
    const body = new THREE.ExtrudeGeometry(g, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }); body.translate(0, 0, -d / 2); o.add(mesh(body, wall));
    [-1, 1].forEach(q => { const m = mesh(box(1.52, 0.10, d + 0.42, 0.03), roofBase[c]), t = tiles(c, 1.55, d + 0.42, q); m.rotation.z = t.rotation.z = -q * Math.PI / 4; m.position.set(q * 0.54, h + 0.40, 0); t.position.set(q * 0.615, h + 0.475, 0); o.add(m, t); });
    const ridge = tiles(c, d + 0.42, 0.20, 1); ridge.rotation.y = Math.PI / 2; ridge.position.set(0, h + 1.02, 0); ridge.scale.set(1, 1.3, 1.3); o.add(ridge, mesh(box(w + 0.16, 0.24, d + 0.16, 0.03), stone));
    o.add(mesh(box(0.54, 0.90, 0.07, 0.02), frame, -0.32, 0, d / 2 + 0.06), mesh(box(0.42, 0.82, 0.08, 0.02), wood, -0.32, 0, d / 2 + 0.09), mesh(new THREE.SphereGeometry(0.025, 10, 8), chrome, -0.18, 0.40, d / 2 + 0.15), mesh(box(0.62, 0.09, 0.30, 0.02), stone, -0.32, 0, d / 2 + 0.22), mesh(box(0.28, 0.78, 0.28, 0.02), stone, 0.5, h + 0.35, -0.3), mesh(box(0.36, 0.08, 0.36, 0.02), stone, 0.5, h + 1.10, -0.3), win(0.36, 0.52, d / 2 + 0.05, 0), mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 24).rotateX(Math.PI / 2), glass, 0, h + 0.25, d / 2 + 0.06));
    o.add(halo(0.1, 0.65, d / 2 + 0.55, 2.7));
    if (tall) [-0.36, 0.36].forEach(x => o.add(win(x, 1.24, d / 2 + 0.05, 0)));
    [-0.3, 0.35].forEach(z => o.add(win(w / 2 + 0.05, 0.55, z, Math.PI / 2), win(-w / 2 - 0.05, 0.55, z, -Math.PI / 2)));
    return o;
  };
  function MILL() {
    const o = group(mesh(new THREE.CylinderGeometry(0.52, 0.88, 2.9, 28), wall, 0, 1.45, 0), mesh(new THREE.CylinderGeometry(0.87, 0.94, 0.4, 28), stone, 0, 0.2, 0), mesh(new THREE.CylinderGeometry(0.70, 0.66, 0.10, 28), wood, 0, 2.82, 0), mesh(new THREE.SphereGeometry(0.66, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), roofBase[0], 0, 2.86, 0), mesh(box(0.46, 0.85, 0.12, 0.03), wood, 0, 0, 0.86), mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 24).rotateX(Math.PI / 2), glass, 0, 1.75, 0.72));
    const hub = group(mesh(new THREE.SphereGeometry(0.17, 18, 12), wood)); hub.position.set(0, 2.95, 0.85);
    for (let i = 0; i < 4; i++) { const b = group(mesh(box(0.09, 1.75, 0.08, 0.02), wood), mesh(box(0.46, 1.25, 0.04, 0.01), sail, 0.20, 0.45, 0)); b.rotation.z = i * Math.PI / 2 + 0.4; hub.add(b); }
    o.add(halo(0, 1.75, 1.1, 1.6));
    const ax = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 10).rotateX(Math.PI / 2), wood, 0, 2.95, 0.6); o.add(hub, ax); o.userData.tick = t => { hub.rotation.z = -t * 0.7; }; return o;
  }
  /* ---- a grassy knoll that tips the pool towards the viewer */
  const kg = sdfGeo((x, y, z) => Math.max((Math.hypot(x / 3.3, y / 0.95, z / 1.9) - 1) * 0.9 + 0.05 * noise(x, y, z), 0.943 * (y - 0.40) + 0.333 * z), [-3.7, -0.2, -2.3], [3.7, 1.3, 2.3], 0.16, 0.3);
  const lawn = { root: [0.13, 0.21, 0.05], tip: [0.45, 0.62, 0.20] };
  const KNOLL = () => { const m = mesh(kg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); return group(m, shells(kg, furMaterial(Object.assign({ len: 0.12, density: 28 }, lawn)), SH)); };

  /* ---- meadow ribbon (polar strip on the floor) + tall blades the caterpillar crawls through */
  const meadowMat = furMaterial(Object.assign({ len: 0.16, density: 25, patchy: 1 }, lawn));
  const bladeMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: shared, vertexShader: `
      attribute vec4 at; attribute vec3 sh; uniform float time, px; uniform vec4 catPos, wave; varying float vY, vR; varying float vSh; varying vec3 vW;
      void main() {                                             // at = x, z, height, turn; sh = lean, random, width
        float y = position.y, k = y * y; vY = y; vR = sh.y;
        vec2 dir = vec2(cos(at.w), sin(at.w)); vec3 p = vec3(at.x, y * at.z, at.y); float wide = max(sh.z, 0.55 * -(viewMatrix * vec4(p, 1.0)).z / (projectionMatrix[1][1] * px)); p.xz += dir * position.x * wide;      // never thinner than a pixel
        vec2 bend = vec2(-dir.y, dir.x) * sh.x; bend += vec2(1.0, 0.3) * sin(time * 1.5 + at.x * 0.8 + at.y * 1.1) * 0.10;
        vec2 away = at.xy - catPos.xz; float d = length(away); bend += away / max(d, 0.05) * (1.0 - smoothstep(0.3, 1.25, d / catPos.w)) * 0.95;    // parts around the body
        vec2 w = at.xy - wave.xz; float q = length(w), ring = exp(-pow((q - wave.w * 5.0) * 1.3, 2.0)) * max(1.0 - wave.w, 0.0) * step(0.001, wave.w); bend += w / max(q, 0.05) * ring * 0.9;
        p.xz += bend * k * at.z; p.y -= dot(bend, bend) * 0.28 * k * at.z; vSh = 1.0 - 0.35 * (1.0 - smoothstep(0.3, 1.2, d / catPos.w));
        vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`, fragmentShader: SUN_GLSL + `varying float vY, vR, vSh; varying vec3 vW; void main() { vec3 c = mix(vec3(0.13, 0.21, 0.05), mix(vec3(0.38, 0.57, 0.16), vec3(0.54, 0.69, 0.27), vR), pow(vY, 0.8)); c = mix(c, vec3(0.66, 0.62, 0.30) * (0.45 + 0.55 * vY), smoothstep(0.80, 1.0, vR) * 0.75); vec3 own = c; c *= mix(shade, lit, sunlit(vW, vec2(fract(vR * 7.3), fract(vR * 13.7)) - 0.5, 0.0025)); c += own * pool(vW) * 1.5; gl_FragColor = vec4(c * vSh, 1.0); }` });
  const near = new THREE.Group(), mid = new THREE.Group(), vil = new THREE.Group(), fore = new THREE.Group(), far = new THREE.Group(), sky = new THREE.Group(); let ticks = [];

  /* warm light from the windows: the glass glows and a soft halo hangs in front of every house */
  const haloMat = new THREE.SpriteMaterial({ color: 0xffa04a, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0, map: (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,0.35)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })() });
  const halo = (x, y, z, s) => { const o = new THREE.Sprite(haloMat); o.position.set(x, y, z); o.scale.set(s, s * 0.8, 1); o.renderOrder = 4; return o; };
  function windows(k) { glass.emissive.set(0xff9a3c).convertSRGBToLinear(); glass.emissiveIntensity = k * 1.7; haloMat.opacity = k * 0.42; haloMat.visible = k > 0; }
  /* fireflies over the meadow */
  const flyMat = new THREE.ShaderMaterial({ uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 rnd; uniform float time, flies, px; varying float a;
      void main() { vec3 p = position + vec3(sin(time * 0.35 * rnd.x + rnd.y * 40.0), 0.45 * sin(time * 0.6 * rnd.z + rnd.x * 30.0), cos(time * 0.30 * rnd.z + rnd.w * 50.0)) * 0.7;
        vec4 m = viewMatrix * vec4(p, 1.0); a = flies * smoothstep(-0.2, 0.9, sin(time * (0.7 + rnd.w) + rnd.y * 60.0)); gl_Position = projectionMatrix * m; gl_PointSize = projectionMatrix[1][1] * (0.10 + 0.08 * rnd.x) / -m.z * px; }`,
    fragmentShader: "varying float a; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, g = max(1.0 - d, 0.0); gl_FragColor = vec4(mix(vec3(0.95, 1.0, 0.45), vec3(1.0, 1.0, 0.88), smoothstep(0.6, 0.9, g)), a * (g * g * 0.65 + smoothstep(0.70, 0.86, g))); }" });

  const tuftMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
  function TUFT() {
    const R = rng(91), P = [], C = [], I = [], q = 7;
    for (let b = 0; b < 170; b++) { const x = (R() + R() + R() - 1.5) * 1.7, z = (R() - 0.5) * 0.7, H = 0.80 + 0.55 * R() - Math.abs(x) * 0.36, lean = (x * 0.5 + (R() - 0.5) * 0.9), w = 0.05 + 0.04 * R(), hue = R(), i0 = P.length / 3;
      for (let i = 0; i <= q; i++) { const t = i / q, y = H * (t - 0.18 * t * t * Math.abs(lean)), px = x + lean * t * t * 0.7, ww = w * (1 - t * t * 0.96); P.push(px - ww, y, z, px + ww, y, z); const c = [lerp(0.13, lerp(0.40, 0.58, hue), t), lerp(0.22, lerp(0.58, 0.70, hue), t), lerp(0.05, 0.22, t)].map(v => Math.pow(v, 2.2)); C.push(...c, ...c.map(v => v * 1.15)); }
      for (let i = 0; i < q; i++) { const a = i0 + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return group(new THREE.Mesh(g, tuftMat));
  }
  /* slower layers: share of the scroll that a plane does not follow */
  const SLOW = { mid: 0.13, vil: 0.21, far: 0.29, sky: 0.20, fore: -0.30 };
  const midMat = furMaterial({ len: 0.16, density: 21, side: THREE.DoubleSide, root: [0.15, 0.23, 0.06], tip: [0.48, 0.64, 0.23] }), plainMat = furMaterial({ len: 0.30, density: 9, haze: 0.55, root: [0.24, 0.35, 0.10], tip: [0.50, 0.65, 0.25] });
  /* strip of grass along the arc; mask(t, r) > 0 inside, height(t, r) */
  /* the wall is long, so whatever is far outside the frame is not drawn. reach(r): how far from the frame's centre, as an angle, a thing at radius r is still in it */
  let seen = [], V = [1, 8]; const SIZE = new Map([[near, 6], [mid, 11], [vil, 11], [far, 20], [sky, 6], [fore, 4]]), LAG = new Map([[near, 0], [mid, SLOW.mid], [vil, SLOW.vil], [far, SLOW.far], [sky, SLOW.sky], [fore, SLOW.fore]]);
  const reach = r => { let a = 0; while (a < Math.PI && r * Math.sin(a) < V[0] * (V[1] + r * Math.cos(a))) a += 0.02; return a + 0.12; };
  const watch = (o, parent, a, half) => seen.push({ o, a, half, k: 1 - LAG.get(parent) });
  function ribbon(parent, t0, t1, r0, r1, nr, cell, height, mask, mat, count) {
    const nt = Math.round((t1 - t0) * (r0 + r1) / 2 / cell), P = [], FX = [], I = [];
    for (let i = 0; i <= nt; i++) for (let j = 0; j <= nr; j++) { const t = lerp(t0, t1, i / nt), r = lerp(r0, r1, j / nr); P.push(r * Math.sin(t), height(t, r), -r * Math.cos(t)); FX.push(clamp(mask(t, r) / 0.7 + 0.5, 0, 1), 1); }
    for (let i = 0; i < nt; i++) for (let j = 0; j < nr; j++) { const a = i * (nr + 1) + j, b = a + 1, c = a + nr + 1, d = c + 1; if (FX[a * 2] + FX[b * 2] + FX[c * 2] + FX[d * 2] > 0) I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("fx", new THREE.Float32BufferAttribute(FX, 2)); g.setIndex(I); g.computeVertexNormals();
    let up = 0; for (let q = 1; q < g.attributes.normal.array.length; q += 3) up += g.attributes.normal.array[q];
    if (up < 0) { for (let q = 0; q < I.length; q += 3) { const v = I[q + 1]; I[q + 1] = I[q + 2]; I[q + 2] = v; } g.setIndex(I); g.computeVertexNormals(); }
    /* cut into pieces about 0.4 rad long that share the vertices, so no seams */
    const parts = Math.max(Math.round((t1 - t0) / 0.4), 1), cut = Array.from({ length: parts }, () => []), idx = g.index.array, row = nr + 1;
    for (let q = 0; q < idx.length; q += 3) cut[Math.min(Math.floor(Math.min(idx[q], idx[q + 1], idx[q + 2]) / row / nt * parts), parts - 1)].push(idx[q], idx[q + 1], idx[q + 2]);
    cut.forEach((list, i) => {
      if (!list.length) return; g.setIndex(list); const m = shells(g, mat, count || SH), w = (t1 - t0) / parts; m.frustumCulled = false; m.renderOrder = 1;      // lawns first, then what stands on them
      watch(m, parent, t0 + (i + 0.5) * w, w / 2 + 0.1 + reach(r0)); parent.add(m);
    });
  }

  function build(L) {                                           // L: { R, X(c), path(theta), t0, t1, pt }
    for (const g of [near, mid, vil, far, sky, fore]) while (g.children.length) g.remove(g.children[0]);
    ticks = []; seen = []; V = L.view;
    const place = (parent, make, x, r, s, ry, y) => { const o = make(), t = x / L.R; o.position.set(r * Math.sin(t), y || 0, -r * Math.cos(t)); o.rotation.y = -t + (ry || 0); o.scale.setScalar(s); parent.add(o); watch(o, parent, t, reach(r) + SIZE.get(parent) / r); if (o.userData.tick) ticks.push(o.userData.tick); return o; };
    const { X, pt } = L, k = 1, x0 = L.t0 * L.R - 2, x1 = L.t1 * L.R + 2;
    /* the lists below describe one stretch of the wall; they repeat every `step` units along its whole length. at: place of x in a row */
    const along = (list, step, at = 1) => [-1, 0, 1, 2].flatMap(n => list.map(row => { const c = row.slice(); c[at] += n * step; return c; })).filter(c => c[at] > x0 && c[at] < x1);
    /* right behind the wall and in the clearings between the tiles */
    /* plane 1: low things around the trail */
    along([[BUSH, X(-0.62), 15.4, 0.95, 1], [ROCKS, X(0.42), 15.6, 0.50, -0.3], [BUSH, X(2.5), 15.3, 0.85, 0.4], [ROCKS, X(3.58), 15.0, 0.80, 0.35], [BUSH, X(3.2), 15.4, 0.7, 2],
      [BUSH, X(4.5), 15.3, 0.8, 1.4]], X(6)).forEach(([f, x, r, s, ry]) => place(near, f, x, r, s, ry));
    place(near, KNOLL, X(1.5), 16.0, k, 0); const p = place(near, POOL, X(1.5), 16.0, 0.80 * k, 0, 0.44 * k); p.rotation.order = "YXZ"; p.rotation.x = 0.34;
    place(near, LOUNGE, X(1.5) + 2.7 * k, 14.9, 0.66 * k, -0.35);
    /* `x` is the wall position an object lines up with when that spot is centred */
    const layer = (g, slow, height) => ([f, x, r, s, ry]) => place(g, f, x * (1 - slow), r, s, ry, height(x * (1 - slow) / L.R, r) - 0.05);
    /* plane 2: hills with trees */
    const hill = (t, r) => 0.10 + 1.1 * Math.max(noise(t * 5.5, 21, r * 0.16) + 0.22, 0) * smooth(clamp((r - 20.6) / 2.4, 0, 1)), lie = 1 - SLOW.mid;
    along([[TREE_B, -5.7, 24.2, 0.84, 0.3], [TREE_A, 2.0, 25.0, 0.80, 1.2], [TREE_B, 5.9, 24.4, 0.74, 2], [TREE_A, 10.0, 24.2, 0.80, 0.8], [TREE_B, 14.0, 24.8, 0.82, 1.1], [TREE_A, 18.0, 24.4, 0.80, 0], [TREE_B, 21.9, 24.8, 0.74, 2.4], [TREE_A, 27.6, 23.8, 0.88, 1.4], [TREE_B, 31, 24.4, 0.85, 0],
     [BUSH, 3.9, 22.6, 0.8, 1], [BUSH, 12.2, 22.4, 0.85, 2.2], [BUSH, 20.2, 22.6, 0.8, 0], [ROCKS, 7.8, 23.0, 0.5, 0.6], [ROCKS, 16.2, 23.2, 0.45, 2]], 41).forEach(layer(mid, SLOW.mid, hill));
    ribbon(mid, L.t0 * lie - 0.25, L.t1 * lie + 0.25, 16.4, 27.2, 32, 0.42, hill, (t, r) => 26.4 + 0.5 * noise(t * 9, 35, 1) - r, midMat);
    /* plane 3: the village on its own hills */
    const down = (t, r) => 0.10 + 1.7 * Math.max(noise(t * 6.5, 51, r * 0.12) + 0.30, 0) * smooth(clamp((r - 31) / 4, 0, 1)), lv = 1 - SLOW.vil, H1 = HOUSE(0), H2 = HOUSE(1, true), H3 = HOUSE(2);
    along([[H1, -3.1, 34.0, 1.10, 0.40], [H2, -0.6, 36.5, 1.05, -0.2], [H3, 2.0, 35, 1.0, 0.3], [H1, 6.1, 36, 1.0, -0.2], [H2, 10.0, 35.5, 1.0, 0.3], [H3, 14.1, 36, 1.0, -0.3], [H1, 18.0, 35, 1.0, 0.2],
     [MILL, 23.0, 35.0, 1.25, 0.12], [H3, 25.6, 36.0, 1.0, -0.35], [H2, 29.5, 35, 1.0, -0.4], [TREE_A, -4.8, 38, 0.8, 0], [TREE_B, 24.4, 38.5, 0.72, 2], [TREE_A, 8.1, 38, 0.8, 1], [TREE_B, 16, 38, 0.8, 1], [BUSH, -1.9, 33, 0.8, 0], [BUSH, 26.9, 33, 0.9, 1]], 37).forEach(layer(vil, SLOW.vil, down));
    ribbon(vil, L.t0 * lv - 0.3, L.t1 * lv + 0.3, 24.6, 41, 32, 0.55, down, (t, r) => 40 - r, midMat);
    /* right in front of the lens: out of focus tufts that rush past */
    const fs = 1 - SLOW.fore; if (!pt) along([[X(1.2), 6.0, 1.32, 0], [X(3.0), 6.2, 1.25, 1], [X(5.2), 5.9, 1.36, 3]], X(6), 0).forEach(([x, r, s, i]) => place(fore, TUFT, x * fs, r, s, i * 1.3));
    /* in front of the path: the caterpillar slips behind these */
    L.fore.forEach(([x, r, s, kind], i) => place(near, kind ? ROCKS : BUSH, x, r, s, i * 1.7));
    /* plane 4: mountains */
    const fl = 1 - SLOW.far, m = pt ? 1.0 : 1.3;
    along([[ISLAND, -3.2, 44, 1.10, -0.10], [SNOW, 3.8, 54, 1.25, 0.25], [ISLAND, 10.4, 50, 1.25, 0.4], [SNOW, 17.0, 54, 1.25, -0.3], [FALLS, 24.6, 43, 1.0, -0.05], [SNOW, 30.5, 55, 1.15, 0.2]], 41).forEach(([c, x, r, s, ry]) => place(far, c, x * fl, r, s * m, ry));
    ribbon(far, L.t0 * fl - 0.35, L.t1 * fl + 0.35, 37, 84, 30, 1.3, (t, r) => 0.08 + 1.1 * Math.max(noise(t * 7, 71, r * 0.07) + 0.15, 0) * smooth(clamp((r - 42) / 8, 0, 1)), () => 1, plainMat, 4);
    /* clouds */
    along([[CLOUD_A, X(-0.75), 17.5, 0.72, 7.0], [CLOUD_B, X(0.62), 21, 0.85, 9.4], [CLOUD_A, X(1.62), 17, pt ? 0.42 : 0.62, 6.3], [CLOUD_B, X(2.5), 20, 0.8, 9.0], [CLOUD_B, X(3.32), 17, pt ? 0.45 : 0.7, 6.9], [CLOUD_A, X(4.4), 21, 0.8, 9.4], [CLOUD_A, X(5.9), 17.5, 0.75, 7.2]], X(7.4)).forEach(([c, x, r, s, y], i) => {
      const o = place(sky, c, x, r, s, 0, y); ticks.push(t => { o.position.y = y + Math.sin(t * 0.5 + i * 1.7) * 0.10; o.rotation.z = Math.sin(t * 0.4 + i) * 0.03; }); });

    /* meadow */
    const T0 = L.t0, T1 = L.t1;
    const back = t => 17.9 + 0.5 * noise(t * 7, 0, 2) + 0.3 * noise(t * 21, 0, 5);      // the lawn runs on under the next plane, so no bare floor is left
    const edge = t => 14.9 + 0.8 * noise(t * 6, 0, 2) + 0.45 * noise(t * 19, 0, 5);
    ribbon(near, T0, T1, pt ? 4.6 : 7.4, 18.8, pt ? 52 : 42, 0.27, (t, r) => 0.03 + 0.05 * (1 + noise(t * 14, 0, r * 0.9)), (t, r) => back(t) - r, meadowMat);

    /* blades: thin everywhere, thick clumps on the viewer's side of the path */
    const R = rng(77), at = [], sh = [], n = (lite ? 3800 : 6400) * (T1 - T0), bed = pt ? 7.5 : 4.2;
    for (let i = 0; i < n * 3 && at.length < n * 4; i++) {
      const t = lerp(T0, T1, R()), pr = L.path(t), v = R(), r = pr - bed + v * (bed + 2.6), clump = noise(t * 9, 0, 11) * 0.65 + noise(t * 26, r * 0.8, 3) * 0.5, fore = r < pr - 0.25;
      if (r > edge(t) - 0.15) continue;
      const dens = clamp(0.24 + clump * (fore ? 1.5 : 0.9), 0.05, 1); if (R() > dens) continue;
      const tall = fore ? 0.30 + 0.52 * clamp(clump * 1.6, 0, 1) : 0.26 + 0.34 * clamp(clump, 0, 1);
      at.push(r * Math.sin(t), -r * Math.cos(t), tall * (0.65 + 0.6 * R()), R() * Math.PI); sh.push((R() - 0.5) * 1.1, R(), 0.026 + 0.022 * R());
    }
    const b = new THREE.InstancedBufferGeometry(), q = 4, bp = [], bi = []; for (let i = 0; i < q; i++) { const y = i / q, w = 1 - 0.55 * y * y; bp.push(-w, y, 0, w, y, 0); } bp.push(0, 1, 0);
    for (let i = 0; i < q - 1; i++) { const a = i * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } bi.push(q * 2 - 2, q * 2 - 1, q * 2);
    b.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3)); b.setIndex(bi);
    const parts = Math.max(Math.round((T1 - T0) / 0.4), 1), w = (T1 - T0) / parts, bins = Array.from({ length: parts }, () => [[], []]);
    for (let i = 0; i * 4 < at.length; i++) { const o = bins[clamp(Math.floor((Math.atan2(at[i * 4], -at[i * 4 + 1]) - T0 + (Math.atan2(at[i * 4], -at[i * 4 + 1]) < T0 ? Math.PI * 2 : 0)) / w), 0, parts - 1)]; o[0].push(...at.slice(i * 4, i * 4 + 4)); o[1].push(...sh.slice(i * 3, i * 3 + 3)); }
    bins.forEach(([a, s], i) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.setAttribute("position", b.attributes.position); g.setAttribute("at", new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute("sh", new THREE.InstancedBufferAttribute(new Float32Array(s), 3)); g.instanceCount = a.length / 4;
      const m = new THREE.Mesh(g, bladeMat); m.frustumCulled = false; watch(m, near, T0 + (i + 0.5) * w, w / 2 + 0.05 + reach(L.path(0) - bed - 1)); near.add(m);
    });

    const fp = [], fr = []; for (let i = 0; i < (lite ? 18 : 30) * (T1 - T0); i++) { const t = lerp(T0, T1, R()), r = L.path(t) - 2.2 + 5.5 * R(); fp.push(r * Math.sin(t), 0.45 + 1.7 * R() * R(), -r * Math.cos(t)); fr.push(R(), R(), R(), R()); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute("rnd", new THREE.Float32BufferAttribute(fr, 4)); const fm = new THREE.Points(fg, flyMat); fm.frustumCulled = false; fm.renderOrder = 4; near.add(fm);
    p.getWorldPosition(shared.poolPos.value);
  }
  function update(now, pan) { shared.time.value = now / 1000 % 1000; mid.rotation.y = -pan * SLOW.mid; vil.rotation.y = -pan * SLOW.vil; fore.rotation.y = -pan * SLOW.fore; far.rotation.y = -pan * SLOW.far; sky.rotation.y = -pan * SLOW.sky; ticks.forEach(f => f(now / 1000)); for (const s of seen) s.o.visible = Math.abs(s.a - pan * s.k) < s.half; }
  return { near, mid, vil, far, sky, fore, build, update, windows, tuft: tuftMat, uniforms: shared };
}
