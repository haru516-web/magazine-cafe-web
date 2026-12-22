// 机の上の置き場所をさがす。物の底の形どうしが重ならず、机からはみ出さない所を、置きたい所に近い順に試す。
const GAP = 0.003;
const box = (x, z, r, [cx, cz, hx, hz]) => { const c = Math.cos(r), s = Math.sin(r); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = cx + a * (hx + GAP), v = cz + b * (hz + GAP); return [x + u * c + v * s, z - u * s + v * c]; }); };
const ring = (x, z, r) => Array.from({ length: 14 }, (_, i) => [x + Math.cos((i / 14) * 6.2832) * (r + GAP), z + Math.sin((i / 14) * 6.2832) * (r + GAP)]);
export function hits(a, b) { // どちらかの辺で分けられれば、重なっていない
  for (const p of [a, b]) for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length], nx = z1 - z0, nz = x0 - x1; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of a) { const d = x * nx + z * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const [x, z] of b) { const d = x * nx + z * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 <= b0 || b1 <= a0) return false; } return true;
}
const STEPS = []; for (let x = -38; x <= 38; x++) for (let z = -30; z <= 26; z++) STEPS.push([x * 0.0125, z * 0.0125]);

// 置きたい所。パソコンやひらいた雑誌があれば、そのまわりに。なければ、まん中から外へ向かって並べる
function wishes({ laptop, open, mags, food, page, goods }) {
  const note = goods.some((g) => g.id === 'note');
  if (laptop) return { laptop: [0, -0.07, 0], drink: [0.25, 0.04, 0], food: [-0.02, 0.205, 0], sweet: food ? [0.17, 0.2, 0] : [-0.02, 0.205, 0], mags: [-0.272, 0.05, 0], note: page ? [0, 0.13, 0] : [0.185, 0.225, -0.12], smoke: [0.215, -0.13, 0.15], mobby: [-0.24, -0.21, 0.25] };
  if (mags && open) return { drink: [0.25, -0.04, 0], food: [0.03, -0.2, 0], sweet: food ? [-0.17, -0.14, 0] : [0.03, -0.2, 0], mags: [-0.05, 0.09, 0.05], note: [0.237, 0.155, -0.12], smoke: [0.2, -0.2, 0.15], mobby: [-0.17, -0.2, 0.25] };
  if (mags) return { drink: [0.2, page && note ? -0.1 : -0.04, 0], food: [0.03, -0.16, 0], sweet: food ? [-0.16, -0.14, 0] : [0.03, -0.16, 0], mags: note ? [page ? -0.16 : -0.11, 0.08, 0] : [-0.04, 0.11, 0], note: [page ? 0.105 : 0.1, 0.1, -0.05], smoke: [0.17, -0.18, 0.15], mobby: [-0.17, -0.18, 0.25] };
  const mid = food ? 'food' : note ? 'note' : 'sweet', w = { drink: page && note ? [0.16, -0.11, 0] : [0.17, -0.06, 0], food: [-0.02, 0.07, 0], sweet: food ? [-0.14, -0.1, 0] : note ? [-0.02, -0.12, 0] : [-0.02, 0.06, 0], note: food ? [0.14, 0.12, -0.05] : [-0.02, 0.08, -0.05], smoke: [0.15, -0.16, 0.15], mobby: [-0.13, -0.12, 0.25] };
  if (mid === 'sweet' && goods[0]) w[goods[0].id] = [0, 0.05, goods[0].r[0]]; return w; // 荷物だけなら、最初に出した物をまん中に
}

/* at=自分で動かした物の場所（動かした順）、moved=いま動かした物、mags=机に雑誌があるか、page=ノートをひらくか、lid=パソコンを閉じるか */
export function packDesk({ cord, seat, open, laptop, lid, food, sweet, mags = true, page, goods, others, at = {}, moved }) {
  const spots = {}, over = [], used = [], big = seat.top === 0, a = seat.face + Math.PI, c = Math.cos(a), s = Math.sin(a), T = seat.table;
  const world = ([x, z]) => [T[0] + x * c + z * s, T[2] - x * s + z * c], bx = Math.sign(T[0]) * 2.55;
  // 大テーブルは広く使える。ほかは写真で机ごと向きを変えるので、丸い範囲におさめる
  const on = (poly, spare) => poly.every((q) => { if (!big) return Math.hypot(...q) < 0.303 + spare; const [x, z] = world(q); return Math.abs(q[0]) < 0.4 + spare && q[1] > -0.34 && ((x - bx) / (1.235 + spare)) ** 2 + ((z + 0.45) / (0.825 + spare)) ** 2 < 1; });
  if (big) for (const g of others) { const dx = g[0] - T[0], dz = g[2] - T[2]; if (Math.hypot(dx, dz) < 1.2) used.push(ring(dx * c - dz * s, dx * s + dz * c, 0.19)); }
  // ひらいたパソコンの画面で、座った目から見えなくなる範囲。ここには何も置かない
  const eye = Math.min(0.6, Math.hypot(seat.eye[0] - T[0], seat.eye[2] - T[2])), behind = ([x, z]) => { const b = z - 0.163, k = (h) => (eye - h) / (eye - z + 0.098), side = (s, h) => [(x + s * 0.15) * k(h), h]; return [side(-1, b - 0.001), side(1, b - 0.001), side(1, b - 0.6), side(-1, b - 0.6)]; };
  const free = (p, e, q) => !used.some((u) => hits(p, u)) && (e?.name !== 'laptop' || lid || !used.some((u) => hits(behind(q), u))), wish = wishes({ laptop, open, mags, food, page, goods }), list = [];
  const round = (r) => (x, z) => ring(x, z, r), flat = (foot) => (x, z, r) => box(x, z, r, foot), add = (name, make, rots, spare) => list.push({ name, make, rots, spare });
  if (cord && laptop) used.push(box(-0.198, -0.177, 0, [0, 0, 0.051, 0.056]));
  if (laptop) add('laptop', flat(lid ? [0, -0.001, 0.147, 0.104] : [0, -0.03, 0.147, 0.133]), [0], 0.02);
  if (mags) add('mags', open ? flat([0, 0, 0.18, 0.128]) : (x, z, r) => box(x, z, r + 0.07, [0, 0, 0.112, 0.156]), open ? [0.05, 0, 1.52] : [0, 1.5], 0.07);
  add('drink', round(0.077), [0], 0.05); if (food) add('food', round(0.091), [0], 0.05); if (sweet) add('sweet', round(0.088), [0], 0.06);
  for (const g of goods) add(g.id, g.round ? round(Math.max(g.foot[2] + Math.abs(g.foot[0]), g.foot[3] + Math.abs(g.foot[1]))) : flat(g.foot), g.id === 'note' && page ? [-0.05, 0, 0.12, -0.2] : g.r, 0.01);
  const near = (e, [x0, z0], rots, spare) => { const l = STEPS.map(([x, z]) => [x, z, Math.hypot(x - x0, z - z0)]).sort((p, q) => p[2] - q[2]); for (const [x, z] of l) for (const r of rots) { const p = e.make(x, z, r); if (on(p, spare) && free(p, e, [x, z])) return [x, z, r]; } return null; };
  const turn = (e, q) => { const a = near(e, q, [q[2]], e.spare); if (a && Math.hypot(a[0] - q[0], a[1] - q[1]) < 0.1) return a; return near(e, q, [q[2], ...e.rots], e.spare); }; // なるべく向きは変えない
  const keep = (e, q) => { if (!q) return over.push(e.name); spots[e.name] = q; used.push(e.make(...q)); if (e.name === 'laptop' && !lid) used.push(behind(q)); };
  // コードでつながっているパソコンは動かない。次に自分で置いた物、残りは空いている所へ
  const own = Object.keys(at).map((n) => list.find((e) => e.name === n)).filter((e) => e && !(cord && e.name === 'laptop')), rest = list.filter((e) => !own.includes(e)); own.sort((a, b) => (b.name === 'laptop') - (a.name === 'laptop')); // パソコンが先。ほかの物は、画面の後ろをさける
  if (cord && laptop) keep(rest.shift(), wish.laptop);
  for (const e of own) { const q = at[e.name], p = e.make(...q); keep(e, on(p, e.name === moved ? e.spare : 0.13) && free(p, e, q) ? q : turn(e, q)); }
  for (const e of rest) {
    const g = goods.find((x) => x.id === e.name), pull = laptop || (mags && open) ? 1 : 0.6, w = wish[e.name] ?? [g.at[0] * pull, g.at[1] * pull, g.r[0]];
    keep(e, wish[e.name] && free(e.make(...w), e, w) ? w : near(e, w, e.rots, e.spare) ?? (g ? null : near(e, [0, 0], e.rots, 0.09)));
  }
  return { spots, over, used };
}
