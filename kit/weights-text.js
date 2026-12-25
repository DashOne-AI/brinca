// The model as text modules. Use this where the host only serves scripts, pages and pictures (claude.ai artifacts, for one).
// The tracker wants its two weight files side by side in one container, so put them together here.
function bundle(files) {
  const te = new TextEncoder(),
    out = [],
    dir = [];
  let at = 0,
    dirSize = 0;
  const rec = (list) => {
    const v = new DataView(new ArrayBuffer(list.reduce((n, [k]) => n + k, 0)));
    let o = 0;
    for (const [k, x] of list) {
      k === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true);
      o += k;
    }
    return new Uint8Array(v.buffer);
  };
  for (const f of files) {
    const text = atob(f.data),
      d = new Uint8Array(text.length),
      n = te.encode(f.name);
    for (let i = 0; i < d.length; i++) d[i] = text.charCodeAt(i);
    const pad = (64 - ((at + 30 + n.length) % 64)) % 64,
      common = [
        [2, 10],
        [2, 0],
        [2, 0],
        [2, 0],
        [2, 33],
        [4, f.crc],
        [4, d.length],
        [4, d.length],
        [2, n.length],
      ];
    out.push(rec([[4, 0x04034b50], ...common, [2, pad]]), n, new Uint8Array(pad), d);
    dir.push(rec([[4, 0x02014b50], [2, 10], ...common, [2, 0], [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), n);
    dirSize += 46 + n.length;
    at += 30 + n.length + pad + d.length;
  }
  const all = [
      ...out,
      ...dir,
      rec([
        [4, 0x06054b50],
        [2, 0],
        [2, 0],
        [2, files.length],
        [2, files.length],
        [4, dirSize],
        [4, at],
        [2, 0],
      ]),
    ],
    r = new Uint8Array(at + dirSize + 22);
  let o = 0;
  for (const p of all) {
    r.set(p, o);
    o += p.length;
  }
  return r;
}
export const model = async () =>
  bundle(await Promise.all([import('../lib/pose_detector.js'), import('../lib/pose_landmarks.js')]));
