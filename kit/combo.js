// Reads moves as sentences. A combo counts once, when it ends, not every time a piece of it appears: 1-2-3-2 is one combo,
// not a 1-2, a 1-2-3 and a 1-2-3-2.
//
//   const judge = combos([{ id: 'classic', seq: ['1', '2', '3'] }, ...], (combo) => { ... });
//   judge.add('1', { id: 7 });              a move just began; it may still be corrected
//   judge.settle(7, '1', { '1': .8, '5': .3 });   what it was, and how likely each other reading is
//   judge.step(dt);                          every frame
export function combos(list, won, { gap = 0.85, wait = 0.68, may = 0.27 } = {}) {
  const j = { t: 0, log: [] };
  let pending = null,
    mark = null,
    until = 0,
    last = -9;

  // the longest combo that ends the log. Where the camera doubted, one doubtful move may be read the other way
  const read = (log) => {
    let best = null;
    for (const c of list) {
      const n = c.seq.length;
      if (n > log.length) continue;
      let bent = 0,
        p = 1;
      for (let i = 0; i < n && bent < 2; i++) {
        const e = log[log.length - n + i];
        if (e.c === c.seq[i]) continue;
        const o = e.odds?.[c.seq[i]] || 0;
        if (o < may) bent = 9;
        else {
          bent++;
          p = o;
        }
      }
      const score = n * 10 - bent * 12 + p;
      if (bent < 2 && (!best || score > best.score)) best = { c, score };
    }
    return best?.c ?? null;
  };
  // could what came after the combo still make it a longer one?
  const grows = () => {
    const at = j.log.indexOf(mark);
    if (at < 0) return false;
    const l = [...pending.seq, ...j.log.slice(at + 1).map((e) => e.c)];
    return list.some((d) => d.seq.length >= l.length && d.seq.length > pending.seq.length && l.every((q, i) => d.seq[i] === q));
  };
  const award = () => {
    if (!pending) return;
    const c = pending;
    j.log = j.log.slice(j.log.indexOf(mark) + 1);
    pending = null;
    won(c);
  };
  const look = () => {
    const e = j.log[j.log.length - 1],
      c = e?.set ? read(j.log) : null;
    if (c) {
      pending = c;
      mark = e;
      until = j.t + wait;
      if (!grows()) award();
    }
  };
  j.add = (c, { id = null, odds } = {}) => {
    if (j.t - last > gap) {
      award();
      j.log = [];
    }
    last = j.t;
    j.log.push({ c, id, odds, set: id === null });
    if (j.log.length > 12) j.log.shift();
    if (pending) {
      if (grows()) until = j.t + wait;
      else if (id !== null) until = j.t + 0.14;
      else award();
    }
    if (id === null) look();
  };
  // sure: 0 to 1. A move that turns out to be hardly there is taken back
  j.settle = (id, c, odds, sure = 1) => {
    const e = j.log.find((q) => q.id === id);
    if (!e) return;
    if (sure < 0.23) {
      j.log.splice(j.log.indexOf(e), 1);
      return;
    }
    Object.assign(e, { c, odds, set: true });
    look();
    if (pending && mark !== j.log[j.log.length - 1]) {
      if (grows()) until = j.t + wait;
      else award();
    }
  };
  j.step = (dt) => {
    j.t += dt;
    if (pending && j.t > until) award();
  };
  j.clear = () => {
    j.log = [];
    pending = null;
  };
  return j;
}
