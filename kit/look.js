// Light that makes simple shapes look real: a sky with a sun and drifting clouds, one shadow map that follows the player, haze that
// takes the colour of the sun, and film-like contrast. On slow computers it lets go of things one at a time, the dearest first.
import * as T from '../lib/three.module.min.js';
import { textures, air } from './surface.js';
export const TIMES = {
  //        high in the sky, near the horizon, sun, how strong, light from the ground, where the sun is
  morning: {
    top: '#3f86d8',
    low: '#cfe3f5',
    sun: '#fff0d8',
    strong: 3.1,
    ground: '#8fa6cc',
    at: [-0.55, 0.5, -0.45],
    fill: 1.25,
  },
  gold: { top: '#4a6fb5', low: '#ffcf9e', sun: '#ffc98a', strong: 3.4, ground: '#7f86b8', at: [-0.62, 0.3, -0.6], fill: 1.15 },
  dusk: { top: '#1f2a5c', low: '#f2917a', sun: '#ff9f78', strong: 2.2, ground: '#5a5f9e', at: [0.5, 0.17, -0.8], fill: 1.1 },
  night: { top: '#070d26', low: '#2b3b73', sun: '#a9c3ff', strong: 1.2, ground: '#2c3768', at: [0.4, 0.6, -0.4], fill: 0.9 },
  hall: { top: '#1a1210', low: '#33211a', sun: '#ffe2bd', strong: 3.2, ground: '#4a2f26', at: [0.35, 0.8, 0.5], fill: 0.9 },
};
// time: one of TIMES or your own. reach: metres around the player that get real shadows. haze: metres until everything is mist
export function look(st, { time = 'morning', reach = 16, haze = 160, sky = true, shadows = 1024 } = {}) {
  const { R, S, eye } = st,
    q = typeof time === 'string' ? TIMES[time] : time,
    from = new T.Vector3(...q.at).normalize();
  for (const l of st.lights) S.remove(l);
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.02;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFShadowMap;
  S.background = new T.Color(q.low);
  S.fog = new T.Fog(q.low, haze * 0.12, haze);
  air.glow.value.set(q.sun);
  const fill = new T.HemisphereLight(q.top, q.ground, q.fill * 1.9),
    sun = new T.DirectionalLight(q.sun, q.strong),
    cam = sun.shadow.camera;
  fill.color.lerp(new T.Color('#ffffff'), 0.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadows, shadows);
  Object.assign(cam, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 5 });
  cam.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  // a faint light from behind the camera, so the side people look at is never black
  const front = new T.DirectionalLight('#ffffff', q.strong * 0.2);
  S.add(fill, sun, sun.target, front, front.target);
  const dome = new T.Mesh(
    new T.SphereGeometry(1, 24, 14),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        top: { value: new T.Color(q.top) },
        low: { value: new T.Color(q.low) },
        glow: { value: new T.Color(q.sun) },
        at: { value: from },
        t: { value: 0 },
        sheet: { value: textures() },
      },
      vertexShader:
        'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low, glow, at; uniform float t; uniform highp sampler2DArray sheet;
      void main(){ vec3 n = normalize(d); float h = max(0., n.y), s = max(0., dot(n, at));
        vec3 c = mix(low, top, pow(smoothstep(0., .75, h), .6)); c += glow * (.32 * pow(s, 9.) + .5 * pow(s, 160.)); c = mix(c, glow * 5., smoothstep(.9988, .9994, s));
        vec2 p = n.xz / (h + .22) * .11; float a = texture(sheet, vec3(p + t * .002, 1.)).z * .6 + texture(sheet, vec3(p * 2.7 - t * .003, 1.)).z * .4;
        float k = smoothstep(.5, .57, a) * smoothstep(.02, .22, h); c = mix(c, mix(low, vec3(1.), .55) + glow * .25 * pow(s, 4.), k * .62);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  if (sky) S.add(dome);
  // what to give up, in order. Each one is a step the eye hardly notices while moving
  const down = [
    ...(shadows > 512 ? [() => size(512)] : []),
    () => (every = 2),
    () => (air.detail.value = 0.4),
    () => {
      sun.castShadow = false;
      blobs.material.uniforms.k.value = 0.42;
    },
    () => (air.detail.value = 0),
  ];
  let every = 1,
    tick = 0;
  const size = (n) => {
    sun.shadow.mapSize.set(n, n);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  };
  // contact shadows: a soft dark spot where something touches the ground. Slow computers have only these
  const blobs = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { k: { value: 0.3 } },
      polygonOffset: true,
      polygonOffsetFactor: -4,
      vertexShader:
        'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader:
        'varying vec2 u; uniform float k; void main(){ gl_FragColor = vec4(.05, .07, .2, k * pow(smoothstep(.5, .0, length(u - .5)), 1.5)); }',
    }),
    8,
  );
  blobs.count = 0;
  blobs.frustumCulled = false;
  S.add(blobs);
  const me = {
    sun,
    fill,
    dome,
    level: 0,
    // where things touch the ground: call it every frame with [x, y of the ground, z, width]
    under(list) {
      list.forEach(([x, y, z, w], i) => blobs.setMatrixAt(i, m4.makeScale(w, 1, w).setPosition(x, y + 0.03, z)));
      blobs.count = list.length;
      blobs.instanceMatrix.needsUpdate = true;
    },
    less() {
      if (!down.length) return false;
      down.shift()();
      me.level++;
      return true;
    },
    // every frame, with the place that matters
    step(dt, x = 0, y = 0, z = 0) {
      dome.material.uniforms.t.value += dt;
      // the shadow map moves in whole dots, or the edges of shadows would crawl
      const u = (reach * 2) / sun.shadow.mapSize.x,
        r = (v) => Math.round(v / u) * u;
      sun.target.position.set(r(x), r(y), r(z));
      sun.position.copy(sun.target.position).addScaledVector(from, reach * 2.5);
      R.shadowMap.autoUpdate = false;
      if (tick++ % every === 0) R.shadowMap.needsUpdate = true;
      eye.updateMatrixWorld();
      front.position.setFromMatrixPosition(eye.matrixWorld);
      front.target.position.set(x, y, z);
      air.sun.value.copy(from).transformDirection(eye.matrixWorldInverse);
      air.up.value.set(0, 1, 0).transformDirection(eye.matrixWorldInverse);
    },
  };
  const m4 = new T.Matrix4();
  st.less = me.less;
  return me;
}
