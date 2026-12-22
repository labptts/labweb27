/* Four times of day. Everything that depends on the light reads it from here: sun and sky lamps, shadow colour,
   fog, sky picture, windows, pool, fireflies, and the colour of the site header.
   Colours in `sky`, `fog`, `lit`, `shade` are screen colours (0..1); lamp colours are ordinary hex. */
import * as THREE from "three";
import { LIGHT_DIR, furUniforms } from "./caterpillar.js";

const ORDER = ["day", "sunset", "blue", "night"];
const LIGHTS = {
  day: {
    dir: [-0.45, 0.80, 0.42], soft: 1, form: 0, sun: [0xfffaf0, 0.95], hemi: [0xffffff, 0xcfd4d8, 0.72], room: [0xffffff, 1],
    lit: [1.05, 1.03, 0.98], shade: [0.50, 0.56, 0.66], fog: [0.93, 0.97, 1.0], sky: [[0.74, 0.87, 1.0], [0.90, 0.96, 1.0], [1.0, 1.0, 1.0]], glow: [1.0, 1.0, 1.0, 0],
    cat: { lit: [1, 1, 1], shade: [1, 1, 1], rim: [0, 0, 0] }, water: [1, 1, 1], flat: [1, 1, 1], windows: 0, flies: 0, stars: 0, moon: 0, cards: 1, dark: false,
  },
  sunset: {
    dir: [-0.92, 0.42, 0.16], soft: 1.5, form: 1, sun: [0xff9d55, 1.45], hemi: [0xe9c3dc, 0x9a7468, 0.56], room: [0xffc9a0, 0.8],
    lit: [1.38, 1.02, 0.62], shade: [0.50, 0.43, 0.60], fog: [1.0, 0.80, 0.66], sky: [[0.52, 0.56, 0.82], [0.96, 0.68, 0.66], [1.0, 0.84, 0.62]], glow: [1.0, 0.70, 0.30, 0.75],
    cat: { lit: [1.18, 1.02, 0.78], shade: [0.74, 0.70, 0.80], rim: [0.55, 0.30, 0.08] }, water: [1.02, 0.84, 0.86], flat: [1.0, 0.80, 0.66], windows: 0.55, flies: 0, stars: 0, moon: 0, cards: 0.97, dark: false,
  },
  blue: {
    dir: [-0.62, 0.62, 0.30], soft: 2.4, form: 1, sun: [0x9db8ff, 0.62], hemi: [0x86a4ee, 0x46548c, 0.62], room: [0x7f9be0, 0.6],
    lit: [0.62, 0.75, 1.02], shade: [0.34, 0.44, 0.74], fog: [0.47, 0.57, 0.83], sky: [[0.10, 0.20, 0.50], [0.30, 0.46, 0.80], [0.80, 0.72, 0.84]], glow: [1.0, 0.66, 0.56, 0.45],
    cat: { lit: [0.80, 0.90, 1.0], shade: [0.50, 0.60, 0.88], rim: [0.10, 0.18, 0.45] }, water: [0.72, 0.92, 1.05], flat: [0.52, 0.62, 0.92], windows: 1, flies: 0.35, stars: 0.25, moon: 0, cards: 0.88, dark: true,
  },
  night: {
    dir: [-0.50, 0.72, -0.14], soft: 1.2, form: 1, sun: [0x9fc0ff, 0.55], hemi: [0x4a66b4, 0x1c2648, 0.40], room: [0x4a66b0, 0.35],
    lit: [0.50, 0.64, 0.98], shade: [0.17, 0.23, 0.44], fog: [0.13, 0.19, 0.38], sky: [[0.02, 0.04, 0.13], [0.06, 0.10, 0.26], [0.17, 0.25, 0.47]], glow: [0.45, 0.60, 1.0, 0.18],
    cat: { lit: [0.74, 0.86, 1.0], shade: [0.36, 0.46, 0.76], rim: [0.16, 0.28, 0.60] }, water: [0.80, 1.0, 1.06], flat: [0.26, 0.36, 0.66], windows: 1.25, flies: 1, stars: 1, moon: 1, cards: 0.80, dark: true,
  },
};

/* a different light on every visit: the next one in the circle; ?light=night asks for a certain one */
export function pickLight() {
  const asked = new URLSearchParams(location.search).get("light"); if (ORDER.includes(asked)) return asked;
  let last = -1; try { last = ORDER.indexOf(localStorage.getItem("lab-light")); } catch (e) { /* storage is off: random */ }
  const name = ORDER[last < 0 ? Math.floor(Math.random() * ORDER.length) : (last + 1) % ORDER.length];
  try { localStorage.setItem("lab-light", name); } catch (e) { /* same */ }
  return name;
}

/* sky picture behind all planes: gradient, glow around the sun's side, stars, moon. `view`: azimuth of the frame centre, half width, half height (tangents) */
export const backdrop = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { top: { value: new THREE.Vector3() }, middle: { value: new THREE.Vector3() }, low: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector4() }, stars: { value: 0 }, moon: { value: 0 }, side: { value: 0 }, time: { value: 0 }, view: { value: new THREE.Vector3(0, 1, 1) } },
  vertexShader: "varying vec2 v; void main() { v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `uniform vec3 top, middle, low, view; uniform vec4 glow; uniform float stars, moon, side, time; varying vec2 v;
    float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 17.0); }
    void main() {
      vec2 q = vec2(view.x + atan(v.x * view.y), v.y * view.z);                   // azimuth, height above the horizon
      float y = clamp(q.y / 0.30, 0.0, 1.0); vec3 c = mix(mix(low, middle, smoothstep(0.0, 0.50, y)), top, smoothstep(0.35, 1.0, y));
      float a = q.x - side; c = mix(c, glow.rgb, glow.a * exp(-a * a * 0.9) * exp(-max(q.y, 0.0) * 6.0));
      vec2 s = q * 95.0, id = floor(s), f = fract(s) - 0.5; float r = h(id), tw = 0.7 + 0.3 * sin(time * (1.0 + 2.0 * h(id + 9.0)) + r * 80.0);
      c += vec3(0.85, 0.92, 1.0) * stars * tw * step(0.90, r) * (0.35 + 0.65 * h(id + 3.0)) * smoothstep(0.17, 0.0, length(f - (vec2(h(id + 5.0), h(id + 7.0)) - 0.5) * 0.6)) * smoothstep(0.02, 0.14, q.y);
      vec2 m = q - vec2(-0.27, 0.215); float d = length(m), disc = smoothstep(0.0335, 0.0315, d), sea = 0.10 * smoothstep(0.012, 0.004, length(m - vec2(0.008, 0.007))) + 0.08 * smoothstep(0.010, 0.003, length(m + vec2(0.011, 0.004)));
      c = mix(c, vec3(1.0, 0.98, 0.91) - sea, disc * moon); c += vec3(0.42, 0.55, 0.90) * moon * (1.0 - disc) * (0.55 * exp(-(d - 0.032) * 34.0) + 0.22 * exp(-d * 7.0));
      gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - 0.5) / 160.0, 1.0);            // grain hides the steps of the gradient
    }`,
});

/* reflections for glossy things: a white room with soft boxes, tinted by the light */
function room(renderer, [hex, k]) {
  const env = new THREE.Scene(), tint = new THREE.Color(hex).convertSRGBToLinear().multiplyScalar(k); env.background = new THREE.Color(0xbfbfbf).multiply(tint);
  const card = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i).multiply(tint), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  card(8, 5, -6, 7, 6, 6); card(6, 8, 8, 3, 4, 2.5); card(10, 3, 0, 9, -3, 3); card(12, 12, 0, -8, 0, 0.6);
  const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(env, 0.03).texture; gen.dispose(); return t;
}

export function applyLight(name, { renderer, scene, sun, hemi, world }) {
  const l = LIGHTS[name], u = world.uniforms, b = backdrop.uniforms;
  LIGHT_DIR.set(...l.dir).normalize();                                       // shared by the lamps, the grass and the caterpillar
  sun.color.set(l.sun[0]); sun.intensity = l.sun[1];
  hemi.color.set(l.hemi[0]); hemi.groundColor.set(l.hemi[1]); hemi.intensity = l.hemi[2];
  if (scene.environment) scene.environment.dispose(); scene.environment = room(renderer, l.room);
  scene.fog.color.setRGB(...l.fog); u.fogCol.value.set(...l.fog); u.lit.value.set(...l.lit); u.shade.value.set(...l.shade); u.form.value = l.form; u.soft.value = l.soft;
  u.water.value.set(...l.water); u.tone.value.set(...l.flat); u.flies.value = l.flies; u.poolGlow.value = l.dark ? 1 : 0; world.windows(l.windows); world.tuft.color.setRGB(...l.flat).convertSRGBToLinear();
  furUniforms.lit.value.set(...l.cat.lit); furUniforms.shade.value.set(...l.cat.shade); furUniforms.rimCol.value.set(...l.cat.rim);
  b.top.value.set(...l.sky[0]); b.middle.value.set(...l.sky[1]); b.low.value.set(...l.sky[2]); b.glow.value.set(...l.glow); b.stars.value = l.stars; b.moon.value = l.moon; b.side.value = -0.75;
  document.documentElement.dataset.light = l.dark ? "dark" : "light";
  return l;
}
