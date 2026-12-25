// The body tracker's own thread: takes small pictures, gives back points. Nothing is kept.
let lm;
self.onmessage = async ({ data }) => {
  if (data.many) {
    try {
      await lm?.setOptions({ numPoses: data.many });
    } catch (e) {
      self.postMessage({ broken: String(e?.message || e) });
    }
    return;
  }
  if (data.load) {
    self.postMessage({ hello: 1 });
    try {
      const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
      if (!gl) throw Error('no graphics on this thread');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      const { create } = await import('./pose-engine.js');
      lm = await create((p) => self.postMessage({ progress: p }), data.load);
      self.postMessage({ ready: 1 });
    } catch (e) {
      self.postMessage({ failed: String(e?.message || e), part: e?.part });
    }
    return;
  }
  const { bmp, t } = data;
  let out = [];
  try {
    out = lm.detectForVideo(bmp, t).landmarks.map((p) => {
      const a = new Float32Array(p.length * 4);
      p.forEach((q, i) => {
        a[i * 4] = q.x;
        a[i * 4 + 1] = q.y;
        a[i * 4 + 2] = q.visibility ?? 1;
        a[i * 4 + 3] = q.z || 0;
      });
      return a;
    });
  } catch (e) {
    bmp.close();
    self.postMessage({ broken: String(e?.message || e) });
    return;
  }
  bmp.close();
  self.postMessage(
    { points: out, t },
    out.map((a) => a.buffer),
  );
};
