// Small helpers: join simple shapes into one mesh, soft glow, two-bone limbs.
import * as T from '../lib/three.module.min.js';
const C = (h) => new T.Color(h);
export const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// Join coloured shapes into one. Each part: [geometry, colour, position, rotation, scale]. A colour can also say what the thing
// is made of, for surface.js: '#8a5a2e wood'
export const MADE = ['plain', 'snow', 'cloth', 'knit', 'wood', 'rock', 'needles', 'leather', 'grass', 'ice'];
const tmp = new T.Object3D();
function merge(parts) {
  // points shared by neighbouring triangles stay shared, so the graphics chip does each one once
  const pos = [],
    nor = [],
    col = [],
    idx = [],
    mat = [],
    k = new T.Color();
  for (const [g0, color, p = [0, 0, 0], r = [0, 0, 0], s = 1] of parts) {
    const g = g0.clone(),
      at = pos.length / 3;
    tmp.position.set(...p);
    tmp.rotation.set(...r);
    Array.isArray(s) ? tmp.scale.set(...s) : tmp.scale.setScalar(s);
    tmp.updateMatrix();
    g.applyMatrix4(tmp.matrix);
    const [hue, stuff] = typeof color === 'string' ? color.split(' ') : [color],
      c = typeof hue === 'function' ? null : C(hue),
      a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const q = c || k.set(hue(a.getX(i), a.getY(i), a.getZ(i)));
      col.push(q.r, q.g, q.b);
      mat.push(Math.max(0, MADE.indexOf(stuff)));
    }
    for (const v of a.array) pos.push(v);
    for (const v of g.attributes.normal.array) nor.push(v);
    if (g.index) for (const v of g.index.array) idx.push(v + at);
    else for (let i = 0; i < a.count; i++) idx.push(at + i);
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  if (mat.some((m) => m)) out.setAttribute('made', new T.Float32BufferAttribute(mat, 1));
  out.setIndex(idx);
  return out;
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const ball = (r, n = 16) => new T.SphereGeometry(r, n, Math.ceil(n * 0.7));
const cyl = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n);
const cap = (r, l) => new T.CapsuleGeometry(r, l, 5, 12);
const tube = (pts, r, n = 24) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n, r, 7);
const ex = (shape, depth, b = 0.08) => {
  const g = new T.ExtrudeGeometry(shape, { depth, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  return g;
};

// ---- soft round glow
export const glowMap = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.25, '#fff9');
  g.addColorStop(0.6, '#fff2');
  g.addColorStop(1, '#fff0');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
})();
export { merge, box, ball, cyl, cap, tube, ex };
