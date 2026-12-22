// 読むページ（試し読み）。サイトのファイルはだれでも見られるので、有料の本文はここに置かない。
import { MAGAZINE, ISSUES } from './config.js';
import { ARTICLES } from './articles.js';
import { drawCover, fontsReady } from './covers.js';
import { type, prepare, typeOnView, tapToFinish, soundButton } from './type.js';
import { icon } from './icons.js';
const $ = (s) => document.querySelector(s), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const want = new URLSearchParams(location.search).get('i'), it = ISSUES.find((x) => x.h === +want) ?? ISSUES[4], root = document.documentElement.style;
['--g', '--k', '--a'].forEach((n, i) => root.setProperty(n, it.c[i]));
document.title = `${it.h}時号 ${it.topic.join('')}｜一時間ごとに雑誌が生まれる喫茶店`;
const cover = (c, x) => { drawCover(c.getContext('2d'), c.width, c.height, x, { name: MAGAZINE.name }); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${x.h}時号の表紙。${x.topic.join('')}`); };
$('#text').append(el('h1', {}, it.topic[0], el('br'), it.topic[1]), el('p', { className: 'lead', textContent: it.lead }), ...ARTICLES[it.h].map((t) => el('p', { textContent: t })));
$('#note').textContent = `これは見本の記事です。一冊まるごとの販売（${MAGAZINE.price}円の予定）は、ただいま準備中です。`;
$('#seat').href = `visit.html?h=${it.h}`;
const rest = ISSUES.filter((x) => x !== it).map((x) => { const c = el('canvas', { width: 300, height: 424 }); $('#others').append(el('li', {}, el('a', { href: `read.html?i=${x.h}` }, c))); return [c, x]; });
const paint = () => { cover($('#cover'), it); rest.forEach((r) => cover(...r)); }; paint(); fontsReady().then(paint);
let big = false; try { big = localStorage.getItem('bigText') === '1'; } catch {}
const size = () => { root.setProperty('--size', big ? '22px' : '18px'); $('#size').textContent = big ? '文字を小さく' : '文字を大きく'; }; size();
$('#size').onclick = () => { big = !big; try { localStorage.setItem('bigText', big ? '1' : '0'); } catch {} size(); };

// 見出しから順に、打たれて現れる。押すと、その段落はすぐ全部出る
soundButton($('#sound'), (b, on) => icon(b, on ? 'sound' : 'mute', on ? '音を消す' : '音を出す'));
{ const [h, l, ...ps] = $('#text').children; [h, l, ...ps].forEach(prepare); for (const n of [h, l, ...ps]) tapToFinish(n); type(h, { cps: 14, end: 'ding' }).then(() => type(l, { cps: 28 })).then(() => ps.forEach((p) => typeOnView(p, { cps: 44, grow: 0.006, sound: 0.6 }, 0.15))); }
