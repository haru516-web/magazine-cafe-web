// 表紙を描く。3Dの棚とサイトの両方で使う。
import { TITLE } from './title.js';
import { MAGAZINE } from './config.js';
const T = Math.PI * 2;
// 100x100 の枠に描く挿絵。a=差し色 k=文字色 b=地の色
const ART = {
  10(g, a, k, b) { disc(g, 50, 50, 25, a); for (let i = 0; i < 9; i++) { const t = (i / 9) * T; disc(g, 50 + Math.cos(t) * 38, 50 + Math.sin(t) * 38, 7.5, i === 2 ? b : k); if (i === 2) ring(g, 50 + Math.cos(t) * 38, 50 + Math.sin(t) * 38, 6.8, 1.4, k); } },
  11(g, a, k, b) { disc(g, 50, 50, 42, k); for (let i = 0; i < 12; i++) { const t = (i / 12) * T; line(g, 50 + Math.cos(t) * 33, 50 + Math.sin(t) * 33, 50 + Math.cos(t) * 38, 50 + Math.sin(t) * 38, i % 3 ? 1.4 : 3.4, b); } line(g, 50, 50, 50, 20, 4.4, b); line(g, 50, 50, 40.5, 33.5, 6, b); disc(g, 50, 50, 6, a); },
  12(g, a, k, b) { rr(g, 6, 18, 88, 64, 9, k); rr(g, 11, 23, 48, 54, 5, a); disc(g, 35, 50, 9, b); rr(g, 63, 23, 26, 25, 4, b); rr(g, 63, 52, 26, 25, 4, b); for (let i = 0; i < 3; i++) disc(g, 69 + i * 7, 35.5, 4.6, a); for (let i = 0; i < 3; i++) line(g, 66, 58 + i * 6.5, 86, 58 + i * 6.5, 2.6, k); },
  13(g, a, k) { for (let i = 0; i < 13; i++) { const x = 6 + i * 8, y = ((i * 37) % 30) - 4; line(g, x, y, x - 5, y + 26 + ((i * 13) % 12), 1.8, i % 3 ? a : k); } for (let i = 1; i < 6; i++) { g.beginPath(); g.ellipse(50, 80, i * 9, i * 3.3, 0, 0, T); g.lineWidth = 1.8; g.strokeStyle = i % 2 ? k : a; g.stroke(); } },
  14(g, a, k, b) { g.fillStyle = k; loaf(g, 0); g.fillStyle = a; loaf(g, 5); for (let i = 0; i < 6; i++) line(g, 26, 47 + i * 6.5, i === 5 ? 48 : 74 - ((i * 7) % 11), 47 + i * 6.5, 2, i < 3 ? b : k); disc(g, 88, 90, 2.4, k); disc(g, 81, 94, 1.7, k); disc(g, 94, 95, 1.4, k); },
  15(g, a, k, b) { bub(g, 6, 10, 50, 36, k, 1); bub(g, 42, 32, 52, 34, a, -1); bub(g, 12, 60, 44, 28, k, 1); for (let i = 0; i < 3; i++) { disc(g, 20 + i * 11, 28, 3.4, b); disc(g, 57 + i * 11, 49, 3.4, b); disc(g, 24 + i * 10, 74, 3, b); } },
  16(g, a, k) { const c = (x, y) => { poly(g, a, x, y, x + 15, y - 8, x + 30, y, x + 15, y + 8); poly(g, '#d9cdf2', x, y, x + 15, y + 8, x + 15, y + 26, x, y + 18); poly(g, k, x + 30, y, x + 15, y + 8, x + 15, y + 26, x + 30, y + 18); }; c(20, 62); c(50, 62); c(35, 70); c(35, 40); },
  17(g, a, k, b) { disc(g, 50, 50, 43, k); disc(g, 50, 50, 17, a); for (let i = 0; i < 10; i++) { const t = (i / 12.5) * T - 1.1; disc(g, 50 + Math.cos(t) * 31, 50 + Math.sin(t) * 31, 6.2, i === 4 ? a : b); } line(g, 82, 78, 73, 70, 4, a); },
  18(g, a, k, b) { g.save(); g.beginPath(); g.rect(0, 0, 100, 62); g.clip(); disc(g, 50, 60, 34, a); g.restore(); for (let i = 0; i < 6; i++) line(g, 12 + i * 5, 66 + i * 5.4, 88 - i * 5, 66 + i * 5.4, 2.6, i % 2 ? a : k); poly(g, k, 6, 62, 6, 40, 16, 40, 16, 30, 26, 30, 26, 62); poly(g, k, 78, 62, 78, 36, 94, 36, 94, 62); for (let i = 0; i < 4; i++) rr(g, 82 + (i % 2) * 6, 42 + (i >> 1) * 8, 3, 4, 0, b); },
  19(g, a, k) { g.globalAlpha = 1; disc(g, 31, 50, 24, a); ring(g, 69, 50, 23, 2.4, k); for (let i = 0; i < 5; i++) disc(g, 58 + i * 0, 50, 0, k); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(31, 50, 30 + i * 5.5, -0.5, 0.5); g.lineWidth = 1.8; g.strokeStyle = k; g.stroke(); } },
  20(g, a, k, b) { disc(g, 50, 50, 42, a); disc(g, 64, 40, 36, b); for (const x of [36, 64]) { disc(g, x, 60, 12.5, k); disc(g, x, 60, 6.6, b); disc(g, x + 2, 57.6, 2, k); } poly(g, a, 46, 68, 54, 68, 50, 76); },
};
function disc(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, T); g.fill(); }
function ring(g, x, y, r, w, c) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, T); g.stroke(); }
function line(g, x, y, X, Y, w, c) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); }
function rr(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function poly(g, c, ...p) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); }
function loaf(g, d) { g.beginPath(); g.moveTo(16 + d, 88 - d); g.lineTo(16 + d, 44); g.bezierCurveTo(-2 + d * 1.4, 38, 2 + d, 8 + d, 30, 9 + d); g.bezierCurveTo(44, 6 + d, 56, 6 + d, 70, 9 + d); g.bezierCurveTo(98 - d, 8 + d, 102 - d * 1.4, 38, 84 - d, 44); g.lineTo(84 - d, 88 - d); g.closePath(); g.fill(); }
function bub(g, x, y, w, h, c, s) { rr(g, x, y, w, h, h * 0.42, c); const X = s > 0 ? x + w * 0.24 : x + w * 0.76; poly(g, c, X - 6, y + h - 5, X + 6, y + h - 5, X - s * 8, y + h + 9); }

export function drawArt(g, h, [b, k, a]) { (ART[h] || ART[13])(g, a, k, b); }

// it: {h, topic, c}, opt: {name, no, date}
export function drawCover(g, w, h, it, opt = {}) {
  const [b, k, a] = it.c, u = w / 100, H = (h / w) * 100;
  g.save(); g.scale(u, u);
  g.fillStyle = b; g.fillRect(0, 0, 100, H);
  g.fillStyle = k; g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.font = '400 39px "Dela Gothic One", "Hiragino Kaku Gothic StdN", sans-serif';
  const fit = Math.min(1, 62 / g.measureText(it.h).width), nw = g.measureText(it.h).width * fit;
  g.save(); g.translate(4.5, 36.5); g.scale(fit, 1); g.fillText(it.h, 0, 0); g.restore();
  g.font = '400 13px "Dela Gothic One", "Hiragino Kaku Gothic StdN", sans-serif';
  g.fillText('時号', 6.5 + nw, 36.5);
  g.font = '700 4px "Zen Kaku Gothic New", "Hiragino Sans", sans-serif';
  g.textAlign = 'right';
  if (opt.date) g.fillText(opt.date, 94.5, opt.name ? 16.5 : 10);
  if (opt.name) { g.font = `800 6.4px ${TITLE}`; g.fillText(opt.name, 94.8, 10.6); }
  g.save(); g.translate(16, 42); g.scale(0.68, 0.68); drawArt(g, it.h, it.c); g.restore();
  g.fillStyle = k; g.textAlign = 'left';
  g.font = '800 9.6px "Shippori Mincho B1", "Hiragino Mincho ProN", serif';
  it.topic.forEach((t, i) => g.fillText(t, 5.5, H - 18.5 + i * 12, 89));
  g.restore();
}
export const fontsReady = () => Promise.race([
  Promise.all([document.fonts.load('400 40px "Dela Gothic One"', '0123456789時号'), document.fonts.load('800 20px "Shippori Mincho B1"', '会議雨の音'), document.fonts.load('700 10px "Zen Kaku Gothic New"', '月日'), document.fonts.load('800 80px "Kaisei Tokumin"', MAGAZINE.name)]),
  new Promise((r) => setTimeout(r, 3000)),
]);
