// Two or more players in one picture: who is who. Everyone has a seat, a spot from left to right. A player keeps the seat nearest to
// where they started, and the left to right order never changes, so nobody takes over somebody else's character.
export const spot = (i, count) =>
  count === 1 ? 0.5 : count === 2 ? [0.26, 0.74][i] : count === 3 ? [0.19, 0.5, 0.81][i] : (i + 0.5) / count;
export const reach = (count) => (count === 1 ? 0.42 : count === 2 ? 0.24 : 0.45 / count); // how far from the spot is all the way

// seats: [{ home: x or null, who: id or null, lost: seconds since last seen }]. Gives back one body, or null, per seat.
export function assign(people, seats) {
  const n = seats.length,
    found = people.slice(0, n).sort((a, b) => a.x - b.x);
  let best = null,
    low = Infinity;
  const place = (i, from, cost, taken) => {
    if (cost >= low) return;
    if (i === found.length) {
      low = cost;
      best = taken;
      return;
    }
    for (let k = from; k <= n - (found.length - i); k++) {
      const s = seats[k],
        same = s.who === found[i].id && (s.lost ?? 0) < 1;
      place(i + 1, k + 1, cost + Math.abs(found[i].x - (s.home ?? spot(k, n))) - (same ? 0.2 : 0) + 1, [...taken, k]);
    }
  };
  place(0, 0, 0, []);
  const out = seats.map(() => null);
  best?.forEach((k, i) => {
    out[k] = found[i];
    seats[k].who = found[i].id;
  });
  return out;
}
