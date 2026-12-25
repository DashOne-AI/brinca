// Falling snow around the camera. Moving forward: add the distance travelled to `s`.
import * as T from '../lib/three.module.min.js';
import { rng } from './shapes.js';
export default (S) => {
  const flakes = (() => {
    const n = 700,
      p = new Float32Array(n * 3),
      r = rng(9);
    for (let i = 0; i < n * 3; i++) p[i] = r();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: 0 }, s: { value: 0 }, h: { value: 1 } },
      vertexShader:
        'uniform float t,s,h; varying float a; void main(){ vec3 p = position; p.y = fract(p.y - t*.045*(1.+position.x)); p.z = fract(p.z + s/70.); p.x = fract(p.x + sin(t*.4+position.z*20.)*.012); vec4 v = viewMatrix * vec4(p.x*70.-35., p.y*36., p.z*70.-52., 1.); gl_Position = projectionMatrix*v; gl_PointSize = h*(.10+.14*position.y)/max(1.,-v.z); a = smoothstep(2.,8.,-v.z); }',
      fragmentShader:
        'varying float a; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(1.,1.,1.,a*.85*smoothstep(.5,.2,d)); }',
    });
    const o = new T.Points(g, m);
    o.frustumCulled = false;
    S.add(o);
    return m;
  })();
  return flakes;
};
