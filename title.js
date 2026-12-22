// 店名の題字。昔の雑誌の描き文字のように、「の」を小さく組み、版のずれと、かすれたインクで刷る。
export const TITLE = '"Kaisei Tokumin", "Shippori Mincho B1", "Hiragino Mincho ProN", serif';

// 決まった並びの乱数。何度描いても、同じかすれになる
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const inks = new Map();
function ink(name, size, step, color, worn) {
  const key = [name, Math.round(size), Math.round(step), color, worn].join(); if (inks.has(key)) return inks.get(key); if (inks.size > 10) inks.clear();
  const L = [...name], pad = size * 0.3, c = document.createElement('canvas'), g = c.getContext('2d'), R = seeded(77); c.width = Math.ceil(step * (L.length - 1) + size + pad * 2); c.height = Math.ceil(size * 1.5);
  g.fillStyle = g.strokeStyle = color; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = size * 0.022;
  L.forEach((q, i) => { const kana = /[ぁ-んァ-ヶ]/.test(q), k = kana ? 0.8 : 1.06; g.font = `800 ${size * k}px ${TITLE}`; const x = pad + size / 2 + i * step, y = size * (kana ? 1.06 : 1.13); g.strokeText(q, x, y); g.fillText(q, x, y); });
  if (worn) { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { const r = size * (0.0015 + R() ** 7 * 0.011); g.globalAlpha = 0.35 + R() * 0.6; g.beginPath(); g.arc(R() * c.width, R() * c.height, r, 0, 7); g.fill(); } } // 紙の目に、インクがのらなかった所
  inks.set(key, c); return c;
}
// (x, y)=題字のまん中の下の線。u=いまの1の長さが何ピクセルか。under=下に刷る色（なければ一色刷り）
export function drawTitle(g, name, x, y, size, step, { color, under, u = 1 }) {
  const s = size * u, put = (col, dx, dy, worn) => { const c = ink(name, s, step * u, col, worn && s > 60), w = c.width / u, h = c.height / u; g.drawImage(c, x - w / 2 + dx, y - size * 1.13 + dy, w, h); };
  if (under) put(under, size * 0.045, size * 0.04, false); put(color, 0, 0, true);
}
