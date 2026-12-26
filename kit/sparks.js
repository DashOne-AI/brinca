// One pool of sparks for everything that breaks, shines or flies. soft: dust, snow and smoke instead of light.
import * as T from '../lib/three.module.min.js';
import { glowMap } from './shapes.js';
export default (S, { soft = false } = {}) => {
  const sparks = (() => {
    const n = 1400,
      p = new Float32Array(n * 3),
      c = new Float32Array(n * 3),
      z = new Float32Array(n),
      v = new Float32Array(n * 3),
      life = new Float32Array(n),
      dur = new Float32Array(n),
      size = new Float32Array(n),
      base = new Float32Array(n * 3),
      grav = new Float32Array(n);
    let k = 0,
      live = 0;
    const g = new T.BufferGeometry(),
      q = new T.Color();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    g.setAttribute('size', new T.BufferAttribute(z, 1));
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: soft ? T.NormalBlending : T.AdditiveBlending,
      uniforms: { map: { value: glowMap }, h: { value: 1 } },
      vertexShader:
        'attribute float size; attribute vec3 color; varying vec3 k; uniform float h; void main(){ k = color; vec4 v = viewMatrix*vec4(position,1.); gl_Position = projectionMatrix*v; gl_PointSize = size*h/max(1.,-v.z); }',
      fragmentShader: `uniform sampler2D map; varying vec3 k; void main(){ float a = texture2D(map,gl_PointCoord).a; gl_FragColor = ${soft ? 'vec4(k, a * .5)' : 'vec4(k,1.)*a'};
        #include <colorspace_fragment>
      }`,
    });
    const o = new T.Points(g, m);
    o.frustumCulled = false;
    S.add(o);
    return {
      m,
      add(x, y, zz, vx, vy, vz, color, s, d, gr = 0) {
        const i = k;
        k = (k + 1) % n;
        p.set([x, y, zz], i * 3);
        v.set([vx, vy, vz], i * 3);
        q.set(color);
        base.set([q.r, q.g, q.b], i * 3);
        size[i] = s;
        life[i] = dur[i] = d;
        grav[i] = gr;
        live++;
      },
      step(dt, dz) {
        if (!live) return;
        live = 0;
        for (let i = 0; i < n; i++) {
          if (life[i] <= 0) {
            z[i] = 0;
            continue;
          }
          live++;
          life[i] -= dt;
          const f = Math.max(0, life[i] / dur[i]),
            j = i * 3;
          v[j + 1] -= grav[i] * dt;
          p[j] += v[j] * dt;
          p[j + 1] += v[j + 1] * dt;
          p[j + 2] += v[j + 2] * dt + dz;
          z[i] = size[i] * (0.35 + 0.65 * f);
          for (let e = 0; e < 3; e++) c[j + e] = base[j + e] * (soft ? 1 : Math.min(1, f * 1.8));
        }
        for (const a of Object.values(g.attributes)) a.needsUpdate = true;
      },
    };
  })();
  return sparks;
};
