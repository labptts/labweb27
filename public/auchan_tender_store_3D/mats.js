// Procedural PBR textures and material setup for the store scenes (generated in the browser, no image files).
import * as THREE from 'three';
const rnd = s => { let x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
function vnoise(x, y, seed) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, h = (a, b) => rnd(a * 157.3 + b * 311.7 + seed * 17.1), u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; }
function fbm(x, y, seed, oct = 4) { let a = 0.5, f = 1, s = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, seed + i); f *= 2; a *= 0.5; } return s; }
function make(size, fn) { // fn(u,v) -> [r,g,b,height]  (0..1); returns {map,bump}
  const c = document.createElement('canvas'), b = document.createElement('canvas'); c.width = c.height = b.width = b.height = size; const g = c.getContext('2d'), gb = b.getContext('2d'), im = g.createImageData(size, size), ib = gb.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const p = fn(x / size, y / size), i = (y * size + x) * 4; im.data[i] = p[0] * 255; im.data[i + 1] = p[1] * 255; im.data[i + 2] = p[2] * 255; im.data[i + 3] = 255; ib.data[i] = ib.data[i + 1] = ib.data[i + 2] = p[3] * 255; ib.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); gb.putImageData(ib, 0, 0); const T = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: T(c, true), bump: T(b, false) };
}
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
export const TEX = {};
export function tile(c1, c2) { const a = hex(c1), g = hex(c2); return make(512, (u, v) => { const e = Math.min(u, 1 - u, v, 1 - v), gr = e < 0.012, n = fbm(u * 6, v * 6, 3) * 0.08 + fbm(u * 60, v * 60, 9, 2) * 0.03, k = gr ? 1 : 0.93 + n; const c = gr ? g : a; return [c[0] * k, c[1] * k, c[2] * k, gr ? 0.25 : 0.75 + fbm(u * 30, v * 30, 5, 2) * 0.1]; }); }
export function build() {
  TEX.wood = make(512, (u, v) => { const w = fbm(u * 2, v * 26, 1) * 0.9 + fbm(u * 8 + fbm(u * 3, v * 3, 4) * 2, v * 90, 2, 3) * 0.5, ring = 0.5 + 0.5 * Math.sin((v * 40 + fbm(u * 3, v * 5, 7) * 6) * 2), k = 0.78 + 0.22 * (w * 0.6 + ring * 0.4), seam = (u % 0.25) < 0.004 ? 0.75 : 1; return [k * seam, k * seam * 0.985, k * seam * 0.96, 0.4 + w * 0.4 * seam]; });
  TEX.card = make(512, (u, v) => { const n = fbm(u * 40, v * 40, 11, 3), fl = 0.5 + 0.5 * Math.sin(v * 512 * 0.35), k = 0.86 + n * 0.16 + fl * 0.03; return [k, k * 0.99, k * 0.97, 0.5 + fl * 0.25 + n * 0.2]; });
  TEX.plaster = make(512, (u, v) => { const n = fbm(u * 5, v * 5, 21) * 0.5 + fbm(u * 50, v * 50, 22, 2) * 0.25, k = 0.9 + n * 0.12; return [k, k, k, 0.5 + n * 0.5]; });
  TEX.metal = make(512, (u, v) => { const n = fbm(u * 3, v * 200, 31, 2), k = 0.93 + n * 0.08; return [k, k, k, 0.5 + n * 0.3]; });
  TEX.ribs = make(256, (u, v) => { const r = (v * 8) % 1, slot = r > 0.55 && (u * 6) % 1 > 0.18, k = slot ? 0.35 : 0.9 + fbm(u * 30, v * 30, 41, 2) * 0.1; return [k, k, k, slot ? 0.1 : 0.8]; });
  TEX.carpet = make(256, (u, v) => { const n = rnd(u * 9173.3 + v * 7411.7) * 0.5 + fbm(u * 40, v * 40, 51, 2) * 0.5, k = 0.7 + n * 0.4; return [k, k, k, n]; });
  TEX.speck = make(256, (u, v) => { const n = fbm(u * 14, v * 14, 61, 3), k = 0.82 + n * 0.3; return [k, k * 0.98, k * 0.95, n]; });
  TEX.atlas = atlas();
}
function atlas() { const S = 2048, C = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const W = ['ПЕЧЕНЬЕ', 'ВАФЛИ', 'ЧАЙ', 'МОЛОКО', 'КЕФИР', 'СЛИВКИ', 'ШОКОЛАД', 'КРЕКЕР', 'ПРЯНИКИ', 'СУШКИ', 'ЙОГУРТ', 'КАКАО', 'КОФЕ', 'ЗЕФИР', 'ОВСЯНОЕ', 'СОК'], P = ['#D9291C', '#1F4FA8', '#1F8A3B', '#F2B705', '#7A1F2E', '#E86A1A', '#5B2A86', '#0E7C86', '#2A2A2A'];
  for (let k = 1; k < 64; k++) { const col = k % 8, row = Math.floor(k / 8), x = col * C, y = (7 - row) * C, r = i => rnd(k * 13.7 + i), ac = P[Math.floor(r(1) * P.length)], ac2 = P[Math.floor(r(2) * P.length)]; g.save(); g.beginPath(); g.rect(x, y, C, C); g.clip();
    const style = Math.floor(r(3) * 4); g.globalAlpha = 0.92;
    if (style === 0) { g.fillStyle = '#FFFFFF'; g.fillRect(x + 18, y + 60, C - 36, 130); g.fillStyle = ac; g.fillRect(x, y, C, 34); }
    else if (style === 1) { g.fillStyle = ac; g.fillRect(x, y + 150, C, 106); g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(x + C / 2, y + 100, 96, 62, 0, 0, 7); g.fill(); }
    else if (style === 2) { g.fillStyle = '#FFFFFF'; g.fillRect(x, y + 40, C, 90); g.fillStyle = ac2; g.fillRect(x, y + 130, C, 14); g.fillStyle = ac; g.beginPath(); g.arc(x + 200, y + 200, 34, 0, 7); g.fill(); }
    else { g.fillStyle = ac; g.beginPath(); g.moveTo(x, y); g.lineTo(x + C, y); g.lineTo(x + C, y + 70); g.lineTo(x, y + 120); g.fill(); g.fillStyle = '#FFFFFF'; g.fillRect(x + 24, y + 140, C - 48, 80); }
    g.globalAlpha = 1; g.fillStyle = style === 1 ? ac : (style === 3 ? '#FFFFFF' : ac2 === ac ? '#2A2A2A' : ac2); g.font = '900 38px system-ui,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = W[Math.floor(r(4) * W.length)]; g.fillText(w, x + C / 2, y + (style === 3 ? 48 : style === 2 ? 84 : 104), C - 30);
    g.fillStyle = '#2A2A2A'; g.globalAlpha = 0.75; for (let i = 0; i < 3; i++) g.fillRect(x + 40, y + (style === 3 ? 160 : style === 1 ? 126 : 136) + i * 14, 90 + r(5 + i) * 80, 5); g.globalAlpha = 1;
    g.fillStyle = ac2; g.beginPath(); g.arc(x + 46, y + 214, 20, 0, 7); g.fill(); g.fillStyle = '#FFFFFF'; g.font = '700 15px system-ui,Arial'; g.fillText(String(Math.floor(50 + r(8) * 450)) + 'г', x + 46, y + 215); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.premultiplyAlpha = false; return t; }
export function tri(m, tex, scale, bumpK = 0.6, key = 'x') { // world-space (triplanar) texture + bump on a standard material
  m.onBeforeCompile = sh => { sh.uniforms.tMap = { value: tex.map }; sh.uniforms.tBump = { value: tex.bump }; sh.uniforms.tScale = { value: scale }; sh.uniforms.tBumpK = { value: bumpK }; m.userData.sh = sh;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(transformed,1.0)).xyz; vWn=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform sampler2D tMap; uniform sampler2D tBump; uniform float tScale; uniform float tBumpK;\nvec4 triS(sampler2D s){vec3 b=pow(abs(vWn),vec3(6.0)); b/=(b.x+b.y+b.z); vec3 p=vWp*tScale; return texture2D(s,p.zy)*b.x+texture2D(s,p.xz)*b.y+texture2D(s,p.xy)*b.z;}')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=triS(tMap).rgb;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat tH=triS(tBump).r; roughnessFactor=clamp(roughnessFactor*(0.7+0.6*tH),0.04,1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 dH=vec2(dFdx(tH),dFdy(tH))*tBumpK; vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float fd=dot(sx,r1)*faceDirection; normal=normalize(abs(fd)*normal-sign(fd)*(dH.x*r1+dH.y*r2));}'); };
  m.customProgramCacheKey = () => 'tri_' + key; m.needsUpdate = true; return m; }
export function label(m) { m.map = TEX.atlas; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 lt=texture2D(map,vMapUv); diffuseColor.rgb=mix(diffuseColor.rgb,lt.rgb,lt.a);\n#endif'); }; m.customProgramCacheKey = () => 'label'; m.needsUpdate = true; }
export function dress(o, meta, opt) { // assign textures by material name
  const m = o.material, n = m.name || ''; m.side = THREE.DoubleSide; m.envMapIntensity = 0.5;
  if (o.name === 'FLOOR') { o.material = tri(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0, envMapIntensity: 0.7, side: THREE.DoubleSide }), opt.floor, 1 / meta.tile, 0.004, 'floor' + opt.floorKey); o.receiveShadow = true; return; }
  o.castShadow = true; o.receiveShadow = true;
  if (m.opacity < 0.99 || m.transparent) { m.transparent = true; m.depthWrite = false; m.opacity = 0.16; m.roughness = 0.04; m.envMapIntensity = 1.6; o.castShadow = false; return; }
  if (/wood|pallet/i.test(n)) { m.roughness = 0.62; tri(m, TEX.wood, 1.6, 0.004, 'wood'); m.userData.wood = m.color.clone(); }
  else if (/VC_card|carton/.test(n)) { m.roughness = 0.85; tri(m, TEX.card, 3.0, 0.003, 'card'); }
  else if (/VC_metal|shelf_grey|white_metal|stand_black|chrome|chiller|fridge/.test(n)) { m.roughness = 0.38; m.metalness = 0.35; m.envMapIntensity = 0.9; tri(m, TEX.metal, 4.0, 0.0008, 'metal'); }
  else if (/wall|^col_|ceiling/.test(n)) { m.roughness = 0.9; tri(m, TEX.plaster, 0.6, 0.003, 'plaster'); if (/ceiling|wall/.test(n)) o.castShadow = false; }
  else if (/crate_green/.test(n)) { m.roughness = 0.45; tri(m, TEX.ribs, 3.2, 0.008, 'ribs'); }
  else if (/mat_brown/.test(n)) { m.roughness = 1; tri(m, TEX.carpet, 9, 0.005, 'carpet'); }
  else if (/bread|produce_|tulip|leaf/.test(n)) { m.roughness = 0.6; tri(m, TEX.speck, 14, 0.003, 'speck'); }
  else if (n === 'VC') { m.roughness = 0.5; if (o.geometry.attributes.uv) label(m); }
  if (m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b) > 0) o.castShadow = false;
}
