import * as THREE from "three";
import { LIGHT_DIR } from "./caterpillar.js";
/* Depth of field. The location is split into planes, so every plane behind the projects (and the grass right in front of the lens)
   is drawn into its own texture and blurred by its distance from the focus: the caterpillar and the project wall stay sharp. */
export function makeLens(renderer, scene, camera, sun, shared, main, planes, backdrop) {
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
  for (const p of planes) { p.rt = renderer.capabilities.isWebGL2 ? new THREE.WebGLMultisampleRenderTarget(4, 4) : new THREE.WebGLRenderTarget(4, 4); p.rt.texture.encoding = THREE.sRGBEncoding; p.rt.texture.generateMipmaps = false; }
  const show = (list, on) => { for (const o of list) o.visible = on; }, black = new THREE.Color(0x000000);
  const aim = (pan, r) => { sun.target.position.set(r * Math.sin(pan), 0, -r * Math.cos(pan)); sun.position.copy(sun.target.position).addScaledVector(LIGHT_DIR, 34); renderer.shadowMap.needsUpdate = true; };
  const link = () => { if (sun.shadow.map) { shared.sunMap.value = sun.shadow.map.texture; shared.sunMat.value = sun.shadow.matrix; } };
  renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
  return {
    resize() { renderer.getDrawingBufferSize(size); for (const p of planes) p.rt.setSize(Math.max(Math.round(size.x * p.scale), 2), Math.max(Math.round(size.y * p.scale), 2)); shared.px.value = size.y / 2; },
    render(pan) {
      show(main(), false); for (const p of planes) show(p.objects, false);
      renderer.setClearColor(black, 0);                             // the textures hold colour multiplied by alpha, so smoothed edges stay clean
      for (const p of planes) { show(p.objects, true); shared.sunOn.value = p.shadow && sun.shadow.map ? 1 : 0; if (p.shadow) aim(pan, p.shadow); renderer.setRenderTarget(p.rt); renderer.clear(); renderer.render(scene, camera); link(); show(p.objects, false); }
      renderer.setRenderTarget(null); renderer.setClearColor(black, 1); renderer.clear();
      quad.material = backdrop; backdrop.uniforms.view.value.set(pan * 0.8, Math.tan(camera.fov * Math.PI / 360) * camera.aspect, Math.tan(camera.fov * Math.PI / 360)); backdrop.uniforms.time.value = shared.time.value; renderer.render(quadScene, quadCam); quad.material = mat;
      const draw = p => { mat.uniforms.map.value = p.rt.texture; mat.uniforms.rad.value.set(p.blur / camera.aspect, p.blur); renderer.render(quadScene, quadCam); };
      planes.filter(p => !p.front).forEach(draw);
      show(main(), true); aim(pan, 14); shared.sunOn.value = sun.shadow.map ? 1 : 0; renderer.render(scene, camera); link();
      planes.filter(p => p.front).forEach(draw); for (const p of planes) show(p.objects, true);
    },
  };
}
