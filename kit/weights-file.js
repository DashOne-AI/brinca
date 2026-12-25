// The model as the file Google ships. A quarter smaller than text: use it on any ordinary web host.
export async function model() {
  const r = await fetch(new URL('../lib/pose_landmarker_lite.task', import.meta.url));
  if (!r.ok) throw Error('HTTP ' + r.status);
  return new Uint8Array(await r.arrayBuffer());
}
