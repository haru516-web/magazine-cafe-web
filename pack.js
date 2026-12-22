// 机の上の置き場所をさがす。物の底の形どうしが重ならず、机からはみ出さない所を、置きたい所に近い順に試す。
const GAP = 0.003;
const box = (x, z, r, [cx, cz, hx, hz]) => { const c = Math.cos(r), s = Math.sin(r); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = cx + a * (hx + GAP), v = cz + b * (hz + GAP); return [x + u * c + v * s, z - u * s + v * c]; }); };
const ring = (x, z, r) => Array.from({ length: 14 }, (_, i) => [x + Math.cos((i / 14) * 6.2832) * (r + GAP), z + Math.sin((i / 14) * 6.2832) * (r + GAP)]);
export function hits(a, b) { // どちらかの辺で分けられれば、重なっていない
  for (const p of [a, b]) for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length], nx = z1 - z0, nz = x0 - x1; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of a) { const d = x * nx + z * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const [x, z] of b) { const d = x * nx + z * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 <= b0 || b1 <= a0) return false; } return true;
}
const STEPS = []; for (let x = -38; x <= 38; x++) for (let z = -30; z <= 26; z++) STEPS.push([x * 0.0125, z * 0.0125]);

export function packDesk({ cord, seat, place, open, laptop, food, sweet, goods, others }) {
  const spots = {}, over = [], used = [], big = seat.top === 0, a = seat.face + Math.PI, c = Math.cos(a), s = Math.sin(a), T = seat.table;
  const world = ([x, z]) => [T[0] + x * c + z * s, T[2] - x * s + z * c], bx = Math.sign(T[0]) * 2.55;
  // 大テーブルは広く使える。ほかは写真で机ごと向きを変えるので、丸い範囲におさめる
  const on = (poly, spare) => poly.every((q) => { if (!big) return Math.hypot(...q) < 0.303 + spare; const [x, z] = world(q); return Math.abs(q[0]) < 0.4 && q[1] > -0.34 && ((x - bx) / (1.235 + spare)) ** 2 + ((z + 0.45) / (0.825 + spare)) ** 2 < 1; });
  if (big) for (const g of others) { const dx = g[0] - T[0], dz = g[2] - T[2]; if (Math.hypot(dx, dz) < 1.2) used.push(ring(dx * c - dz * s, dx * s + dz * c, 0.19)); }
  const fix = (name, poly) => { spots[name] = place[name]; used.push(poly); };
  if (laptop) fix('laptop', box(...place.laptop, [0, -0.03, 0.147, 0.133]));
  if (cord) used.push(box(-0.198, -0.177, 0, [0, 0, 0.051, 0.056]));
  if (open) fix('spread', box(...place.spread, [0, 0, 0.18, 0.128])); else used.push(box(...place.mags, 0.07, [0, 0, 0.112, 0.156]));
  fix('drink', ring(...place.drink.slice(0, 2), 0.077)); if (food) fix('food', ring(...place.food.slice(0, 2), 0.091));
  const find = (at, rots, make, spare, loose) => {
    if (loose && !used.some((u) => hits(make(at[0], at[1], at[2] ?? rots[0]), u))) return [at[0], at[1], at[2] ?? rots[0]]; // いつもの所
    const list = STEPS.map(([x, z]) => [x, z, Math.hypot(x - at[0], z - at[1])]).sort((p, q) => p[2] - q[2]);
    for (const [x, z] of list) for (const r of rots) { const p = make(x, z, r); if (on(p, spare) && !used.some((u) => hits(p, u))) return [x, z, r]; } return null;
  };
  if (sweet) { const q = find(food ? (laptop ? [0.17, 0.2] : [-0.17, -0.14]) : place.food, [0], (x, z) => ring(x, z, 0.091), 0.05, !food) ?? find([0, 0], [0], (x, z) => ring(x, z, 0.0865), 0.09); spots.sweet = q ?? place.food; used.push(ring(spots.sweet[0], spots.sweet[1], 0.088)); }
  for (const g of goods) {
    const make = g.round ? (x, z) => ring(x, z, Math.max(g.foot[2] + Math.abs(g.foot[0]), g.foot[3] + Math.abs(g.foot[1]))) : (x, z, r) => box(x, z, r, g.foot), q = find(place[g.id] ?? g.at, g.r, make, 0.01, !!place[g.id]);
    if (!q) { over.push(g.id); continue; } spots[g.id] = q; used.push(make(...q));
  }
  return { spots, over, used };
}
