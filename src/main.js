import "@fontsource-variable/inter-tight";
import "./styles.css";
import * as THREE from "three";
import { CYCLE, L0, L1, STEP, bodyGeo, cat, clamp, crawl, furUniforms, lerp, makeFur, skin, smooth, updateBody, updateFace } from "./scene/caterpillar.js";
import { FOG, makeScenery } from "./scene/scenery.js";
import { TRICKS, wings } from "./scene/tricks.js";
import { makeLens } from "./scene/lens.js";
import { CASES } from "./projects.js";

const N = CASES.length, ROWS = 2, COLS = N / ROWS, $ = id => document.getElementById(id);
const canvas = $("c"), device = $("device"), lite = matchMedia("(pointer: coarse)").matches || innerWidth <= 520;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

/* the names on the wall are drawn into textures once, so the font starts loading before the heavy scene is built */
const fontReady = document.fonts.load("500 40px 'Inter Tight Variable'").catch(() => 0);

/* ---------------------------------------------------------------- renderer, light */
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: location.hash === "#shot" }); } catch (e) { $("hint").textContent = "WebGL is off in this browser, so the 3D scene can't be shown."; }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.5, 120);
scene.add(cat, new THREE.HemisphereLight(0xffffff, 0xcfd4d8, 0.72));
const sun = new THREE.DirectionalLight(0xfffaf0, 0.95); scene.add(sun, sun.target);
let dpr = Math.min(window.devicePixelRatio || 1, 2);
if (renderer) {
  renderer.setPixelRatio(dpr); renderer.outputEncoding = THREE.sRGBEncoding; renderer.setClearColor(0xffffff, 1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const env = new THREE.Scene(); env.background = new THREE.Color(0xbfbfbf);
  const card = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  card(8, 5, -6, 7, 6, 6); card(6, 8, 8, 3, 4, 2.5); card(10, 3, 0, 9, -3, 3); card(12, 12, 0, -8, 0, 0.6);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.03).texture;
}
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
{ const s = sun.shadow.camera; s.left = -20; s.right = 20; s.top = 16; s.bottom = -14; s.near = 1; s.far = 70; }
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.16, depthWrite: false }));
const floor = new THREE.Mesh(new THREE.CircleGeometry(18.6, 96), new THREE.MeshBasicMaterial({ color: 0xffffff })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; scene.add(floor);   // white and solid: hides whatever goes underground; ends before the second plane
ground.rotation.x = -Math.PI / 2; ground.position.y = 0.02; ground.receiveShadow = true; ground.renderOrder = 2; scene.add(ground);
skin.castShadow = true; makeFur(lite ? 22 : 32);
bodyGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(L1 / 2, 0.9, 0), L1);

const world = makeScenery(lite); scene.add(world.near, world.mid, world.vil, world.far, world.sky, world.fore); scene.fog = new THREE.Fog(0xffffff, FOG[0], FOG[1]);
/* what is in focus and how soft each plane is */
const lens = renderer && makeLens(renderer, scene, camera, sun, world.uniforms, () => [cat, world.near, floor, ground, ...cards], [
  { objects: [world.far], blur: 0.0085, scale: 0.5, shadow: 0 },
  { objects: [world.vil], blur: 0.0048, scale: 0.6, shadow: 34 },
  { objects: [world.sky], blur: 0.0040, scale: 0.5, shadow: 0 },
  { objects: [world.mid], blur: 0.0024, scale: 0.8, shadow: 24 },
  { objects: [world.fore], blur: 0.0110, scale: 0.4, shadow: 0, front: true },
]);

/* ---------------------------------------------------------------- project cards */
const CW = 3.4, CH = CW * 336 / 512;
function cardTexture(c, on) {
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 672; const g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, 1024, 672);
  g.fillStyle = on ? "#111" : "#efefec"; g.fillRect(0, 0, 1024, 576);
  g.textBaseline = "middle"; g.textAlign = "center"; g.fillStyle = on ? "#fff" : "#7a7a75"; g.font = "400 44px 'Inter Tight Variable', Arial"; g.fillText(c[0], 512, 288);
  g.textAlign = "left"; g.fillStyle = "#111"; g.font = "500 50px 'Inter Tight Variable', Arial"; g.fillText(c[0], 22, 626);
  g.textAlign = "right"; g.fillStyle = "#6f6f6a"; g.font = "400 42px 'Inter Tight Variable', Arial"; g.fillText(c[1], 1002, 626);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
let cards = [];
function makeCards() {
  cards = CASES.map((c, i) => { const off = cardTexture(c, false), on = cardTexture(c, true), m = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.MeshBasicMaterial({ map: off }));
    m.userData = { i, off, on }; m.castShadow = true; scene.add(m); return m; });
}

/* ---------------------------------------------------------------- layout: the curved wall */
const R = 15, L = {}, S = { pan: 0, panT: 0, lo: 0, hi: 0, hover: -1, tap: -1, tapPan: 0, lit: -2, nx: 0, ny: 0, inside: false, mouse: false, px: 0, py: 0 };
const portrait = () => device.clientWidth < device.clientHeight * 0.8;
const tf = () => Math.tan(camera.fov * Math.PI / 360);
function layout(keep) {
  const f = keep && S.hi > S.lo ? (S.panT - S.lo) / (S.hi - S.lo) : 0, pt = L.pt = portrait(), H = device.clientHeight;
  L.R = R; const col = c => c * 4;                                    // even step, no gaps between the columns
  L.X = col;
  L.path = t => 12.3 + 0.85 * Math.sin(t * 5.2 + 0.6);                      // the trail winds towards the viewer and away
  /* camera distance: the caterpillar's feet sit `low` px above the bottom edge, the top row `high` px below the top edge */
  const low = pt ? H * 0.23 : H * 0.125, high = pt ? H * 0.17 : H * 0.165, A = 1 - 2 * low / H, T = 1 - 2 * high / H, k = tf();
  L.d = Math.max((6.76 / k + 2.7 * A) / (A + T), pt ? 5.1 / (2 * camera.aspect * k) : 0); L.ty = A * k * (L.d - 2.7) - 0.06;
  cards.forEach((m, i) => { const t = col(Math.floor(i / ROWS)) / R; m.position.set(R * Math.sin(t), 3.0 + (ROWS - 1 - i % ROWS) * 2.55, -R * Math.cos(t)); m.rotation.set(0, -t, 0); });
  L.stops = Array.from({ length: COLS }, (_, c) => col(c) / R);
  L.hv = Math.atan(k * L.d * camera.aspect / 17);
  if (pt) { S.lo = L.stops[0]; S.hi = L.stops[COLS - 1]; }
  else { const a = (col(0) - 6.4) / R + L.hv, b = (col(COLS - 1) + 7.6) / R - L.hv; S.lo = Math.min(a, (a + b) / 2); S.hi = Math.max(b, (a + b) / 2); }
  L.t0 = S.lo - L.hv - 0.35; L.t1 = S.hi + L.hv + 0.35;
  L.fore = [[L.X(0.6), 0.64], [L.X(2.5), 0.58, 1], [L.X(3.45), 0.70], [L.X(4.5), 0.52, 1]].map(([x, s, kind]) => [x, L.path(x / R) - 1.35, s, kind]);
  S.pan = S.panT = lerp(S.lo, S.hi, f); S.hover = S.tap = -1; S.lit = -2;
  world.build(L); W.t = goal(); W.u = -1; trailPoint(W.t, W.C); W.dir = 1; heading(W.t, 1, W.h);
  $("hint").textContent = pt ? "Swipe to browse. Tap the caterpillar." : "Scroll sideways or drag. Click a project or the caterpillar.";
}

/* ---------------------------------------------------------------- the caterpillar is driven by the sideways scroll and by nothing else */
const W = { t: 0, u: -1, dir: 1, sc: 0.72, C: new THREE.Vector3(), h: new THREE.Vector3(1, 0, 0), h0: new THREE.Vector3(1, 0, 0), h1: new THREE.Vector3(1, 0, 0), k: 1, dt: 0, blinkT: -1e4, turnAt: 0, sway: 0, prev: null, trick: null, next: 0 };
const trailPoint = (t, v) => { const r = L.path(t); return v.set(r * Math.sin(t), 0, -r * Math.cos(t)); };
const heading = (t, dir, v) => { const a = trailPoint(t, new THREE.Vector3()); return trailPoint(t + dir * 0.12, v).sub(a).normalize(); };
/* where on the trail it belongs for the current scroll: enters on the left of the frame, ends up on the right */
function goal() { const f = clamp((S.pan - S.lo) / Math.max(S.hi - S.lo, 1e-3), 0, 1), a = L.hv * (L.pt ? 0.16 : 0.50); return S.pan + lerp(-a, a, f); }
function walk(now, dt) {
  const step = STEP * W.sc / 12.3, rest = goal() - W.t, behind = Math.abs(rest) / step;
  if (now - W.blinkT > 2600 + 1700 * Math.abs(Math.sin(W.t * 31))) W.blinkT = now;
  if (W.trick) return;
  if (W.u < 0) {
    if (behind < 0.42 || now < W.turnAt) return;
    if (Math.sign(rest) !== W.dir) { W.dir = Math.sign(rest); W.blinkT = now; W.turnAt = now + 110; heading(W.t, W.dir, W.h); return; }     // turns round behind a blink
    const len = Math.min(behind, 1) * step, a = new THREE.Vector3(); W.dt = W.dir * len; trailPoint(W.t + W.dt, a).sub(W.C); W.k = a.length() / (STEP * W.sc); W.h0.copy(W.h); W.h1.copy(a).normalize(); W.u = 0;
  }
  W.u += dt / CYCLE * (1.05 + 1.5 * clamp(behind - 0.8, 0, 7));
  W.h.copy(W.h0).lerp(W.h1, smooth(clamp(W.u / 0.22, 0, 1))).normalize();
  if (W.u >= 1) { W.C.addScaledVector(W.h1, STEP * W.k * W.sc); W.h.copy(W.h1); W.t += W.dt; trailPoint(W.t, W.C); W.u = -1; }
}
function startTrick(i) {
  if (W.trick) return; W.trick = { i, t: performance.now(), landed: false }; W.next = (i + 1) % TRICKS.length; if (W.u >= 0) { W.u = -1; W.C.addScaledVector(W.h1, STEP * W.k * W.sc); W.t += W.dt; trailPoint(W.t, W.C); W.h.copy(W.h1); }
}
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eul = new THREE.Euler(), off = new THREE.Vector3(), centre = new THREE.Vector3();
const FUR0 = furUniforms.furLen.value;
function pose(now, dt) {
  const M = { y: 0, dx: 0, rz: 0, ry: 0, sx: 1, sy: 1, size: 1, fur: 1, blink: 0, face: 0, look: { x: 0.25 * Math.sin(now / 1300), y: 0.15 }, wings: 0, flap: 0 };
  if (W.trick) {
    const T = TRICKS[W.trick.i], u = (now - W.trick.t) / 1000 / (reduce.matches ? 0.01 : T.dur);
    if (u >= 1) W.trick = null; else { T.run(Math.max(u, 0), M); M.face = smooth(clamp(u / 0.10, 0, 1)) * smooth(clamp((1 - u) / 0.10, 0, 1)); if (T.land && u > T.land && !W.trick.landed) { W.trick.landed = true; W.wave = now; world.uniforms.wave.value.set(W.C.x, 0, W.C.z, 0.001); } }
  }
  const wv = W.wave ? (now - W.wave) / 900 : 1; world.uniforms.wave.value.w = wv < 1 ? Math.max(wv, 0.001) : 0;
  const c = W.u >= 0 ? crawl(clamp(W.u, 0, 0.9999) * CYCLE) : { tail: 0, s: 0 }, tail = c.tail * W.k, s = c.s * W.k;
  const bl = (now - W.blinkT) / 220, blink = Math.max(M.blink, bl >= 0 && bl < 1 ? Math.sin(Math.PI * bl) ** 2 : 0);
  furUniforms.furLen.value = FUR0 * M.fur;
  const p = updateBody(tail, s); updateFace(tail, s, p, FUR0 * M.fur, blink, M.look);
  /* the face is on the +z side of the body, so walking left mirrors the model instead of showing its back */
  const mir = W.dir < 0 ? -1 : 1, sz = W.sc * M.size, sx = mir * sz * M.sx, sy = sz * M.sy * (1 + Math.sin(now / 900) * 0.012);
  cat.scale.set(sx, sy, sz * M.sx);
  let yaw = -Math.atan2(W.h.z * mir, W.h.x * mir);
  if (M.face) { const to = -S.pan - 0.22 * mir, d = to - yaw; yaw += Math.atan2(Math.sin(d), Math.cos(d)) * M.face; }          // plays every trick with its face to the viewer
  q1.setFromEuler(eul.set(0, yaw + M.ry, 0)); q2.setFromEuler(eul.set(0, 0, M.rz * mir)); cat.quaternion.copy(q1).multiply(q2);
  const along = tail + p.L / 2;
  centre.copy(W.C).addScaledVector(W.h, (along - L0 / 2) * W.sc + M.dx); centre.y = sy * p.R + M.y;
  cat.position.copy(centre).sub(off.set(along * sx, p.R * sy, 0).applyQuaternion(cat.quaternion));
  const vel = W.prev === null || !dt ? 0 : (along - W.prev) / dt; W.prev = along;
  W.sway = lerp(W.sway, clamp(-vel * 0.10, -0.5, 0.5), 0.12); furUniforms.sway.value.set(W.sway, 0, 0);
  wings.visible = M.wings > 0.01;
  if (wings.visible) { wings.position.set(along - 0.35, p.R * 1.85, 0); wings.scale.setScalar(Math.max(M.wings, 0.01) * 1.15); const a = 0.75 + 0.55 * M.flap * Math.sin(now / 1000 * 26); wings.children[0].rotation.x = -a; wings.children[1].rotation.x = a; }
  world.uniforms.catPos.value.set(centre.x, 0, centre.z, (0.95 + 0.45 * s) / (1 + Math.max(M.y, 0) * 0.9) + 0.02);
}

/* ---------------------------------------------------------------- camera */
const P = new THREE.Vector3(), T = new THREE.Vector3();
function shoot(dt) {
  S.pan = lerp(S.pan, S.panT, 1 - Math.exp(-dt * 7));
  const e = 1 - Math.exp(-dt * 3), on = S.mouse && S.inside; S.px = lerp(S.px, on ? S.nx : 0, e); S.py = lerp(S.py, on ? S.ny : 0, e);
  const b = L.d - R, t = S.pan + S.px * 0.045;
  T.set(R * Math.sin(S.pan), L.ty, -R * Math.cos(S.pan)); P.set(-b * Math.sin(t), L.ty + 0.35 + S.py * 0.4, b * Math.cos(t));
  camera.position.copy(P); camera.lookAt(T);
}
function light(now) {
  if (S.tap >= 0 && Math.abs(S.pan - S.tapPan) > 0.2) S.tap = -1;
  const pick = S.hover >= 0 ? S.hover : S.tap; canvas.style.cursor = S.hover >= 0 || S.overCat ? "pointer" : "";
  if (pick === S.lit) return; S.lit = pick;
  cards.forEach(m => { m.material.map = m.userData.i === pick ? m.userData.on : m.userData.off; });
  const bar = S.tap >= 0; $("pick").hidden = !bar; $("hint").hidden = bar; if (bar) { $("pn").textContent = CASES[S.tap][0]; $("pk").textContent = CASES[S.tap][1]; }
}
function sheet(i) {
  $("sheet").classList.toggle("open", i >= 0);
  if (i >= 0) { const c = CASES[i]; $("sfilm").textContent = c[0] + " film"; $("snm").textContent = c[0]; $("skd").textContent = c[1]; $("close").focus(); }
}

/* ---------------------------------------------------------------- input */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let drag = null;
const setNdc = e => { const r = canvas.getBoundingClientRect(); S.nx = (e.clientX - r.left) / r.width * 2 - 1; S.ny = -(e.clientY - r.top) / r.height * 2 + 1; };
const move = d => { S.panT = clamp(S.panT + d, S.lo, S.hi); };
function hit() { ndc.set(S.nx, S.ny); ray.setFromCamera(ndc, camera); if (ray.intersectObject(skin)[0] || ray.ray.distanceToPoint(centre) < 0.85) return "cat"; const h = ray.intersectObjects(cards)[0]; return h ? h.object.userData.i : -1; }
canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, moved: 0, x0: e.clientX, pan: S.panT }; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
canvas.addEventListener("pointermove", e => {
  S.mouse = e.pointerType === "mouse"; S.inside = true; setNdc(e); if (!drag) return;
  const dx = e.clientX - drag.x; drag.moved += Math.abs(dx); drag.x = e.clientX;
  if (drag.moved > 6) move(-dx * 2 * tf() * L.d / canvas.clientHeight / R);
});
canvas.addEventListener("pointerleave", () => { S.inside = false; S.hover = -1; S.overCat = false; });
canvas.addEventListener("pointercancel", () => { drag = null; });
canvas.addEventListener("pointerup", e => {
  const d = drag; drag = null; if (!d) return;
  if (d.moved > 6) {                                                         // phone: settle on a column, a short flick is enough for the next one
    if (L.pt) { const dir = Math.sign(d.x0 - e.clientX), near = L.stops.reduce((a, s) => Math.abs(s - S.panT) < Math.abs(a - S.panT) ? s : a), from = L.stops.reduce((a, s) => Math.abs(s - d.pan) < Math.abs(a - d.pan) ? s : a), i = L.stops.indexOf(from) + dir;
      S.panT = near === from && Math.abs(d.x0 - e.clientX) > 30 && L.stops[i] != null ? L.stops[i] : near; }
    return;
  }
  setNdc(e); const h = hit();
  if (h === "cat") return startTrick(W.next);
  if (h < 0) { S.tap = -1; return; }
  if (e.pointerType === "mouse" || S.tap === h) sheet(h); else { S.tap = h; S.tapPan = S.pan; }          // touch: first tap picks, second opens
});
device.addEventListener("wheel", e => { if ($("sheet").classList.contains("open")) return; e.preventDefault();
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; move(clamp(d, -160, 160) * 0.00085); }, { passive: false });
addEventListener("keydown", e => { if (e.key === "Escape") sheet(-1); else if (!$("sheet").classList.contains("open") && (e.key === "ArrowRight" || e.key === "ArrowLeft")) move(e.key === "ArrowRight" ? 0.27 : -0.27); });
$("close").addEventListener("click", () => sheet(-1));
$("popen").addEventListener("click", () => { if (S.tap >= 0) sheet(S.tap); });

/* ---------------------------------------------------------------- size, loop */
function resize() { const w = device.clientWidth, h = device.clientHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = portrait() ? 38 : 32; camera.updateProjectionMatrix(); lens.resize(); }
let rt = 0; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (renderer) { resize(); layout(true); } }, 120); });
let last = performance.now(), slow = 0, seen = 0;
function frame(now, dt) {
  if (S.mouse && S.inside && !drag) { const h = hit(); S.overCat = h === "cat"; S.hover = h === "cat" ? -1 : h; }
  light(now); shoot(reduce.matches ? 1 : dt); walk(now, dt); pose(now, dt); world.update(reduce.matches ? 0 : now, S.pan); lens.render(S.pan);
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now;
  if (document.hidden || raw > 0.5 || $("sheet").classList.contains("open")) return;
  /* weak GPU: lower the resolution step by step instead of dropping frames */
  if (++seen > 40) { slow = lerp(slow, raw, 0.04); if (slow > 1 / 38 && dpr > 0.8) { dpr = Math.max(dpr * 0.82, 0.8); resize(); seen = 0; slow = 0; } }
  frame(now, Math.min(raw, 0.05));
}
function start() { makeCards(); resize(); layout(true); if (location.hash === "#shot") window.lab = { S, W, frame, startTrick }; else requestAnimationFrame(loop); }   // #shot: no loop, a test draws the frames it needs
if (renderer) Promise.race([fontReady, new Promise(r => setTimeout(r, 1500))]).then(start);
