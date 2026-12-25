// Reads people's bodies from the camera. The picture stays in this page: it is never saved or sent.
import { tracker } from './track.js';
let lm,
  loading,
  stream,
  video = document.createElement('video'),
  last = -1,
  at = 0;
video.playsInline = true;
video.muted = true;
export const cam = { t: 0, raw: [], video, people: [], live: false, progress: 0, lens: '', lenses: [], n: 0 };

// The tracker works on a thread of its own so the game never waits for it. Where that fails it runs here, as before.
let worker,
  ready_ = false,
  busy = false,
  sent = 0,
  cost = 30,
  fresh = null;
const alone = async () => {
  worker?.terminate();
  worker = null;
  busy = false;
  const n = most;
  lm = await (
    await import('./pose-engine.js')
  ).create((p) => {
    cam.progress = p;
  }, n);
  if (most !== n) await lm.setOptions({ numPoses: most });
};
// how many bodies to look for
let most = 1;
const follow = tracker(() => most);
export function expect(n) {
  if (n === most) return;
  most = n;
  if (worker) {
    if (ready_) worker.postMessage({ many: n });
  } else lm?.setOptions({ numPoses: n }).catch(() => {});
}
const threaded = () =>
  new Promise((yes, no) => {
    if (!window.Worker || !window.createImageBitmap || !window.OffscreenCanvas) return no(Error('no thread'));
    const w = (worker = new Worker(new URL('./pose-worker.js', import.meta.url))),
      late = setTimeout(() => no(Error('no answer')), 6000);
    let ready = false;
    w.onerror = (e) => {
      e.preventDefault?.();
      clearTimeout(late);
      if (!ready) no(Error(e.message || 'thread'));
    };
    w.onmessage = ({ data: d }) => {
      if (d.hello) clearTimeout(late);
      else if (d.progress) cam.progress = d.progress;
      else if (d.ready) {
        ready = true;
        ready_ = true;
        if (most !== w.asked) w.postMessage({ many: most });
        yes();
      } else if (d.failed) {
        const e = Error(d.failed);
        e.part = d.part;
        no(e);
      } else if (d.broken) {
        console.warn(d.broken);
        if (worker === w) {
          loading = alone();
          loading.catch(() => {});
        }
      } else {
        busy = false;
        cost += (performance.now() - sent - cost) * 0.2;
        fresh = d;
      }
    };
    const asked = most;
    w.postMessage({ load: asked });
    w.asked = asked;
  });
export function load() {
  return (loading ||= threaded()
    .catch((e) => {
      console.warn('tracking in the page:', e.message);
      return alone();
    })
    .catch((e) => {
      loading = null;
      throw e;
    }));
}
// Phones have several lenses. Always take the widest view: the ultra wide lens where there is one, the full sensor, and the smallest zoom.
const FRONT = /front|frontal|user|facetime|selfie|delanter/i,
  BACK = /back|rear|trasera|posterior|environment/i,
  ULTRA = /ultra|0[.,]5|wide|angular/i;
function sort(devices) {
  const v = devices.filter((d) => d.kind === 'videoinput' && d.label),
    ultra = (l) => l.find((d) => /ultra/i.test(d.label)) || l.find((d) => ULTRA.test(d.label)) || l[0];
  const back = v.filter((d) => BACK.test(d.label)),
    front = v.filter((d) => !BACK.test(d.label) && FRONT.test(d.label)),
    rest = v.filter((d) => !back.includes(d) && !front.includes(d)),
    out = [];
  if (front.length) out.push({ key: 'front', id: ultra(front).deviceId });
  if (back.length) out.push({ key: 'wide', id: ultra(back).deviceId });
  if (rest.length)
    rest.forEach((d) => out.push({ key: d.deviceId, id: d.deviceId, label: d.label.replace(/\s*\(.*/, '').slice(0, 24) }));
  return out;
}
let big = false;
export const sharp = () => {
  big = true;
}; // only photos need a large picture
const now_ = () => stream?.getVideoTracks()[0];
async function take(which) {
  stop();
  stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: big ? 1280 : 640 }, height: { ideal: big ? 960 : 480 }, frameRate: { ideal: 30 }, ...which },
    audio: false,
  });
}
export async function open(want = 'front') {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('no camera', 'NotFoundError');
  const facing = { facingMode: want === 'wide' ? 'environment' : 'user' },
    known = cam.lenses.find((l) => l.key === want);
  cam.live = false;
  cam.people = [];
  try {
    await take(known ? { deviceId: { exact: known.id } } : facing);
  } catch (e) {
    if (!known) throw e;
    await take(facing);
  }
  try {
    // names of the lenses are only told once the camera is allowed
    cam.lenses = sort(await navigator.mediaDevices.enumerateDevices());
    const best = cam.lenses.find((l) => l.key === want),
      have = now_().getSettings().deviceId;
    if (best && have && best.id !== have)
      try {
        await take({ deviceId: { exact: best.id } });
      } catch {
        await take(facing);
      }
  } catch (e) {
    if (!now_()) throw e;
  }
  const t = now_(),
    id = t.getSettings?.().deviceId;
  cam.lens = cam.lenses.find((l) => l.id === id)?.key || want;
  try {
    const z = t.getCapabilities?.().zoom;
    if (z && z.min < (t.getSettings().zoom ?? 1)) await t.applyConstraints({ advanced: [{ zoom: z.min }] });
  } catch {
    /* keeps its own zoom */
  }
  video.srcObject = stream;
  await video.play();
  last = -1;
  cam.live = true;
  t.onended = close;
}
function stop() {
  stream?.getTracks().forEach((t) => {
    t.onended = null;
    t.stop();
  });
  stream = null;
}
export function close() {
  stop();
  video.srcObject = null;
  cam.live = false;
  cam.people = [];
}

const unpack = (a) =>
  Array.from({ length: a.length / 4 }, (_, i) => ({ x: a[i * 4], y: a[i * 4 + 1], visibility: a[i * 4 + 2], z: a[i * 4 + 3] }));
export function read(now) {
  // true when there is something new
  if (!cam.live || video.readyState < 2) {
    fresh = null;
    return false;
  }
  const asp = video.videoWidth / video.videoHeight;
  if (worker) {
    if (busy && now - sent > 8000) {
      loading = alone();
      loading.catch(() => {});
      return false;
    } // the thread went silent
    let news = false;
    if (fresh) {
      cam.raw = fresh.points.map(unpack);
      cam.people = follow(cam.raw, asp, fresh.t);
      cam.t = fresh.t;
      fresh = null;
      news = true;
      cam.n++;
    }
    if (!busy && now - at >= Math.max(30, cost * 1.15) && video.currentTime !== last && ready_) {
      busy = true;
      at = sent = now;
      last = video.currentTime;
      const k = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight)),
        o = {
          resizeWidth: Math.round(video.videoWidth * k),
          resizeHeight: Math.round(video.videoHeight * k),
          resizeQuality: 'low',
        };
      (k < 1 ? createImageBitmap(video, o) : createImageBitmap(video))
        .then((bmp) => (worker ? worker.postMessage({ bmp, t: now }, [bmp]) : bmp.close()))
        .catch(() => {
          busy = false;
        });
    }
    return news;
  }
  if (!lm || now - at < 45 || video.currentTime === last) return false;
  at = now;
  last = video.currentTime;
  cam.raw = lm.detectForVideo(video, now).landmarks;
  cam.people = follow(cam.raw, asp, now);
  cam.t = now;
  cam.n++;
  return true;
}
