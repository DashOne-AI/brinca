// The last touch on the picture: a soft glow around bright things, gentle colour, and slightly darker corners. One small extra pass.
import * as T from '../lib/three.module.min.js';
// glow: 0 to 1. warm: tint of the lights. deep: how much richer the colours. corner: how dark the corners
export function finish(st, { glow = 0.5, warm = '#fffaf2', cool = '#eef2ff', deep = 1.08, corner = 0.22 } = {}) {
  const { R, S, eye } = st,
    size = new T.Vector2(),
    opts = { type: T.HalfFloatType, colorSpace: T.NoColorSpace },
    full = new T.WebGLRenderTarget(4, 4, { ...opts, samples: 4 }),
    small = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { ...opts, depthBuffer: false })),
    cam = new T.Camera(),
    tri = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
    pass = (uniforms, body) =>
      new T.Mesh(
        tri,
        new T.ShaderMaterial({
          uniforms,
          depthTest: false,
          depthWrite: false,
          vertexShader: 'varying vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
          fragmentShader: `varying vec2 u; uniform sampler2D a, b; uniform vec2 d; uniform float g, deep, corner; uniform vec3 warm, cool; ${body}`,
        }),
      ),
    val = (value) => ({ value }),
    bright = pass(
      { a: val(full.texture), d: val(new T.Vector2()) },
      'vec3 q(vec2 o){ vec3 c = min(texture2D(a, u + o * d).rgb, vec3(6.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(.85, 1.6, l); } void main(){ gl_FragColor = vec4((q(vec2(-1., -1.)) + q(vec2(1., -1.)) + q(vec2(-1., 1.)) + q(vec2(1., 1.))) * .25, 1.); }',
    ),
    blur = pass(
      { a: val(null), d: val(new T.Vector2()) },
      'void main(){ vec3 c = texture2D(a, u).rgb * .227; c += (texture2D(a, u + d * 1.385).rgb + texture2D(a, u - d * 1.385).rgb) * .316; c += (texture2D(a, u + d * 3.23).rgb + texture2D(a, u - d * 3.23).rgb) * .07; gl_FragColor = vec4(c, 1.); }',
    ),
    last = pass(
      {
        a: val(full.texture),
        b: val(small[0].texture),
        g: val(glow),
        deep: val(deep),
        corner: val(corner),
        warm: val(new T.Color(warm)),
        cool: val(new T.Color(cool)),
      },
      `void main(){ vec3 c = texture2D(a, u).rgb + texture2D(b, u).rgb * g; vec2 e = u - .5; c *= 1. - corner * smoothstep(.18, .62, dot(e, e) * 1.6);
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      float l = dot(gl_FragColor.rgb, vec3(.3, .59, .11)); gl_FragColor.rgb = mix(vec3(l), gl_FragColor.rgb, deep) * mix(cool, warm, smoothstep(0., .7, l));
      #include <colorspace_fragment>
      }`,
    ),
    plain = st.render;
  let on = true;
  const draw = (m, to) => {
    R.setRenderTarget(to);
    R.render(m, cam);
  };
  st.render = () => {
    if (!on) return plain();
    R.getDrawingBufferSize(size);
    if (full.width !== size.x || full.height !== size.y) {
      full.setSize(size.x, size.y);
      for (const s of small) s.setSize(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2));
      bright.material.uniforms.d.value.set(1 / size.x, 1 / size.y);
    }
    R.setRenderTarget(full);
    R.render(S, eye);
    const shadows = R.shadowMap.needsUpdate;
    draw(bright, small[0]);
    for (const [from, to, x, y] of [
      [0, 1, 4 / size.x, 0],
      [1, 0, 0, 4 / size.y],
      [0, 1, 9 / size.x, 0],
      [1, 0, 0, 9 / size.y],
    ]) {
      blur.material.uniforms.a.value = small[from].texture;
      blur.material.uniforms.d.value.set(x, y);
      draw(blur, small[to]);
    }
    draw(last, null);
    R.shadowMap.needsUpdate = shadows;
  };
  // the first thing to go when the computer cannot keep up
  const less = st.less;
  st.less = () => {
    if (on) {
      on = false;
      full.dispose();
      small.forEach((s) => s.dispose());
      return true;
    }
    return less?.() ?? false;
  };
  return { uniforms: last.material.uniforms };
}
