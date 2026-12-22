import { MAGAZINE, ISSUES, HASHTAG } from './config.js';
import { drawCover, drawArt, fontsReady } from './covers.js';
import { ARTICLES } from './articles.js';
import { siteUrl, postToX } from './share.js';
import { createDay } from './day.js';
import { type, prepare, finish, typeOnView, tapToFinish, play, soundButton, calm } from './type.js';
import { icon } from './icons.js';
import { splash } from './splash.js';
import { music, musicButton } from './sound.js';
const $ = (s) => document.querySelector(s);
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const OPEN = 10, LAST = 20;
const today = new Date(), date = `${today.getMonth() + 1}月${today.getDate()}日`;
const cover = (c, i) => { drawCover(c.getContext('2d'), c.width, c.height, ISSUES[i], { name: MAGAZINE.name, date }); c.setAttribute('aria-label', `${ISSUES[i].h}時号の表紙。${ISSUES[i].topic.join('')}`); };

// 号を切り替えると、ページ全体の色と、読める記事が変わる
let cur = -1, picked = false, homeIssue = 4, day = null, reading = false; const listeners = [];
function setIssue(i, from) {
  if (i === cur) return; cur = i;
  const it = ISSUES[i], r = document.documentElement.style;
  r.setProperty('--g', it.c[0]); r.setProperty('--k', it.c[1]); r.setProperty('--a', it.c[2]);
  $('#hourName').textContent = `${it.h}時`; $('#mood').textContent = it.mood; $('#tag').textContent = `${it.h}時号　特集`;
  $('#article').replaceChildren(el('h3', {}, it.topic[0], el('br'), it.topic[1]), ...ARTICLES[it.h].map((t) => el('p', { textContent: t }))); $('#article').scrollLeft = 0;
  const g = $('#art').getContext('2d'); g.setTransform(9, 0, 0, 9, 0, 0); g.clearRect(0, 0, 100, 100); drawArt(g, it.h, it.c);
  $('#buy').href = `read.html?i=${it.h}`;
  document.querySelectorAll('[data-visit]').forEach((a) => (a.href = `visit.html?h=${it.h}`));
  if (from !== 'paint' && from !== 'first') { $('#oldCover').getContext('2d').drawImage($('#heroCover'), 0, 0); if (!calm) { const h = $('#heroCover'); h.classList.remove('drop'); void h.offsetWidth; h.classList.add('drop'); if (scrollY < innerHeight * 0.7) setTimeout(() => play('drop'), 300); } } else cover($('#oldCover'), i);
  cover($('#heroCover'), i); cover($('#now'), i); arm();
  listeners.forEach((f) => f(i, from));
}
const onIssue = (f) => listeners.push(f);
const clockIssue = () => { const h = new Date().getHours(); return h < OPEN || h > LAST ? 4 : h - OPEN; };

function countdown() {
  const n = new Date(), h = n.getHours(), s = 3600 - n.getMinutes() * 60 - n.getSeconds(), z = (v) => String(v).padStart(2, '0');
  $('#next').textContent = h < OPEN ? '次の号は 10時' : h >= LAST ? '次の号は あすの10時' : `${h + 1}時号まで ${z(Math.floor(s / 60))}:${z(s % 60)}`;
  if (!picked && h >= OPEN && h <= LAST) { homeIssue = h - OPEN; if (!day?.on) setIssue(homeIssue, 'clock'); }
}

const paint = () => { day?.paint(); const c = Math.max(cur, 0); cur = -1; setIssue(c, 'paint'); };

[['13:52', 'table', '並ぶあいだに、最新号の冒頭を。', '待っているあいだは、最初の数ページを読めます。続きが気になったら、席で。'],
 ['14:00', 'staff', '新しい号が、席にやってくる。', '正時になると、店員が刷りたての号を持って席を回ります。買うかどうかは自由です。'],
 ['14:05', 'sofa', 'コーヒー一杯分の、寄り道。', '30分ほどで読みきれる一冊。となりの席の人も、同じ号を開いているかもしれません。'],
 ['14:40', 'shelf', '帰りぎわ、棚の前で足が止まる。', 'レジの後ろには、今日の号と今月の号、人気の号。読みのがした時間も、持って帰れます。']]
  .forEach(([t, f, h, d]) => $('#essay').append(el('figure', {}, el('img', { src: `assets/${f}.jpg`, alt: '完成イメージ。' + h, loading: 'lazy' }), el('figcaption', {}, el('b', { textContent: t }), el('h3', { textContent: h }), el('p', { textContent: d })))));

const wish = '1時間ごとに雑誌が生まれる喫茶店、ほんとうにあったら行ってみたい。';
$('#wishX').onclick = () => postToX(wish, siteUrl());
$('#wishSend').onclick = async () => {
  const url = siteUrl() || location.href;
  try { if (navigator.share) await navigator.share({ title: document.title, text: wish, url }); else { await navigator.clipboard.writeText(`${wish} ${url}`); $('#wishNote').textContent = '文とリンクをコピーしました。'; } } catch (e) { if (e.name !== 'AbortError') $('#wishNote').textContent = 'コピーできませんでした。このページのURLを送ってください。'; }
};
$('.ticks').append(...ISSUES.map((i) => el('span', { textContent: i.h })));
if (MAGAZINE.name) document.querySelectorAll('[data-name]').forEach((e) => (e.textContent = MAGAZINE.name));
$('#foot').textContent = `${MAGAZINE.name || '誌名と店名は、ただいま考え中です。'}　#${HASHTAG}`;
// 記事は、見えてから一文字ずつ打たれていく。押すと残りが全部出る
function arm() { const a = $('#article'); if (calm) return; prepare(a); if (reading) write(); }
function write() { const a = $('#article'); let held = false; a.onwheel = a.ontouchmove = () => (held = true); type(a, { cps: 26, grow: 0.018, sound: 0.8, end: 'ding', follow: (s) => { if (held || a.scrollWidth <= a.clientWidth) return; const r = s.getBoundingClientRect(), q = a.getBoundingClientRect(); if (r.left < q.left + 40) a.scrollLeft -= q.width * 0.5; } }); }
tapToFinish($('#article')); new IntersectionObserver((e) => { const on = e.at(-1).isIntersecting; if (on && !reading) { reading = true; write(); } else if (!on && reading) { reading = false; finish($('#article')); } }, { threshold: 0.25 }).observe($('.spread'));
const readIt = (i) => { picked = true; homeIssue = i; setIssue(i, 'pick'); $('#read').scrollIntoView({ behavior: 'instant' }); };
document.querySelector('nav a[href="#read"]').onclick = (e) => { e.preventDefault(); $('#read').scrollIntoView({ behavior: 'instant' }); };

homeIssue = clockIssue(); setIssue(homeIssue, 'first'); day = createDay({ issues: ISSUES, cover, setIssue: (i) => setIssue(i, 'day'), home: () => setIssue(homeIssue, 'home'), read: readIt }); countdown(); setInterval(countdown, 1000); paint(); fontsReady().then(paint);

// 3Dは大きいので、押してから読み込む
$('#enter').onclick = () => {
  $('#enter').hidden = $('#heavy').hidden = true; $('#load p').hidden = $('.bar').hidden = false;
  import('./cafe3d.js').then((m) => m.start({ setIssue: (i) => { picked = true; homeIssue = i; setIssue(i, '3d'); }, onIssue, first: cur, date })).catch((err) => { console.error(err); $('#load p').textContent = '3Dを表示できませんでした。再読み込みしてください。'; $('#stage').classList.add('failed'); });
};

/* ---- 動き ---- */
musicButton($('#musicBtn'), (b, on) => { icon(b, 'music', on ? '音楽を止める' : '音楽を流す'); b.classList.toggle('off', !on); });
soundButton($('#sound'), (b, on) => icon(b, on ? 'sound' : 'mute', on ? '音を消す' : '音を出す'));
{ // 見出しが打たれ、つづけて書き出しが出る
  const h = document.querySelector('h1'), l = $('.lede'); h.classList.add('big'); prepare(h); prepare(l); splash(ISSUES, { name: MAGAZINE.name, date }).then((came) => { music(0.5); if (came) { const c = $('#heroCover'); c.classList.remove('drop'); void c.offsetWidth; c.classList.add('drop'); play('drop', { at: 0.4 }); } return Promise.race([fontsReady(), new Promise((ok) => setTimeout(ok, 1200))]); }).then(() => type(h, { cps: 9, end: 'ding' })).then(() => type(l, { cps: 48, sound: 0.45 }));
  $('#sound').addEventListener('soundon', () => { if (scrollY > innerHeight * 0.5) return; prepare(l); type(h, { cps: 9, end: 'ding' }).then(() => type(l, { cps: 48, sound: 0.45 })); }); // 音を出したら、もう一度打ってみせる
  h.onclick = l.onclick = () => { finish(h); finish(l); };
}
for (const h of document.querySelectorAll('main h2')) typeOnView(h, { cps: 20, sound: 0.9 }, 0.6);
for (const f of document.querySelectorAll('.essay b')) typeOnView(f, { cps: 7, sound: 1 }, 1);
for (const li of document.querySelectorAll('.styles li')) { if (calm) break; li.classList.add('wait'); const o = new IntersectionObserver((e) => { if (!e[0].isIntersecting && e[0].boundingClientRect.top > 0) return; o.disconnect(); const k = [...li.parentElement.children].indexOf(li); setTimeout(() => { li.classList.remove('wait'); setTimeout(() => play('drop', 1), 260); }, k * 170); }, { threshold: 0.2 }); o.observe(li); }

// 表紙は、指した所が持ち上がる。写真は、ほんの少し奥行きがずれる
if (!calm && matchMedia('(hover: hover)').matches) {
  const hero = $('.hero'), st = $('#stack'), im = $('.photo img'); hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(), x = e.clientX / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5, q = st.getBoundingClientRect(), a = (e.clientX - q.left - q.width / 2) / q.width, b = (e.clientY - q.top - q.height / 2) / q.height, k = Math.max(0, 1 - Math.hypot(a, b) / 1.4); st.style.setProperty('--ry', `${(a * 16 * k).toFixed(2)}deg`); st.style.setProperty('--rx', `${(-b * 14 * k).toFixed(2)}deg`); st.style.setProperty('--up', k.toFixed(2)); im.style.transform = $('#steam').style.translate = ''; im.style.translate = $('#steam').style.translate = `${(-x * 14).toFixed(1)}px ${(-y * 9).toFixed(1)}px`; });
  for (const a of document.querySelectorAll('.styles a')) { a.addEventListener('pointermove', (e) => { const r = a.getBoundingClientRect(); a.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 14}deg`); a.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 9}deg`); }); a.addEventListener('pointerleave', () => { a.style.setProperty('--ry', '0deg'); a.style.setProperty('--rx', '0deg'); }); }
}
{ // 写真の中のコーヒーから、湯気が立つ
  const c = $('#steam'), g = c.getContext('2d'), im = $('.photo img'), P = Array.from({ length: 26 }, (_, i) => ({ a: i / 26, s: Math.random() * 6.28 })); let seen = false;
  const lay = () => { const w = im.clientWidth, h = im.clientHeight, k = Math.max(w / 2400, h / 1350), ox = (w - 2400 * k) * 0.42, oy = (h - 1350 * k) * 0.5; c.style.left = `${ox + 2400 * k * 0.4795}px`; c.style.top = `${oy + 1350 * k * 0.888}px`; c.style.width = `${1350 * k * 0.11}px`; };
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; { const q = dot.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.5, '#fff5'); r.addColorStop(1, '#fff0'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); }
  const draw = (t) => { if (!seen) return; requestAnimationFrame(draw); t /= 1000; g.clearRect(0, 0, 160, 320); for (const p of P) { const a = (p.a + t * 0.16) % 1, y = 312 - a * 290, x = 80 + Math.sin(t * 0.9 + a * 5 + p.s * 0.25) * 26 * a + Math.sin(a * 9 - t * 1.4) * 9 * a, r = 10 + a * 34; g.globalAlpha = 0.24 * Math.sin(Math.min(1, a * 1.02) * Math.PI) * (1 - a * 0.4); g.drawImage(dot, x - r * 0.6, y - r * 1.5, r * 1.2, r * 3); } };
  lay(); addEventListener('resize', lay); im.addEventListener('load', lay); if (!calm) new IntersectionObserver((e) => { const on = e.at(-1).isIntersecting; if (on && !seen) { seen = true; requestAnimationFrame(draw); } else seen = on; }).observe(c);
}
// 店へ入る。その号の色の扉が閉まり、次の画面でひらく
const door = el('div', { className: 'door' }, el('i'), el('i'), el('p')); door.setAttribute('aria-hidden', 'true'); document.body.append(door); addEventListener('pageshow', () => door.classList.remove('shut'));
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="visit.html"]'); if (!a || calm || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); const it = ISSUES.find((x) => x.h === +new URL(a.href).searchParams.get('h')) ?? ISSUES[cur]; door.style.setProperty('--dg', it.c[0]); door.style.setProperty('--dk', it.c[1]); door.classList.add('shut'); play('latch'); play('creak', { at: 0.08 }); play('doorbell', { at: 0.2 }); const p = door.lastChild; p.textContent = `${it.h}時の店へ、ようこそ。`; prepare(p); setTimeout(() => type(p, { cps: 24 }), 380); setTimeout(() => (location.href = a.href), 1150); });
