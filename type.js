// 文字が古いタイプライターで打たれるように現れるしくみ。
import { play } from './sound.js';
export { play, rain, music, soundButton, musicButton } from './sound.js';
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- 文字 ---- */
const css = document.createElement('style'); css.textContent = `.ty{opacity:0}.ty.hit{opacity:1}.ty.now{opacity:1;color:transparent;background:var(--caret,currentColor)}@keyframes strike{0%{text-shadow:0 0 .09em currentColor;transform:scale(1.14)}100%{transform:none}}.big .ty.hit{display:inline-block;animation:strike .16s ease-out}`; document.head.append(css);
const jobs = new Map();
// 場所だけ先にとって、文字をかくす。あとから読みが変わったり、行がずれたりしない
function prepare(node) {
  finish(node); if (calm || !node) return null; const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), texts = []; while (w.nextNode()) if (w.currentNode.data.trim()) texts.push(w.currentNode);
  const list = [], old = []; for (const t of texts) { const box = document.createElement('span'); for (const c of t.data) { if (/\s/.test(c)) { box.append(c); continue; } const s = document.createElement('span'); s.className = 'ty'; s.textContent = c; s.p = t.parentElement; box.append(s); list.push(s); } t.replaceWith(box); old.push([box, t]); }
  const job = { node, list, old, i: 0, wait: 0, live: false, done: null }; jobs.set(node, job); return job;
}
export function finish(node) { const j = jobs.get(node); if (!j) return; jobs.delete(node); for (const [b, t] of j.old) b.replaceWith(t); j.done?.(); }
export const typing = (node) => jobs.get(node)?.live;
// 打ちはじめる。cps=1秒に打つ文字数、grow=だんだん速く
export function type(node, { cps = 24, grow = 0, sound = 1, end = '', follow } = {}) {
  const j = jobs.get(node) ?? prepare(node); if (!j) return Promise.resolve(); Object.assign(j, { cps, grow, sound, end, follow, live: true, wait: 0 }); j.list[0]?.classList.add('now'); run(); return new Promise((ok) => (j.done = ok));
}
export { prepare };
let going = 0, was = 0;
function run() { if (!going) { was = performance.now(); going = requestAnimationFrame(step); } }
function step(n) {
  const dt = Math.min(0.6, (n - was) / 1000); was = n; going = 0; let live = 0;
  for (const j of [...jobs.values()]) {
    if (!j.live) continue; if (!j.node.isConnected) { finish(j.node); continue; } live++; j.wait -= dt; let hit = null;
    // 一打ごとに音と文字をそろえる。速い文は、一打で数文字ずつ出す。間合いは人の手のように、つまったり、ためらったりする
    while (j.wait <= 0 && j.i < j.list.length) {
      const rate = j.cps * (1 + j.grow * j.i), n = Math.max(1, Math.round(rate / 7.5)); let m = 0, rest = 0, turn = false;
      while (m < n && j.i < j.list.length && !rest && !turn) { const s = j.list[j.i++], c = s.textContent, next = j.list[j.i]; m++; s.classList.remove('now'); s.classList.add('hit'); hit = s; if (/[。？！?!]/.test(c)) rest = 0.34; else if (/[、…]/.test(c)) rest = 0.17; if (next) { next.classList.add('now'); turn = next.p !== s.p && j.cps < 40; } }
      const u = Math.random(), hand = u < 0.2 ? 0.62 : u > 0.9 ? 1.65 : 0.82 + Math.random() * 0.4; j.wait += Math.max(0.055, (m / rate) * hand) + rest * Math.min(1, 14 / rate); if (turn) { j.wait += 0.62; if (j.sound) play('back', { k: 0.8 * j.sound, at: 0.1 }); }
      if (j.sound) play('key', (0.4 + 0.6 * j.sound) * (0.72 + Math.random() * 0.36));
    }
    if (hit) j.follow?.(hit);
    if (j.i >= j.list.length) { if (j.end) play(j.end); finish(j.node); }
  }
  if (live) going = requestAnimationFrame(step);
}
// 画面に入ったら打ちはじめる。もう通りすぎていたら、そのまま出しておく
export function typeOnView(node, opts = {}, at = 0.35) { if (calm) return; const j = prepare(node); if (!j) return; const o = new IntersectionObserver((es) => { for (const e of es) { if (e.isIntersecting) { o.disconnect(); if (jobs.get(node) === j) type(node, opts); } else if (e.boundingClientRect.bottom < 0) { o.disconnect(); finish(node); } } }, { threshold: at }); o.observe(node); }
// 押すと、残りがすぐ全部出る
export const tapToFinish = (node) => node.addEventListener('click', () => finish(node));
