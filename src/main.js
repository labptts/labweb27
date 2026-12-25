import "@fontsource-variable/inter-tight";
import "./styles.css";
import * as THREE from "three";
import { CYCLE, L0, L1, STEP, bodyGeo, cat, clamp, crawl, furUniforms, lerp, makeFur, skin, smooth, updateBody, updateFace } from "./scene/caterpillar.js";
import { FOG, makeScenery } from "./scene/scenery.js";
import { TRICKS, wings } from "./scene/tricks.js";
import { makeLens } from "./scene/lens.js";
import { applyLight, backdrop, pickLight } from "./scene/light.js";
import { CASES, REEL } from "./projects.js";
import { caseName, caseTitle, lang, setLang, t as text, translatePage } from "./i18n.js";
import { makeFilter } from "./filter.js";
import { contactOpen, contactTexts } from "./contact.js";

const ROWS = 2, COLS = Math.ceil(CASES.length / ROWS), REEL_I = CASES.length, item = i => i === REEL_I ? REEL : CASES[i], $ = id => document.getElementById(id);
const canvas = $("c"), device = $("device"), lite = matchMedia("(pointer: coarse)").matches || innerWidth <= 520;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

/* the names on the wall are drawn into textures once, so the font starts loading before the heavy scene is built */
const loadFont = () => document.fonts.load("500 40px 'Inter Tight Variable'", lang === "ru" ? "LAB Лаб" : "LAB").catch(() => 0);
const fontReady = loadFont();

/* ---------------------------------------------------------------- renderer, light */
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: location.hash === "#shot" }); } catch (e) { $("hint").textContent = text("noWebgl"); }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.5, 120);
const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(cat, hemi, sun, sun.target);      // colours come from light.js
const sharp = Math.min(window.devicePixelRatio || 1, 2), top = lite ? sharp : Math.max(sharp, 1.5);      // `top`: ordinary monitors get more pixels than they have, if the graphics card keeps up
let dpr = sharp;
if (renderer) {
  renderer.setPixelRatio(dpr); renderer.outputEncoding = THREE.sRGBEncoding; renderer.setClearColor(0xffffff, 1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
{ const s = sun.shadow.camera; s.left = -20; s.right = 20; s.top = 16; s.bottom = -14; s.near = 1; s.far = 70; }
skin.castShadow = true; makeFur(lite ? 22 : 32);
bodyGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(L1 / 2, 0.9, 0), L1);

const world = makeScenery(lite); scene.add(world.near, world.mid, world.vil, world.far, world.sky, world.fore); scene.fog = new THREE.Fog(0xffffff, FOG[0], FOG[1]);
let mood = null; const setLight = name => { mood = applyLight(name, { renderer, scene, sun, hemi, world }); for (const m of cards) m.material.color.setScalar(mood.cards); };
/* what is in focus and how soft each plane is */
const lens = renderer && makeLens(renderer, scene, camera, sun, world.uniforms, () => [cat, world.near], () => cards.filter(m => m.userData.s > 0.02), [
  { objects: [world.far], blur: 0.0085, scale: 0.5, shadow: 0 },
  { objects: [world.vil], blur: 0.0048, scale: 0.6, shadow: 34 },
  { objects: [world.sky], blur: 0.0040, scale: 0.5, shadow: 0 },
  { objects: [world.mid], blur: 0.0024, scale: 0.8, shadow: 24 },
  { objects: [world.fore], blur: 0.0110, scale: 0.4, shadow: 0, front: true },
], backdrop);

/* ---------------------------------------------------------------- project cards and the showreel in front of them */
const CW = 3.4, CH = CW * 336 / 512, ROW = 2.55, GAP = 0.6, PX = 1024 / CW, BAR = 96, PIC = lite ? 0.75 : 1;      // PX: canvas pixels in a unit of the scene, BAR: caption strip
const REEL_H = ROW + CH, REEL_W = (REEL_H * PX - BAR) * 16 / 9 / PX;                                       // as tall as both rows, the picture is 16:9
let cards = [];
function paint(m) {
  const u = m.userData, c = item(u.i), g = u.g, W = u.w * PX, H = u.h * PX, h = H - BAR, y = h + BAR / 2 + 2; g.setTransform(u.k, 0, 0, u.k, 0, 0);
  g.fillStyle = u.lit ? "#111" : "#fff"; g.fillRect(0, 0, W, H);
  g.fillStyle = u.i === REEL_I ? "#111" : "#efefec"; g.fillRect(0, 0, W, h);
  if (u.img) { const s = Math.max(W / u.img.width, h / u.img.height), w = W / s, t = h / s; g.drawImage(u.img, (u.img.width - w) * (c.focus ?? 0.5), (u.img.height - t) / 2, w, t, 0, 0, W, h); }
  if (u.i === REEL_I) {                                                       // play button in the corner, clear of the face
    const r = Math.max(W * 0.055, 85), x = r * 1.7, v = h - r * 1.7; g.beginPath(); g.arc(x, v, r, 0, 7); g.lineWidth = 5; g.strokeStyle = g.fillStyle = "#fff"; if (u.lit) g.fill(); g.stroke();
    g.fillStyle = u.lit ? "#111" : "#fff"; g.beginPath(); g.moveTo(x - r * 0.26, v - r * 0.40); g.lineTo(x + r * 0.44, v); g.lineTo(x - r * 0.26, v + r * 0.40); g.fill();
  }
  if (c.locked) { g.textBaseline = "middle"; g.textAlign = "center"; g.fillStyle = "#fff"; g.font = "500 150px 'Inter Tight Variable', Arial"; g.fillText("NDA", W / 2, h / 2 + 6); }
  g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = u.lit ? "#fff" : "#111"; g.font = "500 50px 'Inter Tight Variable', Arial"; g.fillText(caseName(c), 22, y);
  g.textAlign = "right"; g.fillStyle = u.lit ? "#b9b9b4" : "#6f6f6a"; g.font = "400 42px 'Inter Tight Variable', Arial"; g.fillText(caseTitle(c), W - 22, y);
  m.material.map.needsUpdate = true;
}
function sizeCard(m, w, h) {
  const u = m.userData, cv = document.createElement("canvas"); u.w = w; u.h = h; u.k = PIC * Math.min(1, 1600 / (w * PX)); cv.width = Math.round(w * PX * u.k); cv.height = Math.round(h * PX * u.k); u.g = cv.getContext("2d");
  const t = new THREE.CanvasTexture(cv), geo = new THREE.PlaneGeometry(w, h, u.i === REEL_I ? 24 : 1, 1), p = geo.attributes.position; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  if (u.i === REEL_I) for (let i = 0; i < p.count; i++) { const a = p.getX(i) / R; p.setXYZ(i, R * Math.sin(a), p.getY(i), R * (1 - Math.cos(a))); }      // the wide showreel follows the curve of the wall
  if (m.material.map) m.material.map.dispose(); m.geometry.dispose(); m.geometry = geo; m.material.map = t; paint(m);
}
/* the picture on a card is taken a little sharper than the graphics card would by itself: names and small print stay crisp */
function cardMaterial() {
  const m = new THREE.MeshBasicMaterial();
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "diffuseColor *= mapTexelToLinear(texture2D(map, vUv, -0.6));"); };
  return m;
}
function makeCards() {
  cards = [...CASES, REEL].map((c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), cardMaterial()), u = m.userData = { i, lit: false, img: null, shown: true, s: 1, a: 0, y: 0, a1: 0, y1: 0 }; m.castShadow = true; scene.add(m); sizeCard(m, CW, CH);
    if (c.poster) { const img = new Image(); img.onload = () => { u.img = img; paint(m); }; img.src = c.poster; } return m; });
}

/* ---------------------------------------------------------------- layout: the curved wall */
const R = 15, L = {}, S = { pan: 0, panT: 0, lo: 0, hi: 0, hover: -1, tap: -1, tapPan: 0, nx: 0, ny: 0, inside: false, mouse: false, px: 0, py: 0 };
const portrait = () => device.clientWidth < device.clientHeight * 0.8;
const X = c => c * 4;                                                 // even step, no gaps between the columns
let type = "";                                                       // chosen project type, "" = all
const tf = () => Math.tan(camera.fov * Math.PI / 360);
function layout(keep) {
  const f = keep && S.hi > S.lo ? (S.panT - S.lo) / (S.hi - S.lo) : 0, pt = L.pt = portrait(), H = device.clientHeight;
  L.R = R;
  L.X = X;
  L.path = t => 12.3 + 0.85 * Math.sin(t * 5.2 + 0.6);                      // the trail winds towards the viewer and away
  /* camera distance: the caterpillar's feet sit `low` px above the bottom edge, the top row `high` px below the top edge */
  const low = pt ? H * 0.23 : H * 0.125, high = pt ? H * 0.17 : H * 0.165, A = 1 - 2 * low / H, T = 1 - 2 * high / H, k = tf();
  L.d = Math.max((6.76 / k + 2.7 * A) / (A + T), pt ? 5.1 / (2 * camera.aspect * k) : 0); L.ty = A * k * (L.d - 2.7) - 0.06;
  L.hv = Math.atan(k * L.d * camera.aspect / 17);
  if (L.wide !== !pt) { L.wide = !pt; sizeCard(cards[REEL_I], pt ? CW : REEL_W, REEL_H); }                 // phone: one column wide
  L.reel = pt ? X(-1) : X(0) - CW / 2 - GAP - REEL_W / 2; L.view = [k * camera.aspect, L.d - R];
  [L.lo, L.hi] = range(COLS); arrange(true);
  L.t0 = L.lo - L.hv - 0.35; L.t1 = L.hi + L.hv + 0.35;
  L.fore = [-5, 0, 5, 10].flatMap(c => [[L.X(c + 0.6), 0.64], [L.X(c + 2.5), 0.58, 1], [L.X(c + 3.45), 0.70], [L.X(c + 4.5), 0.52, 1]]).filter(([x]) => x > L.t0 * R && x < L.t1 * R).map(([x, s, kind]) => [x, L.path(x / R) - 1.35, s, kind]);
  S.pan = S.panT = lerp(S.lo, S.hi, f); S.hover = S.tap = -1;
  world.build(L); W.t = goal(); W.u = -1; trailPoint(W.t, W.C); W.dir = 1; heading(W.t, 1, W.h);
  hint();
}
const hint = () => { $("hint").textContent = text(L.pt ? "hintPhone" : "hintWide"); };
/* how far the wall can be scrolled when it is `cols` columns long */
function range(cols) {
  if (L.pt) return [L.reel / R, X(cols - 1) / R];
  const a = (L.reel - REEL_W / 2 - 3.2) / R + L.hv, b = (X(cols - 1) + 7.6) / R - L.hv; return [Math.min(a, (a + b) / 2), Math.max(b, (a + b) / 2)];
}
/* projects of the chosen type close ranks from the left, the rest shrink away; the location stays as it is */
function arrange(now) {
  { const u = cards[REEL_I].userData; u.a = u.a1 = L.reel / R; u.y = u.y1 = 3.0 + ROW / 2; }                 // the showreel stays whatever type is chosen
  const list = CASES.map((_, i) => i).filter(i => !type || CASES[i].type === type), cols = Math.max(Math.ceil(list.length / ROWS), 1);
  for (const m of cards) {
    if (m.userData.i === REEL_I) continue; const u = m.userData, j = list.indexOf(u.i), was = u.shown; u.shown = j >= 0;
    if (u.shown) { u.a1 = X(Math.floor(j / ROWS)) / R; u.y1 = 3.0 + (ROWS - 1 - j % ROWS) * ROW; if (now || !was && u.s < 0.05) { u.a = u.a1; u.y = u.y1; } }
    if (now) u.s = u.shown ? 1 : 0;
  }
  L.stops = [L.reel / R, ...Array.from({ length: cols }, (_, c) => X(c) / R)]; [S.lo, S.hi] = range(cols); flow(0);
}
function flow(dt) {
  const k = reduce.matches ? 1 : 1 - Math.exp(-dt * 8);
  for (const m of cards) {
    const u = m.userData; u.a = lerp(u.a, u.a1, k); u.y = lerp(u.y, u.y1, k); u.s = lerp(u.s, u.shown ? 1 : 0, k);
    const r = R - Math.min(Math.abs(u.a - u.a1) * 2, u.i === REEL_I ? 0 : 0.02 * (u.i + 1));                       // cards that pass each other don't touch
    m.position.set(r * Math.sin(u.a), u.y, -r * Math.cos(u.a)); m.rotation.set(0, -u.a, 0); m.scale.setScalar(Math.max(u.s, 0.001)); m.visible = u.s > 0.02;
  }
}
function pickType(key) {
  type = key; S.hover = S.tap = -1; if (!renderer || !cards.length) return; arrange(false);
  S.panT = L.pt ? L.stops.reduce((a, s) => Math.abs(s - S.panT) < Math.abs(a - S.panT) ? s : a) : clamp(S.panT, S.lo, S.hi);
}

/* ---------------------------------------------------------------- the caterpillar is driven by the sideways scroll and by nothing else */
const W = { t: 0, u: -1, dir: 1, sc: 0.72, C: new THREE.Vector3(), h: new THREE.Vector3(1, 0, 0), h0: new THREE.Vector3(1, 0, 0), h1: new THREE.Vector3(1, 0, 0), k: 1, dt: 0, blinkT: -1e4, turnAt: 0, sway: 0, prev: null, trick: null, next: 0 };
const trailPoint = (t, v) => { const r = L.path(t); return v.set(r * Math.sin(t), 0, -r * Math.cos(t)); };
const heading = (t, dir, v) => { const a = trailPoint(t, new THREE.Vector3()); return trailPoint(t + dir * 0.12, v).sub(a).normalize(); };
/* where on the trail it belongs for the current scroll: enters on the left of the frame, ends up on the right */
function goal() { const f = clamp((S.pan - L.lo) / Math.max(L.hi - L.lo, 1e-3), 0, 1), a = L.hv * (L.pt ? 0.16 : 0.50); return S.pan + lerp(-a, a, f); }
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
  const pick = S.hover >= 0 ? S.hover : S.tap; canvas.style.cursor = S.hover >= 0 && !item(S.hover).locked || S.overCat ? "pointer" : "";
  if (pick === S.pick) return; S.pick = pick;
  for (const m of cards) { const u = m.userData, on = u.i === pick; if (u.lit !== on) { u.lit = on; paint(m); } }
  const bar = S.tap >= 0; $("pick").hidden = !bar; $("hint").hidden = bar; if (bar) { $("pn").textContent = caseName(item(S.tap)); $("pk").textContent = caseTitle(item(S.tap)); $("popen").hidden = !!item(S.tap).locked; }
}
function sheet(i) {
  if (i >= 0 && item(i).locked) return;                                       // under NDA: nothing to open
  const v = $("svideo"), note = $("snote"); $("sheet").classList.toggle("open", i >= 0); v.pause(); v.removeAttribute("src"); v.removeAttribute("poster"); v.load(); if (i < 0) return;
  const c = item(i); $("snm").textContent = caseName(c); $("skd").textContent = caseTitle(c); v.hidden = !c.url; note.hidden = !!c.url; note.textContent = text("soon");
  if (c.url) { if (c.poster) v.poster = c.poster; v.src = c.url; v.play().catch(() => {}); } $("close").focus();           // where autoplay is not allowed, the poster and the controls stay
}
$("svideo").addEventListener("error", () => {
  const v = $("svideo"), note = $("snote"), a = document.createElement("a"); if (!v.getAttribute("src")) return;
  a.href = v.src; a.target = "_blank"; a.rel = "noopener"; a.textContent = text("broken"); note.replaceChildren(a); v.hidden = true; note.hidden = false;
});

/* ---------------------------------------------------------------- input */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let drag = null;
const setNdc = e => { const r = canvas.getBoundingClientRect(); S.nx = (e.clientX - r.left) / r.width * 2 - 1; S.ny = -(e.clientY - r.top) / r.height * 2 + 1; };
const move = d => { S.panT = clamp(S.panT + d, S.lo, S.hi); };
function hit() { ndc.set(S.nx, S.ny); ray.setFromCamera(ndc, camera); if (ray.intersectObject(skin)[0] || ray.ray.distanceToPoint(centre) < 0.85) return "cat"; const h = ray.intersectObjects(cards.filter(m => m.userData.shown))[0]; return h ? h.object.userData.i : -1; }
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
device.addEventListener("wheel", e => { if (contactOpen() || $("sheet").classList.contains("open")) return; e.preventDefault();
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; move(clamp(d, -160, 160) * 0.00085); }, { passive: false });
addEventListener("keydown", e => { if (e.key === "Escape") sheet(-1); else if (e.target.closest && e.target.closest(".filter")) return; else if (!contactOpen() && !$("sheet").classList.contains("open") && (e.key === "ArrowRight" || e.key === "ArrowLeft")) move(e.key === "ArrowRight" ? 0.27 : -0.27); });
$("close").addEventListener("click", () => sheet(-1));
const filter = makeFilter($("filter"), pickType);
function language() {
  translatePage(); contactTexts(); filter.texts(); for (const b of document.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", b.dataset.lang === lang);
  if (!renderer) { $("hint").textContent = text("noWebgl"); return; } if (!cards.length) return;
  hint(); S.tap = -1; loadFont().then(() => cards.forEach(paint));
}
for (const b of document.querySelectorAll("[data-lang]")) b.addEventListener("click", () => { if (b.dataset.lang !== lang) { setLang(b.dataset.lang); language(); } });
language();
$("popen").addEventListener("click", () => { if (S.tap >= 0) sheet(S.tap); });

/* ---------------------------------------------------------------- size, loop */
function resize() { const w = device.clientWidth, h = device.clientHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = portrait() ? 38 : 32; camera.updateProjectionMatrix(); lens.resize(); }
let rt = 0; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (renderer) { resize(); layout(true); } }, 120); });
let last = performance.now();
/* Keeps the frame rate up. A weak graphics card gets coarser scenery step by step, while the project cards keep the screen's own resolution (see lens.js).
   If a step changes nothing, the frame rate is capped by the browser or by battery saving, so the picture goes back to full quality and stays there. */
const Q = { q: 1, avg: 0, seen: 0, before: 0, from: 1, idle: 0, capped: false, ups: 0 };
function quality(q, d = sharp) { Q.q = q; canvas.dataset.quality = q.toFixed(2); if (d !== dpr) { dpr = d; resize(); } lens.resize(q); Q.avg = Q.seen = 0; }
function pace(raw) {
  if (++Q.seen <= 20) return; Q.avg = Q.avg ? lerp(Q.avg, raw, 0.04) : raw; if (Q.seen < 90 || Q.capped) return;
  const slow = Q.avg > 1 / 38, fast = Q.avg < 1 / 54;
  if (slow && dpr > sharp) return quality(1);
  if (slow) {
    if (!Q.before) Q.from = Q.q; else if (Q.avg > Q.before * 0.93) { if (++Q.idle > 1) { Q.capped = true; return quality(Q.from); } } else { Q.idle = 0; Q.from = Q.q; }
    if (Q.q > 0.4) { Q.before = Q.avg; quality(Math.max(Q.q * 0.8, 0.4)); } return;
  }
  Q.before = Q.idle = 0;
  if (fast && Q.q < 1 && Q.ups < 2 && Q.seen > 600) { Q.ups++; quality(Math.min(Q.q * 1.25, 1)); }           // a short hiccup must not leave the scene coarse for good
  else if (fast && Q.q === 1 && dpr < top && !Q.ups && Q.seen > 160) { Q.ups++; quality(1, top); }
}
function frame(now, dt) {
  if (S.mouse && S.inside && !drag) { const h = hit(); S.overCat = h === "cat"; S.hover = h === "cat" ? -1 : h; }
  light(now); flow(dt); shoot(reduce.matches ? 1 : dt); walk(now, dt); pose(now, dt); world.update(reduce.matches ? 0 : now, S.pan); lens.render(S.pan);
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now;
  if (document.hidden || raw > 0.5 || contactOpen() || $("sheet").classList.contains("open")) return;
  pace(raw);
  frame(now, Math.min(raw, 0.05));
}
function start() { makeCards(); setLight(pickLight()); resize(); layout(true); if (location.hash === "#shot") window.lab = { S, W, frame, startTrick, setLight, cards, quality, pace, Q }; else requestAnimationFrame(loop); }   // #shot: no loop, a test draws the frames it needs
if (renderer) Promise.race([fontReady, new Promise(r => setTimeout(r, 1500))]).then(start);
