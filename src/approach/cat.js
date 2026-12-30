import * as THREE from "three";
import { CYCLE, L0, L1, LIGHT_DIR, STEP, bodyGeo, cat, clamp, crawl, furUniforms, lerp, makeFur, skin, smooth, updateBody, updateFace } from "../scene/caterpillar.js";
import { TRICKS, wings } from "../scene/tricks.js";

/* The caterpillar on a see-through canvas over the page. It crawls along the bottom edge as the page is scrolled, left to right,
   and moves into the elements marked data-cat when they come to the middle of the window. In `demo` it is drawn twice:
   as grey 3D blocking on the left of the border and with fur on the right. */
const PX = 100, FOV = 16;                                                 // screen pixels in a unit of the scene
const PLACES = { hero: { x: 0.56, size: 0.80 }, demo: { x: 0.5, size: 0.56, foot: 0.17 }, jump: { x: 0.80, size: 0.50, foot: 0.12 }, end: { x: 0.5, size: 0.80, foot: 0.05 } };

export function startCat(canvas, { wipe, reduce }) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: location.hash === "#shot" }); } catch (e) { document.documentElement.classList.add("no-gl"); return; }
  const lite = matchMedia("(pointer: coarse)").matches || innerWidth <= 520, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400);
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.setClearColor(0, 0); renderer.autoClear = false;
  LIGHT_DIR.set(-0.45, 0.80, 0.42).normalize(); const sun = new THREE.DirectionalLight(0xfffaf0, 0.95); sun.position.copy(LIGHT_DIR); scene.add(cat, sun, new THREE.HemisphereLight(0xffffff, 0xcfd4d8, 0.72)); scene.environment = room(renderer);
  makeFur(lite ? 22 : 32);

  /* two looks of one body: fur and blocking */
  const fur = cat.children.find(m => m.material && m.material.isShaderMaterial), green = skin.material, face = cat.children.filter(m => m.isMesh && m.material.isMeshPhysicalMaterial), colours = face.map(m => m.material);
  const puff = (m, k) => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${k};`); }; return m; };
  const clay = puff(new THREE.MeshStandardMaterial({ color: 0x9c9c96, roughness: 0.95, envMapIntensity: 0.5 }), "0.150"), greys = new Map(), grey = m => { if (!greys.has(m)) greys.set(m, new THREE.MeshStandardMaterial({ color: new THREE.Color(m.color).getHSL({ h: 0, s: 0, l: 0 }).l > 0.6 ? 0xe9e9e5 : 0x77776f, roughness: 0.8, side: THREE.DoubleSide })); return greys.get(m); };
  const wire = new THREE.LineSegments(lines(), puff(new THREE.LineBasicMaterial({ color: 0x3d3d3a, transparent: true, opacity: 0.55 }), "0.158")); wire.frustumCulled = false; wire.visible = false; cat.add(wire);
  const look = blocking => { fur.visible = !blocking; wire.visible = blocking; skin.material = blocking ? clay : green; face.forEach((m, i) => { m.material = blocking ? grey(colours[i]) : colours[i]; }); };
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false })); shadow.renderOrder = -1; scene.add(shadow);

  const places = [...document.querySelectorAll("[data-cat]")].map(el => ({ el, ...PLACES[el.dataset.cat], name: el.dataset.cat, met: false }));
  let W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 2);
  function resize() { W = innerWidth; H = canvas.clientHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); camera.aspect = W / H; camera.position.set(0, 0, H / PX / 2 / Math.tan(FOV * Math.PI / 360)); camera.updateProjectionMatrix(); }
  addEventListener("resize", resize); resize();

  const mouse = { x: 0, y: 0, on: false }, S = { y: scrollY, phase: 0, go: 0, dir: scrollY < 80 && !reduce ? -1 : 1, in: scrollY < 80 && !reduce, blink: -1e4, turn: scrollY < 80 && !reduce ? -1 : 1, born: 0, box: null, trick: null, next: 1, lx: 0.3, ly: 0.1 };
  const play = i => { if (!S.trick && !reduce) { S.trick = { i, t: 0 }; S.next = (i + 1) % TRICKS.length; } };
  const over = e => S.box && Math.abs(e.clientX - S.box.x) < S.box.w / 2 && Math.abs(e.clientY - S.box.y) < S.box.h / 2;
  addEventListener("pointermove", e => { mouse.on = e.pointerType === "mouse"; mouse.x = e.clientX; mouse.y = e.clientY; document.documentElement.style.cursor = mouse.on && over(e) && !e.target.closest("a,button,input,dialog") ? "pointer" : ""; }, { passive: true });
  addEventListener("click", e => { if (over(e) && !e.target.closest("a,button,input,dialog")) play(S.next); });
  let press = null; const demo = document.getElementById("demo"); demo.addEventListener("pointerdown", e => { press = [e.clientX, e.clientY]; }); demo.addEventListener("pointerup", e => { if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 5 && over(e)) play(S.next); });

  /* where it stands now: a mix of the bottom lane and the nearest marked element, worked out from the scroll alone */
  function spot() {
    const max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? clamp(scrollY / max, 0, 1) : 0, h = clamp(W * 0.05, 50, 84), half = h * 0.95, vh = innerHeight;
    const s = { x: lerp(half + 16, W - half - 16, p), y: vh - 10, h, w: 0, name: "" };
    for (const q of places) {
      const r = q.el.getBoundingClientRect(), c = Math.abs(r.top + r.height / 2 - vh / 2) / ((vh + r.height) / 2), w = 1 - smooth(clamp((c - (q.name === "hero" ? 0.62 : 0.42)) / 0.34, 0, 1)); if (w <= s.w) continue;
      const size = Math.min(r.height * q.size, r.width / (W < 760 ? 2.2 : 1.85)); s.w = w; s.name = q.name; s.rect = r;
      s.tx = r.left + r.width * (W < 760 ? 0.5 : q.x); s.ty = r.bottom - r.height * (q.foot || 0); s.th = size;
      if (w > 0.96 && !q.met && q.name !== "hero" && q.name !== "demo") { q.met = true; play(q.name === "end" ? 1 : 0); }
    }
    if (s.w) { s.x = lerp(s.x, s.tx, s.w); s.y = lerp(s.y, s.ty, s.w); s.h = lerp(s.h, s.th, s.w); } return s;
  }

  const eul = new THREE.Euler(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), off = new THREE.Vector3(), FUR = furUniforms.furLen.value;
  function frame(now, dt) {
    if (!S.born) S.born = now; wipe.tick(now);
    const at = spot(), dy = scrollY - S.y; S.y = scrollY; const speed = dt ? Math.abs(dy) / dt : 0; S.go = lerp(S.go, clamp(speed / 500, 0, 1), 1 - Math.exp(-dt * (speed > 40 ? 10 : 3.5)));
    if (Math.abs(dy) > 1 && Math.sign(dy) !== S.dir && at.w < 0.5) { S.dir = Math.sign(dy); S.blink = now; } if (at.w > 0.6 && S.dir < 0 && !S.in) { S.dir = 1; S.blink = now; }
    S.phase += dt * (0.55 + 1.5 * S.go);
    const M = { y: 0, dx: 0, rz: 0, ry: 0, sx: 1, sy: 1, size: 1, fur: 1, blink: 0, look: { x: 0, y: 0 }, wings: 0, flap: 0 };
    if (S.trick) { const T = TRICKS[S.trick.i]; S.trick.t += dt / T.dur; if (S.trick.t >= 1) S.trick = null; else T.run(S.trick.t, M); }

    /* crawl: it walks into the intro from the right edge and turns to the headline; in the demo it dances on the spot; otherwise it stretches as fast as the page is scrolled */
    const age = (now - S.born) / 1000, steps = 2, enter = clamp(age / (steps * CYCLE / 1.5), 0, 1), sz = at.h / 200, fr = S.phase % 1; let s, shift = 0;
    const inch = u => { const c = crawl(clamp(u, 0, 0.9999) * CYCLE); return c; };
    if (enter >= 1 || scrollY >= 80) S.in = false;
    if (S.in) { const c = crawl(enter * steps * CYCLE * 0.99999); s = c.s; shift = -(c.tail + lerp(L0, L1, c.s) / 2 - L0 / 2 - steps * STEP) * sz * PX; }
    else s = inch(fr).s * Math.max(S.go, at.name === "demo" && !reduce ? 0.62 * at.w : 0) * (S.trick ? 0 : 1);
    const beat = at.name === "demo" && !reduce && !S.trick ? at.w : 0, sway = Math.sin(now / 1000 * Math.PI * 2);
    M.y += beat * 0.10 * Math.abs(sway); M.rz += beat * 0.05 * sway;

    /* eyes follow the pointer */
    const idle = !mouse.on, ex = idle ? 0.25 * Math.sin(now / 1300) : clamp((mouse.x - at.x) / (W * 0.3), -1, 1) * S.dir, ey = idle ? 0.15 : clamp((at.y - at.h * 0.6 - mouse.y) / (H * 0.35), -1, 1), k = 1 - Math.exp(-dt * 8); S.lx = lerp(S.lx, ex, k); S.ly = lerp(S.ly, ey, k);
    if (now - S.blink > 2600 + 1700 * Math.abs(Math.sin(now / 9000))) S.blink = now; const b = (now - S.blink) / 220, blink = Math.max(M.blink, b >= 0 && b < 1 ? Math.sin(Math.PI * b) ** 2 : 0);
    furUniforms.furLen.value = FUR * M.fur; const p = updateBody(0, s); updateFace(0, s, p, FUR * M.fur, blink, { x: S.lx + M.look.x, y: S.ly + M.look.y });
    S.turn = lerp(S.turn, S.dir, 1 - Math.exp(-dt * 14));                       // turns round behind a blink
    const mir = S.turn < 0 ? -1 : 1, size = sz * M.size, sx = mir * Math.max(Math.abs(S.turn), 0.25) * size * M.sx, sy = size * M.sy * (1 + Math.sin(now / 900) * 0.012);
    cat.scale.set(sx, sy, size * M.sx); q1.setFromEuler(eul.set(0.04, (-0.20 + M.ry) * mir, 0)); q2.setFromEuler(eul.set(0, 0, M.rz * mir)); cat.quaternion.copy(q1).multiply(q2);
    const cx = (at.x + shift - W / 2) / PX, ground = (H / 2 - at.y) / PX;
    cat.position.set(cx + M.dx * sz, ground + sy * p.R + M.y * sz, 0).sub(off.set(p.L / 2 * sx, p.R * sy, 0).applyQuaternion(cat.quaternion));
    furUniforms.sway.value.set(clamp(-S.go * 0.4, -0.5, 0.5), 0, 0);
    wings.visible = M.wings > 0.01; if (wings.visible) { wings.position.set(p.L / 2 - 0.35, p.R * 1.85, 0); wings.scale.setScalar(Math.max(M.wings, 0.01) * 1.15); const a = 0.75 + 0.55 * M.flap * Math.sin(now / 1000 * 26); wings.children[0].rotation.x = -a; wings.children[1].rotation.x = a; }
    const lift = 1 / (1 + Math.max(M.y, 0)); shadow.position.set(cx + M.dx * sz, ground + 0.02, -1.5 * sz); shadow.scale.set(p.L * sz * 1.32, 0.52 * sz, 1); shadow.material.opacity = 0.42 * lift;
    S.box = { x: at.x + shift, y: at.y - at.h / 2 - M.y * sz * PX, w: p.L * sz * PX * 1.15, h: at.h * 1.2 };

    /* draw: one pass, or two passes on both sides of the border */
    renderer.setScissorTest(false); renderer.clear();
    const edge = at.name === "demo" ? at.rect.left + at.rect.width * wipe.v : -1, cut = at.name === "demo" ? lerp(-20, edge, smooth(clamp(at.w * 1.4 - 0.4, 0, 1))) : -1;
    if (cut > 0) { renderer.setScissorTest(true); renderer.setScissor(0, 0, cut, H); look(true); renderer.render(scene, camera); renderer.setScissor(cut, 0, W - cut, H); look(false); renderer.render(scene, camera); }
    else { look(false); renderer.render(scene, camera); }
  }

  /* weak graphics cards get fewer pixels */
  let last = performance.now(), slow = 0; const player = document.getElementById("player");
  function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (document.hidden || player.open || raw > 0.5) return; if (raw > 1 / 34) slow++; else slow = Math.max(slow - 1, 0); if (slow > 70 && dpr > 0.8) { dpr = Math.max(dpr * 0.75, 0.8); slow = 0; resize(); } frame(now, Math.min(raw, 0.05)); }
  if (location.hash === "#shot") window.labCat = { frame, S, play, spot, resize }; else requestAnimationFrame(loop);
}

/* a sparse grid over the body, as in a 3D editor */
function lines() {
  const RV = 57, RINGS = 152, I = [], g = new THREE.BufferGeometry(); for (const n of ["position", "normal", "uv"]) g.setAttribute(n, bodyGeo.attributes[n]);
  for (let i = 4; i < RINGS - 3; i += 8) for (let j = 0; j < RV - 1; j++) I.push(i * RV + j, i * RV + j + 1);
  for (let j = 0; j < RV - 1; j += 4) for (let i = 0; i < RINGS - 1; i++) I.push(i * RV + j, (i + 1) * RV + j);
  g.setIndex(I); return g;
}
function blob() { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.45, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
/* reflections for the glossy eyes and lips: a white room with soft boxes */
function room(renderer) {
  const env = new THREE.Scene(), card = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  env.background = new THREE.Color(0xbfbfbf); card(8, 5, -6, 7, 6, 6); card(6, 8, 8, 3, 4, 2.5); card(10, 3, 0, 9, -3, 3); card(12, 12, 0, -8, 0, 0.6);
  const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(env, 0.03).texture; gen.dispose(); return t;
}
