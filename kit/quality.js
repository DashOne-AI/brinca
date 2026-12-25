// Keeps the picture smooth: if frames take too long it lowers the resolution a little, and takes that back if it did not help
// (some phones hold 30 frames a second to save battery, whatever is drawn).
export function quality(ratio, least, set) {
  let t = [],
    was = 0,
    prev = ratio,
    done = false;
  return (ms) => {
    if (done || ms > 250) return;
    t.push(ms);
    if (t.length < 70) return;
    const m = t.sort((a, b) => a - b)[35];
    t = [];
    if (was && m > was * 0.93) {
      ratio = prev;
      done = true;
      set(ratio);
      return;
    }
    if (m > 19.5 && ratio > least) {
      was = m;
      prev = ratio;
      ratio = Math.max(least, ratio * 0.85);
      set(ratio);
    } else was = 0;
  };
}
