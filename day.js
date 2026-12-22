// トップの「一日」。スクロールすると店の時計がすすみ、正時ごとに一冊ずつ机に積まれていく。
import { type, play, calm, finish } from './type.js';
const $ = (s) => document.querySelector(s), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
// 時間ごとに机へ置かれる物。[絵, 大きさ（m）, 向き]
const THINGS = [['coffee', 0.114, 8], ['watch', 0.093, -24], ['omurice', 0.132, 12], ['hankie', 0.079, -9], ['pencase', 0.106, 32], ['latte', 0.114, -14], ['pudding', 0.125, 0], ['keitai', 0.095, 14], ['glasscase', 0.108, -12], ['ticket', 0.06, 7], ['candy', 0.071, -20]];
function wood(c) { // 机の木目
  const w = (c.width = 1400), h = (c.height = 900), g = c.getContext('2d'); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#7d4526'; g.fillRect(0, 0, w, h);
  for (let y = 0, n = 0; y < h; n++) { const b = 150 + R() * 70, k = R(); g.save(); g.beginPath(); g.rect(0, y, w, b); g.clip(); g.fillStyle = `rgba(${k > 0.5 ? '255,190,120' : '40,12,4'},${0.05 + R() * 0.09})`; g.fillRect(0, y, w, b); const cx = R() * w, cy = y + b * (0.2 + R() * 0.6); for (let i = 0; i < 90; i++) { const o = (i - 45) * (b / 70), a = 14 * R(); g.strokeStyle = `rgba(${R() > 0.3 ? '48,18,6' : '214,140,84'},${0.05 + R() * 0.16})`; g.lineWidth = 0.6 + R() * 2.2; g.beginPath(); for (let x = -20; x <= w + 20; x += 35) { const d = Math.exp(-(((x - cx) / 210) ** 2)), yy = cy + o + Math.sin(x * 0.004 + n * 2) * 9 + Math.sign(o || 1) * d * (26 - Math.abs(o) * 0.35) + Math.sin(x * 0.021 + i) * 0.9 + a * 0.1; x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(36,12,4,${R() * 0.28})`; g.fillRect(R() * w, y + R() * b, 8 + R() * 34, 0.8); } g.restore(); g.fillStyle = '#2a1006aa'; g.fillRect(0, y - 1, w, 2); g.fillStyle = '#ffd7a022'; g.fillRect(0, y + 1, w, 1); y += b; }
}
export function createDay({ issues, cover, setIssue, home, read }) {
  const day = $('#day'), view = $('#dayView'), pile = $('#pile'), things = $('#things'), hours = $('#rack'), clock = $('#dayClock'), mood = $('#dayMood'), N = issues.length; wood($('#wood')); let at = -1, seen = false, last = '', raf = 0;
  const books = issues.map((it, i) => { const c = el('canvas', { width: 480, height: 680, className: 'bk' }); c.setAttribute('role', 'img'); c.style.setProperty('--r', `${Math.sin(i * 2.7) * 7}deg`); c.style.setProperty('--x', `${Math.sin(i * 4.1) * 5}%`); c.style.setProperty('--y', `${Math.cos(i * 3.3) * 3.5}%`); c.style.setProperty('--f', `${Math.sin(i * 5.3) * 40}deg`); pile.append(c); return c; });
  const objs = THINGS.map(([n, r, a], i) => { const m = el('img', { src: `assets/top/${n}.webp`, alt: '', className: `th s${i % 3}`, width: 520, height: 520 }); m.style.setProperty('--w', (r * 1.93).toFixed(3)); m.style.setProperty('--a', a + 'deg'); things.append(m); return m; });
  const btns = issues.map((it, i) => { const b = el('button', { type: 'button', textContent: it.h, onclick: () => scrollTo({ top: top() + ((i + 0.12) / N) * len(), behavior: calm ? 'auto' : 'smooth' }) }); b.setAttribute('aria-label', `${it.h}時まで進める`); b.style.setProperty('--c', it.c[0]); hours.append(b); return b; });
  const top = () => day.offsetTop, len = () => day.offsetHeight - innerHeight;
  $('#dayRead').onclick = () => read(at);
  function go(i, quiet) {
    const was = at; at = i; books.forEach((b, k) => { b.classList.toggle('in', k <= i); b.classList.toggle('top', k === i); b.setAttribute('aria-hidden', k !== i); }); objs.forEach((m, k) => { m.classList.toggle('in', k <= i && k > i - 3); m.classList.toggle('gone', k <= i - 3); }); btns.forEach((b, k) => { b.setAttribute('aria-pressed', k === i); b.classList.toggle('past', k < i); });
    const it = issues[i]; $('#dayRead').textContent = `${it.h}時号を読む`; finish(mood); mood.textContent = it.mood + '。'; if (!quiet) { type(mood, { cps: 30, sound: 0.55 }); if (i > was) { play('ding'); setTimeout(() => at === i && play('drop'), 330); } else play('page'); }
  }
  function frame() {
    raf = 0; const y = scrollY - top(), p = clamp(y / len(), 0, 1), on = y > -innerHeight * 0.35 && y < len() + innerHeight * 0.4, h = clamp(p * N, 0, N - 0.0001), i = Math.floor(h), m = Math.floor((h - i) * 60), s = `${issues[i].h}:${String(m).padStart(2, '0')}`;
    if (s !== last) { last = s; clock.textContent = s; if (on && seen && m % 10 === 0) play('tick'); }
    view.style.setProperty('--t', p.toFixed(4)); view.style.setProperty('--sun', clamp(1 - (h - 6.2) / 1.6, 0, 1).toFixed(3)); view.style.setProperty('--dusk', clamp((h - 6.6) / 2.6, 0, 1).toFixed(3)); view.style.setProperty('--warm', clamp((h - 3) / 4, 0, 1).toFixed(3));
    if (on !== seen) { seen = on; if (!on) { home(); return; } } if (on && i !== at) { go(i); } if (on) setIssue(i);
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(frame); }; addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); go(0, true); frame();
  return { paint: () => books.forEach((c, i) => cover(c, i)), get on() { return seen; } };
}
