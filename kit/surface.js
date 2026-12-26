// What things are made of: snow, cloth, knit, wood, rock, needles, leather, grass, ice. The textures are worked out once when the
// game opens, in about a tenth of a second, so there are no pictures to download. They share one texture (2.6 MB of graphics memory) and one
// material, so a whole scene is a handful of draw calls. Say what a shape is made of in merge(): '#8a5a2e wood'.
import * as T from '../lib/three.module.min.js';
import { MADE, rng } from './shapes.js';

const N = 256;
// smooth noise that repeats without a seam: `cells` across the tile
function noise(seed) {
  const r = rng(seed),
    v = Float32Array.from({ length: 4096 }, r);
  return (x, y, cx, cy = cx) => {
    x *= cx;
    y *= cy;
    const i = Math.floor(x),
      j = Math.floor(y),
      f = x - i,
      g = y - j,
      u = f * f * (3 - 2 * f),
      w = g * g * (3 - 2 * g),
      A = (a, b) => v[((((a % cx) + cx) % cx) * 57 + (((b % cy) + cy) % cy) * 131 + cx * 17) & 4095];
    return (A(i, j) * (1 - u) + A(i + 1, j) * u) * (1 - w) + (A(i, j + 1) * (1 - u) + A(i + 1, j + 1) * u) * w;
  };
}
const TAU = Math.PI * 2,
  n = noise(5),
  many = (x, y, c, o) => {
    let s = 0,
      a = 0.5;
    for (let i = 0; i < o; i++, c *= 2, a *= 0.5) s += a * n(x, y, c);
    return s;
  },
  ridge = (x, y, c, o) => {
    let s = 0,
      a = 0.55;
    for (let i = 0; i < o; i++, c *= 2, a *= 0.5) s += a * (1 - Math.abs(2 * n(x, y, c) - 1));
    return s;
  };
// each answers [height, how light, how rough], around 0.5
const HOW = {
  plain: () => [0.5, 0.5, 0.5],
  snow: (x, y) => {
    const a = many(x, y, 6, 3),
      b = n(x, y, 96);
    return [a * 0.7 + b * 0.16, 0.42 + a * 0.16, 0.4 + b * 0.25];
  },
  cloth: (x, y) => {
    const w = Math.sin(x * TAU * 48) * Math.sin(y * TAU * 48),
      f = many(x, y, 3, 3);
    return [f * 1.1 + w * 0.05, 0.36 + f * 0.26 + w * 0.05, 0.5 + w * 0.1];
  },
  knit: (x, y) => {
    const c = x * 20,
      u = (c - Math.floor(c)) * 2 - 1,
      v = y * 24 + Math.abs(u) * 0.8,
      w = v - Math.floor(v),
      h = Math.sqrt(Math.max(0, 1 - u * u)) * (0.6 + 0.4 * Math.sin(w * Math.PI));
    return [h * 0.6, 0.3 + h * 0.28, 0.6];
  },
  wood: (x, y) => {
    const g = n(x, y, 28, 2) * 0.6 + n(x, y, 90, 3) * 0.4,
      r = Math.sin((x * 5 + n(x, y, 4, 2) * 1.6) * TAU) * 0.5 + 0.5;
    return [g * 0.45 + r * 0.12, 0.3 + g * 0.24 + r * 0.16, 0.5 - g * 0.2];
  },
  rock: (x, y) => {
    const a = ridge(x, y, 4, 4),
      b = many(x, y, 24, 2);
    return [a * 1.5 + b * 0.3, 0.16 + a * 0.32 + b * 0.18, 0.55];
  },
  needles: (x, y) => {
    const a = n(x, y, 60, 9),
      b = n(x, y, 24, 5);
    return [a * 0.9 + b * 0.5, 0.14 + a * 0.42 + b * 0.24, 0.6];
  },
  leather: (x, y) => {
    const a = ridge(x, y, 22, 2),
      b = many(x, y, 4, 2);
    return [0.4 - a * 0.42, 0.62 - a * 0.16 + (b - 0.4) * 0.2, 0.3 + a * 0.3];
  },
  grass: (x, y) => {
    const a = n(x, y, 100, 34),
      b = n(x, y, 40, 90),
      c = many(x, y, 5, 2);
    return [a * 0.5 + b * 0.5, 0.16 + a * 0.24 + b * 0.24 + (c - 0.4) * 0.4, 0.6];
  },
  ice: (x, y) => {
    const a = ridge(x, y, 5, 3),
      c = Math.max(0, a - 0.84) * 5;
    return [a * 0.25 + c * 0.3, 0.44 + c * 0.3, 0.3 + c * 0.6];
  },
};
//            tiles per metre, how deep, roughness, light on the rim
const TUNE = {
  plain: [1, 0, 0.6, 0.1],
  snow: [0.5, 0.75, 0.86, 0.22],
  cloth: [2.4, 0.9, 0.82, 0.24],
  knit: [5, 1.1, 0.95, 0.3],
  wood: [1.6, 0.6, 0.58, 0.06],
  rock: [0.4, 1.3, 0.9, 0.05],
  needles: [1.1, 1.3, 0.9, 0.18],
  leather: [3.5, 0.55, 0.48, 0.12],
  grass: [0.75, 0.9, 0.95, 0.16],
  ice: [0.35, 0.5, 0.14, 0.4],
};
let sheet;
export function textures() {
  if (sheet) return sheet;
  const d = new Uint8Array(N * N * 4 * MADE.length),
    h = new Float32Array(N * N);
  MADE.forEach((m, l) => {
    const o = l * N * N * 4,
      b = (v) => Math.max(0, Math.min(255, v * 255));
    for (let y = 0, i = 0; y < N; y++)
      for (let x = 0; x < N; x++, i++) {
        const [a, light, rough] = HOW[m](x / N, y / N);
        h[i] = a;
        d[o + i * 4 + 2] = b(light);
        d[o + i * 4 + 3] = b(rough);
      }
    for (let y = 0, i = 0; y < N; y++)
      for (let x = 0; x < N; x++, i++) {
        const w = N - 1,
          dx = h[y * N + ((x + 1) & w)] - h[y * N + ((x - 1) & w)],
          dy = h[((y + 1) & w) * N + x] - h[((y - 1) & w) * N + x];
        d[o + i * 4] = b(0.5 - dx * 2);
        d[o + i * 4 + 1] = b(0.5 - dy * 2);
      }
  });
  sheet = new T.DataArrayTexture(d, N, N, MADE.length);
  sheet.wrapS = sheet.wrapT = T.RepeatWrapping;
  sheet.minFilter = T.LinearMipmapLinearFilter;
  sheet.magFilter = T.LinearFilter;
  sheet.generateMipmaps = true;
  sheet.anisotropy = 4;
  sheet.needsUpdate = true;
  return sheet;
}
// where the sun is and how it colours the haze, shared by everything; look.js keeps it up to date
export const air = {
  sun: { value: new T.Vector3(0, 1, 0) },
  up: { value: new T.Vector3(0, 1, 0) },
  glow: { value: new T.Color('#ffdfb0') },
  detail: { value: 1 },
};
// made: when the whole mesh is one thing. cap: how much snow lies on whatever faces up, 0 to 1. shift: moves the pattern (for ground that scrolls)
export function surface({ made, cap = 0, colors = true, ...rest } = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: colors, roughness: 1, metalness: 0, ...rest }),
    k = (i) => MADE.map((q) => TUNE[q][i].toFixed(3)).join(', '),
    L = MADE.length;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      sheet: { value: textures() },
      uSun: air.sun,
      uUp: air.up,
      uGlow: air.glow,
      uDetail: air.detail,
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      ${made ? '' : 'attribute float made;'} flat varying float vMade; varying vec3 vO, vN, vX, vY;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vMade = ${made ? MADE.indexOf(made).toFixed(1) : 'made'}; vO = position; vN = normal;
      { mat3 q = mat3(1.);
        #ifdef USE_SKINNING
        q = mat3(bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix);
        #endif
        #ifdef USE_INSTANCING
        q = mat3(instanceMatrix) * q; vO += instanceMatrix[3].xyz * .37;
        #endif
        vX = normalMatrix * q[0]; vY = normalMatrix * q[1]; }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      flat varying float vMade; varying vec3 vO, vN, vX, vY;
      uniform highp sampler2DArray sheet; uniform vec3 uSun, uUp, uGlow; uniform float uDetail;
      const float SIZE[${L}] = float[](${k(0)}); const float DEEP[${L}] = float[](${k(1)}); const float ROUGH[${L}] = float[](${k(2)}); const float RIM[${L}] = float[](${k(3)});
      vec3 bumpO; float roughO, snowO = 0.; int is;
      float spark(vec3 p) { p = floor(p); return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      is = int(vMade + .5); bumpO = vec3(0.); roughO = ROUGH[is];
      if (is > 0 && uDetail > 0.) {
        // the pattern is laid on from three sides; a side that hardly shows is skipped
        vec3 p = vO * SIZE[is], dx = dFdx(p), dy = dFdy(p), w = pow(abs(normalize(vN)), vec3(5.)); w /= w.x + w.y + w.z;
        vec4 t = vec4(0.); float l = float(is);
        if (w.y > .06) { vec4 a = textureGrad(sheet, vec3(p.xz, l), dx.xz, dy.xz); t += a * w.y; bumpO.xz += (a.xy - .5) * w.y; }
        if (w.x > .06) { vec4 a = textureGrad(sheet, vec3(p.zy, l), dx.zy, dy.zy); t += a * w.x; bumpO.zy += (a.xy - .5) * w.x; }
        if (w.z > .06) { vec4 a = textureGrad(sheet, vec3(p.xy, l), dx.xy, dy.xy); t += a * w.z; bumpO.xy += (a.xy - .5) * w.z; }
        bumpO *= DEEP[is] * 2.;
        diffuseColor.rgb *= .45 + 1.1 * t.z; roughO += (t.w - .5) * .5;
      }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughO, .06, 1.);')
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 ax = normalize(vX), ay = normalize(vY), az = cross(ax, ay);
      ${cap ? `{ float u = dot(normal, uUp) + bumpO.x * .5 + bumpO.z * .5; snowO = smoothstep(${(0.62 - cap * 0.5).toFixed(2)}, ${(0.8 - cap * 0.5).toFixed(2)}, u); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .91, 1.), snowO); roughO = mix(roughO, .85, snowO); bumpO *= 1. - .7 * snowO; }` : ''}
      normal = normalize(normal + ax * bumpO.x + ay * bumpO.y + az * bumpO.z);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `{ vec3 v = normalize(vViewPosition); float rim = pow(1. - max(0., dot(normal, v)), 3.); float r = max(RIM[is], snowO * .2);
        // light that comes through from behind makes snow, cloth and needles look soft instead of like plastic
        totalEmissiveRadiance += diffuseColor.rgb * r * rim * (.5 * uGlow + .5 * uGlow * max(0., dot(-v, uSun)) * 3.);
        if (is == 1 && uDetail > .5) { float d = vViewPosition.z; float g = step(.9965, spark(vO * 34. + floor(v * 9.))); totalEmissiveRadiance += g * uGlow * .9 * smoothstep(16., 3., d); } }`,
      )
      .replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
        float fogFactor = smoothstep(fogNear, fogFar, vFogDepth); vec3 toSun = normalize(-vViewPosition);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uGlow, .55 * pow(max(0., dot(toSun, uSun)), 6.)), fogFactor);
      #endif`,
      );
  };
  m.customProgramCacheKey = () => `surface ${made} ${cap}`;
  return m;
}
