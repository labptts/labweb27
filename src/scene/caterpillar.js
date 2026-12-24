import * as THREE from "three";
/* The LAB caterpillar: parametric body, shell fur, sticker face, crawl cycle.
   Same maths as the Blender model (caterpillar/caterpillar.py). Everything is added to the group `cat`. */
export const LIGHT_DIR = new THREE.Vector3(-0.45, 0.80, 0.42).normalize();
export const cat = new THREE.Group();
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = u => u * u * (3 - 2 * u);
const N_LEN = 150, N_RING = 56, N_CAP = 16;
const CREASES = [0.356, 0.644], LEAN = 0.25;
export const L0 = 3.1, L1 = 6.8, STEP = L1 - L0, CYCLE = 32 / 24;   // seconds per crawl step

function bodyParams(s) {
  return {
    R: lerp(1.0, 0.8, s), crease: lerp(0.33, 0.20, s), creaseW: lerp(0.20, 0.34, s),
    cap: lerp(0.78, 0.80, s), lean: lerp(LEAN, LEAN * 0.45, s), L: lerp(L0, L1, s),
  };
}
function radiusAt(x, L, p) {
  const e = p.cap; let r = 1;
  if (x < e) r = Math.pow(Math.max(1 - Math.pow((e - x) / e, 2.2), 0), 1 / 2.2);
  else if (x > L - e) r = Math.pow(Math.max(1 - Math.pow((x - (L - e)) / e, 2.2), 0), 1 / 2.2);
  for (const c of CREASES) {
    const d = (x - L * c) / p.creaseW;
    r *= 1 - p.crease * Math.exp(-Math.sqrt(d * d + 0.04) + 0.2);
  }
  r *= 0.90 + 0.10 * smooth(clamp((x / L - 0.5) / 0.25, 0, 1));
  return p.R * r;
}

/* ---------------------------------------------------------------- body mesh */
const RINGS = N_LEN + 2, RV = N_RING + 1;
const pos = new Float32Array(RINGS * RV * 3), uv = new Float32Array(RINGS * RV * 2);
const idx = [];
for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < N_RING; j++) {
  const a = i * RV + j, b = a + 1, c = a + RV, d = c + 1;
  idx.push(a, c, b, b, c, d);
}
export const bodyGeo = new THREE.BufferGeometry();
bodyGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
bodyGeo.setAttribute("uv", new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage));
bodyGeo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(RINGS * RV * 3), 3).setUsage(THREE.DynamicDrawUsage));
bodyGeo.setIndex(idx);
export const skin = new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: 0x5c9a14, roughness: 0.9 }));
skin.frustumCulled = false; cat.add(skin);

const ringX = new Float32Array(RINGS);
export function updateBody(tail, s) {
  const p = bodyParams(s), L = p.L, e = p.cap;
  // ring positions: dense at the rounded ends, like the Blender mesh
  let k = 0; ringX[k++] = 0;
  for (let i = 0; i < N_CAP; i++) ringX[k++] = e * (1 - Math.cos(lerp(0.12, Math.PI / 2, i / N_CAP)));
  const mid = N_LEN - 2 * N_CAP;
  for (let i = 0; i < mid; i++) ringX[k++] = lerp(e, L - e, i / (mid - 1));
  for (let i = N_CAP - 1; i >= 0; i--) ringX[k++] = L - e * (1 - Math.cos(lerp(0.12, Math.PI / 2, i / N_CAP)));
  ringX[k++] = L;
  for (let i = 0; i < RINGS; i++) {
    const x = ringX[i];
    const r = (i === 0 || i === RINGS - 1) ? 0.002 : radiusAt(x, L, p);
    for (let j = 0; j < RV; j++) {
      const a = -Math.PI / 2 + (j / N_RING) * Math.PI * 2;        // seam hidden underneath
      const oy = Math.sin(a) * r, oz = Math.cos(a) * r, o = (i * RV + j) * 3;
      pos[o] = tail + x + p.lean * oy; pos[o + 1] = p.R + oy; pos[o + 2] = oz;
      const q = (i * RV + j) * 2;
      uv[q] = (x / L) * L0; uv[q + 1] = (j / N_RING) * Math.PI * 2;   // skin space: fur stretches with the skin
    }
  }
  bodyGeo.attributes.position.needsUpdate = true;
  bodyGeo.attributes.uv.needsUpdate = true;
  bodyGeo.computeVertexNormals();
  // weld normals across the seam
  const n = bodyGeo.attributes.normal.array;
  for (let i = 0; i < RINGS; i++) {
    const a = (i * RV) * 3, b = (i * RV + N_RING) * 3;
    for (let c = 0; c < 3; c++) { const m = n[a + c] + n[b + c]; n[a + c] = m; n[b + c] = m; }
    const l = Math.hypot(n[a], n[a + 1], n[a + 2]) || 1;
    for (let c = 0; c < 3; c++) { n[a + c] /= l; n[b + c] /= l; }
  }
  bodyGeo.attributes.normal.needsUpdate = true;
  return p;
}

/* Soft edges for shell fur: colour goes out multiplied by alpha and is both blended and turned into MSAA coverage,
   so the shader writes the square root of alpha to get it once and not twice. `transparent` only puts fur after everything solid, far to near. */
export const SOFT = { transparent: true, alphaToCoverage: true, extensions: { derivatives: true }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

/* ---------------------------------------------------------------- shell fur */
export const furUniforms = {
  furLen: { value: 0.26 }, density: { value: 95.0 },
  lightDir: { value: LIGHT_DIR }, rootCol: { value: new THREE.Color(0.36, 0.60, 0.06) },
  tipCol: { value: new THREE.Color(0.68, 0.92, 0.20) }, sway: { value: new THREE.Vector3() },
  lit: { value: new THREE.Vector3(1, 1, 1) }, shade: { value: new THREE.Vector3(1, 1, 1) }, rimCol: { value: new THREE.Vector3() },
};
const furMat = new THREE.ShaderMaterial({
  ...SOFT, uniforms: furUniforms,
  vertexShader: `
    attribute float shell;
    uniform float furLen; uniform vec3 sway;
    varying vec2 vUv; varying float vShell; varying vec3 vN; varying vec3 vView;
    void main() {
      vUv = uv; vShell = shell;
      float k = shell * shell;
      vec3 p = position + normal * furLen * shell;
      p += (vec3(0.0, -0.10, 0.0) + sway) * furLen * k;          // tips droop and lag behind the motion
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float density; uniform vec3 lightDir, rootCol, tipCol, lit, shade, rimCol;
    varying vec2 vUv; varying float vShell; varying vec3 vN; varying vec3 vView;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float tufts(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
    void main() {
      vec2 g = vUv * density; vec2 id = floor(g);
      float rnd = hash(id), rnd2 = hash(id + 17.3), alpha = 1.0;
      float px = length(fwidth(g)), far = smoothstep(0.9, 2.6, px);       // strands per pixel: strands thinner than a pixel melt into an even coat instead of flickering
      vec2 f = fract(g) - 0.5 - (vec2(rnd2, hash(id + 5.1)) - 0.5) * 0.45;
      float tuft = tufts(g * vec2(0.52, 0.40));                    // locks of several strands: wide enough to stay still on screen
      float len = 0.42 + 0.58 * mix(rnd, tuft, 0.35 + 0.5 * far);  // every strand has its own length
      if (vShell > 0.02) {
        float k = vShell / len; if (k > 1.0) discard;
        float thick = 0.70 * (1.0 - 0.62 * k), w = clamp(px * 0.45, 0.05, 0.40);
        alpha = 1.0 - smoothstep(thick - w, thick + w, length(f));
        alpha = mix(alpha, clamp(2.6 * thick * thick, 0.0, 1.0), far) * (1.0 - smoothstep(0.78, 1.0, k));       // the tip fades out
        if (alpha < 0.02) discard;
      }
      vec3 n = normalize(vN);
      vec3 l = normalize((viewMatrix * vec4(lightDir, 0.0)).xyz);
      float wrap = dot(n, l) * 0.5 + 0.5;
      float h = vShell / len;
      vec3 col = mix(rootCol, tipCol, pow(h, 0.55));
      col *= 0.60 + 0.48 * wrap;
      col *= 0.90 + 0.20 * mix(rnd2, 0.5, far); col *= 0.86 + 0.28 * tuft;
      float rim = pow(1.0 - max(dot(n, vView), 0.0), 3.0);
      col += tipCol * rim * 0.22 * h;
      col *= mix(shade, lit, smoothstep(0.25, 0.85, wrap)); col += rimCol * rim * h * smoothstep(0.35, 0.8, wrap);
      alpha = sqrt(alpha); gl_FragColor = vec4(col * alpha, alpha);
    }`,
});
let fur = null;
export function makeFur(count) {
  if (fur) { cat.remove(fur); fur.geometry.dispose(); }
  const g = new THREE.InstancedBufferGeometry();
  g.index = bodyGeo.index;
  g.setAttribute("position", bodyGeo.attributes.position);
  g.setAttribute("normal", bodyGeo.attributes.normal);
  g.setAttribute("uv", bodyGeo.attributes.uv);
  const sh = new Float32Array(count);
  for (let i = 0; i < count; i++) sh[i] = i / (count - 1);
  g.setAttribute("shell", new THREE.InstancedBufferAttribute(sh, 1));
  g.instanceCount = count;
  fur = new THREE.Mesh(g, furMat); fur.frustumCulled = false; fur.renderOrder = 3; cat.add(fur);
}

/* ---------------------------------------------------------------- face stickers
   Rigid parts with a flat back: two craft "googly" eyes and a puffy mouth,
   all parallel to one plane. Sizes/positions measured on the reference. */
function domeGeo(power) {
  const pts = [];
  for (let i = 0; i <= 28; i++) {
    const rho = Math.sin((i / 28) * Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(rho, 1e-4), Math.pow(Math.max(1 - Math.pow(rho, power), 0), 1 / power)));
  }
  pts.reverse();                                  // rim first, top last
  const g = new THREE.LatheGeometry(pts, 56);
  g.rotateX(Math.PI / 2);                         // dome axis -> +Z
  g.computeVertexNormals();
  return g;
}
function mouthGeo() {
  const R = 0.175, W = 0.29, BEND = 0.095, NR = 48, DEPTH = 0.85;
  const core = [];
  for (let i = 0; i <= 60; i++) { const t = -1 + i / 30; core.push(new THREE.Vector3(W * t, BEND * (Math.pow(Math.abs(t), 1.8) - 0.35), 0)); }
  const rings = [];                                // {c, tx, ty, r, edge}
  const tan = (a, b) => new THREE.Vector3().subVectors(b, a).normalize();
  const t0 = tan(core[1], core[0]), t1 = tan(core[59], core[60]);
  for (let i = 11; i >= 1; i--) { const th = (i / 12) * Math.PI / 2; rings.push({ c: core[0].clone().addScaledVector(t0, R * Math.sin(th)), t: t0.clone().negate(), r: R * Math.cos(th), edge: R * (1 - Math.sin(th)) }); }
  let acc = 0;
  for (let i = 0; i <= 60; i++) {
    if (i) acc += core[i].distanceTo(core[i - 1]);
    rings.push({ c: core[i], t: tan(core[Math.max(i - 1, 0)], core[Math.min(i + 1, 60)]), r: R, edge: -1, s: acc });
  }
  const total = acc;
  for (const r of rings) if (r.edge < 0) r.edge = R + Math.min(r.s, total - r.s);
  for (let i = 1; i <= 11; i++) { const th = (i / 12) * Math.PI / 2; rings.push({ c: core[60].clone().addScaledVector(t1, R * Math.sin(th)), t: t1.clone(), r: R * Math.cos(th), edge: R * (1 - Math.sin(th)) }); }
  const P = [], I = [];
  rings.forEach(rg => {
    const bx = -rg.t.y, by = rg.t.x;              // in-plane perpendicular
    const fade = Math.pow(clamp((rg.edge - R * 1.1) / (R * 0.8), 0, 1), 0.6);
    for (let j = 0; j <= NR; j++) {
      let ph = (j / NR) * Math.PI * 2; const w = ph > Math.PI ? ph - 2 * Math.PI : ph;
      let m = DEPTH / Math.sqrt(Math.cos(w) ** 2 + (DEPTH * Math.sin(w)) ** 2);
      m *= 1 - 0.40 * fade * Math.exp(-Math.pow(Math.abs(w / 0.21), 1.4));   // groove between the lips
      const rr = rg.r * m;
      P.push(rg.c.x + bx * Math.sin(ph) * rr, rg.c.y + by * Math.sin(ph) * rr, Math.cos(ph) * rr);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < NR; j++) {
    const a = i * (NR + 1) + j, b = a + 1, c = a + NR + 1, d = c + 1; I.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}
const mWhite = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f4, roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.1 });
const mPupil = new THREE.MeshPhysicalMaterial({ color: 0x030304, roughness: 0.08, clearcoat: 0.8, clearcoatRoughness: 0.04, envMapIntensity: 0.35 });
const mLips = new THREE.MeshPhysicalMaterial({ color: 0x0618a4, roughness: 0.22, clearcoat: 0.35, clearcoatRoughness: 0.08, envMapIntensity: 0.30, side: THREE.DoubleSide });
const gWhite = domeGeo(3.2), gPupil = domeGeo(2.2);
const eyes = [-1, 1].map(() => {
  const w = new THREE.Mesh(gWhite, mWhite), p = new THREE.Mesh(gPupil, mPupil);
  w.matrixAutoUpdate = p.matrixAutoUpdate = false; cat.add(w, p); return { w, p };
});
const lips = new THREE.Mesh(mouthGeo(), mLips); lips.matrixAutoUpdate = false; cat.add(lips);

const V = () => new THREE.Vector3();
export function updateFace(tail, s, p, furLen, blink, look) {
  const L = p.L, xh = L - lerp(0.55, 0.66, s), Rh = radiusAt(xh, L, p);
  const Ph = new THREE.Vector3(tail + xh, p.R, 0);
  const right = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(0, 1, 0);
  const ang = -5 * Math.PI / 180;
  const f = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
  const poke = furLen * lerp(1, 0.9, s) * 0.55;
  const onHead = (a, b) => {
    const d = f.clone().addScaledVector(right, a).addScaledVector(up, b).normalize();
    const q = Ph.clone().addScaledVector(d, Rh);
    const x = clamp(xh + (q.x - Ph.x), 0, L), r = radiusAt(x, L, p);
    const ry = q.y - p.R, rz = q.z, rl = Math.hypot(ry, rz);
    if (rl < r) { q.y = p.R + ry / rl * r; q.z = rz / rl * r; }
    q.x += p.lean * (q.y - p.R);
    return q.addScaledVector(d, poke);
  };
  const onFace = (a, b) => { const c = Math.sqrt(Math.max(1 - a * a - b * b, 0.05)); return onHead(a / c, b / c); };
  const fn = f.clone().addScaledVector(right, 0.14).addScaledVector(up, 0.30).normalize();
  const pr = right.clone().addScaledVector(fn, -right.dot(fn)).normalize();
  const pu = V().crossVectors(fn, pr); if (pu.dot(up) < 0) pu.negate();
  const inPlane = (vx, vy, deg) => {
    const t = (12 + deg) * Math.PI / 180, c = Math.cos(t), sn = Math.sin(t);
    return V().addScaledVector(pr, c * vx - sn * vy).addScaledVector(pu, sn * vx + c * vy);
  };
  const ex = [Math.cos(12 * Math.PI / 180) * 0.165, Math.sin(12 * Math.PI / 180) * 0.165];
  const ep = [-1, 1].map(sg => onFace(0.07 + sg * ex[0], 0.64 + sg * ex[1]));
  const planeH = Math.max(...ep.map(q => q.clone().sub(Ph).dot(fn))) + 0.07 * Rh;
  [-1, 1].forEach((sg, i) => {
    const q = ep[i], c = q.clone().addScaledVector(fn, planeH - q.clone().sub(Ph).dot(fn)), tilt = -5 * sg;
    eyes[i].w.matrix.makeBasis(inPlane(0.170 * Rh, 0, tilt), inPlane(0, 0.255 * Rh * (1 - 0.92 * blink), tilt), fn.clone().multiplyScalar(0.06 * Rh)).setPosition(c);
    const pc = c.clone().addScaledVector(fn, 0.045 * Rh).add(inPlane((0.005 + look.x * 0.040) * Rh, (-0.022 + look.y * 0.050) * Rh, tilt));
    eyes[i].p.matrix.makeBasis(inPlane(0.116 * Rh, 0, tilt), inPlane(0, 0.188 * Rh * (1 - 0.97 * blink), tilt), fn.clone().multiplyScalar(0.05 * Rh)).setPosition(pc);
  });
  const lc = onFace(0.36, 0.22).addScaledVector(fn, 0.175 * Rh * 0.6);
  lips.matrix.makeBasis(inPlane(Rh, 0, -2), inPlane(0, Rh, -2), fn.clone().multiplyScalar(Rh)).setPosition(lc);
}

/* ---------------------------------------------------------------- crawl (same timing as the animatic) */
const back = (u, k) => { u -= 1; return 1 + u * u * ((k + 1) * u + k); };
export function crawl(t) {                                // t in seconds -> {tail, s}
  const cyc = Math.floor(t / CYCLE), u = t / CYCLE - cyc;
  if (u < 0.5) return { tail: cyc * STEP, s: back(Math.pow(smooth(u / 0.5), 0.9), 1.2) };
  const s = 1 - back(smooth((u - 0.5) / 0.5), 2.6);
  return { tail: cyc * STEP + L1 - (L0 + STEP * s), s };
}
