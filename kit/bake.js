// Shadows that are worked out once, when the game opens, and painted into the shapes: corners and places where things meet get darker, and
// the sun leaves its shade. They cost nothing while playing. For whatever never moves: bake([geometry, ...]) after placing everything.
import * as T from '../lib/three.module.min.js';
// around: how far to look for things that take light away, in metres. sun: direction to the sun, or nothing for only the corners
export function bake(list, { around = 1.6, dark = 0.75, sun, shade = 0.55, cells = 72 } = {}) {
  const box = new T.Box3(),
    v = new T.Vector3(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (const g of list) {
    g.computeBoundingBox();
    box.union(g.boundingBox);
  }
  const size = box.getSize(new T.Vector3()),
    u = Math.max(size.x, size.y, size.z) / cells,
    n = [size.x, size.y, size.z].map((s) => Math.ceil(s / u) + 2),
    full = new Uint8Array(n[0] * n[1] * n[2]),
    cell = (p) => {
      const x = ((p.x - box.min.x) / u + 1) | 0,
        y = ((p.y - box.min.y) / u + 1) | 0,
        z = ((p.z - box.min.z) / u + 1) | 0;
      return x < 0 || y < 0 || z < 0 || x >= n[0] || y >= n[1] || z >= n[2] ? -1 : x + n[0] * (y + n[1] * z);
    };
  // every surface is filled into a coarse grid of little cubes
  for (const g of list) {
    const p = g.attributes.position,
      ix = g.index,
      m = ix ? ix.count : p.count;
    for (let i = 0; i < m; i += 3) {
      const [A, B, C] = [a, b, c].map((q, k) => q.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k)),
        s = Math.min(160, Math.max(1, Math.ceil(Math.max(A.distanceTo(B), A.distanceTo(C), B.distanceTo(C)) / u / 0.8)));
      for (let e = 0; e <= s; e++)
        for (let f = 0; f <= s - e; f++) {
          const k = cell(
            v
              .copy(A)
              .multiplyScalar(1 - (e + f) / s)
              .addScaledVector(B, e / s)
              .addScaledVector(C, f / s),
          );
          if (k >= 0) full[k] = 1;
        }
    }
  }
  // then every corner looks around in 26 directions, and toward the sun
  const rays = Array.from({ length: 26 }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / 26,
        r = Math.sqrt(1 - y * y);
      return new T.Vector3(Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r);
    }),
    nor = new T.Vector3(),
    at = new T.Vector3(),
    free = (dir, far) => {
      for (let d = u * 0.9; d < far; d += u * 0.85) {
        const k = cell(v.copy(at).addScaledVector(dir, d));
        if (k >= 0 && full[k]) return d / far;
      }
      return 1;
    },
    light = sun && (sun.isVector3 ? sun.clone() : new T.Vector3(...sun)).normalize(),
    reach = size.length();
  for (const g of list) {
    const p = g.attributes.position,
      q = g.attributes.normal,
      k = g.attributes.color;
    if (!k) continue;
    for (let i = 0; i < p.count; i++) {
      nor.fromBufferAttribute(q, i);
      at.fromBufferAttribute(p, i).addScaledVector(nor, u * 1.3);
      let open = 0,
        all = 0;
      for (const r of rays) {
        const w = r.dot(nor);
        if (w < 0.1) continue;
        all += w;
        open += w * free(r, around);
      }
      let f = 1 - dark * (1 - open / all) ** 1.1;
      if (light && nor.dot(light) > 0.05 && free(light, reach) < 1) f *= shade;
      k.setXYZ(i, k.getX(i) * f, k.getY(i) * f, k.getZ(i) * Math.min(1, f * 1.04 + 0.02));
    }
    k.needsUpdate = true;
  }
  return list;
}
