import * as THREE from "three";
import { LIGHT_DIR } from "./caterpillar.js";
/* Depth of field. The location is split into planes, so every plane behind the projects (and the grass right in front of the lens)
   is drawn into its own texture and blurred by its distance from the focus: the caterpillar and the project wall stay sharp.
   The blurred planes are put together at one pixel per CSS pixel, finer would not show. `quality` below 1 (weak graphics card) lowers the resolution of
   the scenery and the caterpillar only: the project cards are always drawn at the full resolution of the screen. */
export function makeLens(renderer, scene, camera, sun, shared, main, cards, planes, backdrop) {
  /* planes: [{ objects, blur (share of the screen height), scale (texture size), shadow (distance of the sun's focus, 0 = none), front }] back to front */
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), size = new THREE.Vector2();
  const mat = new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, uniforms: { map: { value: null }, rad: { value: new THREE.Vector2() } },
    vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D map; uniform vec2 rad; varying vec2 v;
      void main() {                                             // round aperture: 40 taps on a sunflower disc, brighter spots weigh more
        vec4 s = vec4(0.0); float w = 0.0;
        for (int i = 0; i < 40; i++) { float k = (float(i) + 0.5) / 40.0, a = float(i) * 2.39996; vec4 c = texture2D(map, v + vec2(cos(a), sin(a)) * sqrt(k) * rad); c.rgb = min(c.rgb / max(c.a, 1e-4), 1.0); c.rgb *= c.rgb;
          float q = 1.0 + 1.5 * dot(c.rgb, vec3(0.333)) * c.a; s += vec4(c.rgb * c.a, c.a) * q; w += q; }
        s /= w; gl_FragColor = vec4(sqrt(s.rgb / max(s.a, 1e-4)) * s.a, s.a); }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; quadScene.add(quad);
  const target = ms => { const rt = ms && renderer.capabilities.isWebGL2 ? new THREE.WebGLMultisampleRenderTarget(4, 4) : new THREE.WebGLRenderTarget(4, 4); rt.texture.encoding = THREE.sRGBEncoding; rt.texture.generateMipmaps = false; return rt; };
  const back = target(false), fore = target(false), near = target(true); let quality = 1; for (const p of planes) p.rt = target(true);
  const copy = new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, uniforms: { map: { value: null } }, vertexShader: mat.vertexShader, fragmentShader: "uniform sampler2D map; varying vec2 v; void main() { gl_FragColor = texture2D(map, v); }" });
  const hole = new THREE.ShaderMaterial({ vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "void main() { gl_FragColor = vec4(0.0); }" });      // stands in for a card: hides what is behind it and leaves the texture empty
  const show = (list, on) => { for (const o of list) o.visible = on; }, black = new THREE.Color(0x000000);
  const aim = (pan, r) => { sun.target.position.set(r * Math.sin(pan), 0, -r * Math.cos(pan)); sun.position.copy(sun.target.position).addScaledVector(LIGHT_DIR, 34); renderer.shadowMap.needsUpdate = true; };
  const link = () => { if (sun.shadow.map) { shared.sunMap.value = sun.shadow.map.texture; shared.sunMat.value = sun.shadow.matrix; } };
  renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
  return {
    resize(q = quality) {
      quality = q; renderer.getDrawingBufferSize(size); const css = Math.min(1 / renderer.getPixelRatio(), 1), fit = (rt, k) => rt.setSize(Math.max(Math.round(size.x * k), 2), Math.max(Math.round(size.y * k), 2));
      for (const p of planes) fit(p.rt, p.scale * q); fit(back, css * q); fit(fore, css * q * 0.6); if (q < 1) fit(near, q); else near.setSize(4, 4); shared.px.value = size.y * q / 2;
    },
    render(pan) {
      show([...main(), ...cards()], false); for (const p of planes) show(p.objects, false);
      renderer.setClearColor(black, 0);                             // the textures hold colour multiplied by alpha, so smoothed edges stay clean
      for (const p of planes) { show(p.objects, true); shared.sunOn.value = p.shadow && sun.shadow.map ? 1 : 0; if (p.shadow) aim(pan, p.shadow); renderer.setRenderTarget(p.rt); renderer.clear(); renderer.render(scene, camera); link(); show(p.objects, false); }
      const draw = p => { quad.material = mat; mat.uniforms.map.value = p.rt.texture; mat.uniforms.rad.value.set(p.blur / camera.aspect, p.blur); renderer.render(quadScene, quadCam); }, put = rt => { quad.material = copy; copy.uniforms.map.value = rt.texture; renderer.render(quadScene, quadCam); };
      for (const rt of [back, fore]) { renderer.setRenderTarget(rt); renderer.clear(); planes.filter(p => !p.front === (rt === back)).forEach(draw); }
      const wall = cards(), own = [...main(), ...wall]; show(own, true); aim(pan, 14); shared.sunOn.value = sun.shadow.map ? 1 : 0;
      if (quality < 1) {                                            // scenery and caterpillar with holes for the cards, laid over the cards afterwards
        const skins = wall.map(m => m.material); for (const m of wall) m.material = hole;
        renderer.setRenderTarget(near); renderer.clear(); renderer.render(scene, camera); link(); wall.forEach((m, i) => { m.material = skins[i]; }); show(main(), false);
      }
      renderer.setRenderTarget(null); renderer.setClearColor(black, 1); renderer.clear();
      quad.material = backdrop; backdrop.uniforms.view.value.set(pan * 0.8, Math.tan(camera.fov * Math.PI / 360) * camera.aspect, Math.tan(camera.fov * Math.PI / 360)); backdrop.uniforms.time.value = shared.time.value; renderer.render(quadScene, quadCam); put(back);
      renderer.render(scene, camera); link(); if (quality < 1) { put(near); show(own, true); }
      put(fore); for (const p of planes) show(p.objects, true);
    },
  };
}
