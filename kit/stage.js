// The 3D stage: renderer, eye, lights, and a loop that keeps itself smooth on slow phones.
import * as T from '../lib/three.module.min.js';
import { quality } from './quality.js';
export { T };
export function stage(canvas, { fov = 42, sky = '#1b2559', fog = 0, ground = '#3a4a7a', far = 200 } = {}) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const S = new T.Scene(),
    eye = new T.PerspectiveCamera(fov, 1, 0.1, far);
  let ratio = Math.min(devicePixelRatio || 1, 2);
  S.background = new T.Color(sky);
  if (fog) S.fog = new T.Fog(sky, fog * 0.3, fog);
  S.add(new T.HemisphereLight('#ffffff', ground, 1.7));
  const key = new T.DirectionalLight('#fff1d6', 2.4),
    rim = new T.DirectionalLight('#8fb4ff', 1.4);
  key.position.set(3, 7, 6);
  rim.position.set(-5, 4, -6);
  S.add(key, rim);
  const s = {
    R,
    S,
    eye,
    lights: S.children.slice(),
    most(k) {
      ratio = Math.min(devicePixelRatio || 1, k);
      fit();
    },
    frames: 0,
    // shows the same width on tall and wide screens: `width` metres at `dist` metres from the eye
    frame(width, dist, least = 34, most = 82) {
      eye.fov = Math.min(most, Math.max(least, Math.atan(width / 2 / dist / eye.aspect) * 114.6));
      eye.updateProjectionMatrix();
    },
    pixels: () => R.domElement.height / (2 * Math.tan((eye.fov * Math.PI) / 360)), // for the size of sparks and snow
    render: () => R.render(S, eye),
    // step(dt) every frame. On your own computer, ?still in the address stops the clock so tests can move it by hand
    run(step, test = {}) {
      const tune = quality(
        ratio,
        1,
        (v) => {
          ratio = v;
          fit();
        },
        () => s.less?.() ?? false,
      );
      let before = performance.now();
      const tick = (now) => {
        requestAnimationFrame(tick);
        const ms = now - before;
        before = now;
        if (document.hidden) return;
        s.frames++;
        tune(ms);
        step(Math.min(ms / 1000, 0.05));
        s.render();
      };
      const local = /^(localhost|127\.)/.test(location.hostname);
      if (local) globalThis.test = { step, render: s.render, stage: s, ...test };
      if (!local || !location.search.includes('still')) requestAnimationFrame(tick);
    },
  };
  const fit = () => {
    R.setPixelRatio(ratio);
    R.setSize(innerWidth, innerHeight, false);
    eye.aspect = innerWidth / innerHeight;
    eye.updateProjectionMatrix();
    s.resized?.();
  };
  addEventListener('resize', fit);
  fit();
  return s;
}
