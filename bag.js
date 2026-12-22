// 席についてからの身じたく：バッグの荷物を机に出し、メニューから頼む。
import { play } from './sound.js';
import * as THREE from 'three';
import { icon } from './icons.js';
import { boundsOf } from './mats.js';
import { COLORS, goodOf } from './goods.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 机に置く3Dの物を、そのまま小さな絵にする
export function makeThumb(renderer, env, obj, { size = 260, yaw = 0.5, pitch = 0.55, fx = false, dim = 1 } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.01, 10), rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
  scene.environment = env; scene.environmentIntensity = dim; scene.add(obj, new THREE.HemisphereLight(0xfff4e2, 0x8a6a52, 2.2)); const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(-1, 2, 2); scene.add(sun); scene.traverse((q) => q.isLight && (q.intensity *= dim));
  const b = boundsOf(obj), hid = []; obj.traverse((m) => !fx && m.userData.fx && m.visible && !m.userData.u?.lv && (m.visible = false, hid.push(m))); const s = b.getBoundingSphere(new THREE.Sphere()), d = s.radius / Math.sin(THREE.MathUtils.degToRad(13)) * 0.94;
  cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d).add(s.center); cam.lookAt(s.center);
  const oldT = renderer.getRenderTarget(), oldC = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam);
  const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); renderer.setRenderTarget(oldT); renderer.setClearColor(oldC, oldA); rt.dispose(); scene.remove(obj); hid.forEach((m) => (m.visible = true));
  const c = el('canvas', { width: size, height: size }), g = c.getContext('2d'), im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = ((size - 1 - y) * size + x) * 4, o = (y * size + x) * 4; for (let k = 0; k < 3; k++) im.data[o + k] = 255 * Math.min(1, px[i + k] / 255) ** (1 / 2.2); im.data[o + 3] = px[i + 3]; }
  g.putImageData(im, 0, 0); return c;
}
const copy = (c) => { const n = el('canvas', { width: c.width, height: c.height }); n.getContext('2d').drawImage(c, 0, 0); return n; };

/* o: { root, stage, mine, goods, issues, latest(), thumb(id), dish(kind,id), cover(i), put(id,on), look(id), setLook(id,patch), full(), top(), setTop(i), setOpen(b), menu:[[kind,見出し,一覧]], order(patch), styles, setStyle(id), point(id), seat(), standUp() } */
export function createBag(o) {
  const slots = new Map(), hint = el('p', { className: 'hint' }), tags = el('div', { className: 'tags' }), inside = el('div', { className: 'inside' }), pocket = el('div', { className: 'pocket' }), tabs = el('div', { className: 'tabs' }), menu = el('div', { className: 'menu', hidden: true }), where = el('p', { className: 'where' });
  const bag = el('div', { className: 'bag' }, el('i', { className: 'handle' }), inside, el('div', { className: 'front' }, tabs, pocket));
  o.root.prepend(where, hint, bag); o.stage.append(menu); menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'メニュー');
  hint.setAttribute('aria-live', 'polite');
  let tab = 0, picked = null, ware = false; const tabOf = (id) => (typeof id === 'number' ? 2 : goodOf(id).tab);
  const isOut = (id) => (typeof id === 'number' ? o.mine.mags.includes(id) : !!o.mine[id]);
  const middle = (n) => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function fly(pic, from, to, small, done) {
    if (still) return done(); const n = copy(pic); n.className = 'ghost'; o.root.parentElement.append(n); const w = 110; n.style.width = w + 'px';
    const at = ([x, y], k, r) => `translate(${x - w / 2}px,${y - w / 2}px) scale(${k}) rotate(${r}deg)`, mid = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 60];
    const a = n.animate([{ transform: at(from, 1, 0), opacity: 1 }, { transform: at(mid, 1.05, small ? -9 : 9), opacity: 1, offset: 0.5 }, { transform: at(to, small ? 0.7 : 0.9, 0), opacity: 0.85 }], { duration: 480, easing: 'cubic-bezier(.3,.7,.3,1)' }); a.onfinish = a.oncancel = () => { n.remove(); done(); };
  }
  const tell = (t) => { hint.textContent = t; };
  let busy = false;
  function take(id, from) { // 机へ出す
    if (busy) return; if (typeof id === 'number' && o.full()) { tell('雑誌は3冊まで出せます。どれかをバッグに戻してください。'); return; }
    const s = slots.get(id); busy = true; s.b.classList.add('gone'); fly(s.pic, from ?? middle(s.pic), o.point(id), false, () => { busy = false; const had = o.mine.laptop, was = o.mine.open; const no = o.put(id, true); if (no) { picked = null; draw(); return tell(no); } picked = typeof id === 'number' ? null : id; draw(); tell(id === 'cord' ? 'パソコンに充電コードをさしました。席では、押すと抜きさしできます。' : id === 'laptop' && was ? '机がせまいので、ひらいていた雑誌をとじました。' : typeof id === 'number' ? '雑誌を出しました。机の雑誌を押すと、ひらいたりとじたりできます。' : had && !o.mine.laptop ? 'パソコンをしまいました。' : '形や色を選べます。'); });
  }
  function back(id) { if (busy) return; if (picked === id) picked = null; const s = slots.get(id); busy = true; const from = o.point(id); o.put(id, false); s.b.classList.add('gone'); fly(s.pic, from, middle(s.b), true, () => { busy = false; draw(); }); tell('バッグに戻しました。'); }
  // 机に出ている物を押したとき。はじめは色や形を選び、もう一度でしまう
  const touch = (id) => { if (typeof id === 'number' || picked === id) return back(id); picked = id; tab = tabOf(id); draw(); { const b = slots.get(id).b; inside.scrollLeft = b.offsetLeft - inside.offsetLeft - (inside.clientWidth - b.offsetWidth) / 2; } tell(`${slots.get(id).name}の形や色を選べます。もう一度押すと、バッグに戻ります。`); };
  function slot(id, name, pic) {
    const b = el('button', { type: 'button', className: 'slot' + (typeof id === 'number' ? ' book' : '') }, pic, el('span', { textContent: name })); let g = null, dragged = false;
    b.onclick = () => { if (dragged) return void (dragged = false); isOut(id) ? touch(id) : take(id); };
    b.onpointerdown = (e) => { dragged = false; g = { x: e.clientX, y: e.clientY, n: null }; if (e.pointerType === 'mouse') b.setPointerCapture(e.pointerId); };
    b.onpointermove = (e) => { // 上へ引っぱると、荷物が指についてくる
      if (!g || isOut(id) || busy) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.n) { if (e.buttons === 0 || dy > -12 || Math.abs(dx) > Math.abs(dy)) return; b.setPointerCapture(e.pointerId); g.n = copy(pic); g.n.className = 'ghost'; g.n.style.width = '110px'; o.root.parentElement.append(g.n); b.classList.add('gone'); dragged = true; }
      g.n.style.transform = `translate(${e.clientX - 55}px,${e.clientY - 70}px) rotate(-4deg)`;
    };
    const end = (e, ok) => { const n = g?.n; g = null; if (!n) return; n.remove(); b.classList.remove('gone'); if (ok && e.clientY < bag.getBoundingClientRect().top - 10) take(id, [e.clientX, e.clientY]); setTimeout(() => (dragged = false), 60); };
    b.onpointerup = (e) => end(e, true); b.onpointercancel = (e) => end(e, false); inside.append(b); slots.set(id, { b, pic, name }); return b;
  }
  for (const { id, name } of o.goods) slot(id, name, o.thumb(id));
  o.issues.forEach((it, i) => slot(i, `${it.h}時号`, o.cover(i)));
  for (const [id, s] of Object.entries(o.styles)) tags.append(el('button', { type: 'button', textContent: s.name, onclick: () => { o.setStyle(id); picked = null; draw(); tell(`「${s.name}」の荷物を、机に並べました。`); } }));

  if (o.before) tags.prepend(el('button', { type: 'button', className: 'again', textContent: '前回とおなじ', onclick: () => { o.again(); picked = null; draw(); tell('前に来たときの荷物を、机に並べました。'); } }));

  // メニュー。見出しで切り替えて、写真から選ぶ
  let ordered = null, page = 0; const list = el('div', { className: 'dishes' }), heads = el('div', { className: 'tabs' }), sum = el('p', { className: 'sum' }); sum.setAttribute('aria-live', 'polite');
  function openMenu(on, done) { play(on ? 'slide' : 'settle'); menu.hidden = !on; ordered = done; if (on) { page = 0; drawMenu(true); heads.firstChild.focus({ preventScroll: true }); } }
  const tabBtn = (name, on, act) => { const b = el('button', { type: 'button', textContent: name, onclick: act }); b.setAttribute('aria-pressed', on); return b; };
  function drawMenu(fresh) {
    if (menu.hidden) return; const at = list.scrollTop;
    heads.replaceChildren(...[...o.menu.map(([, n]) => n), '器'].map((n, i) => tabBtn(n, page === i, () => { page = i; drawMenu(true); })));
    if (page < o.menu.length) { const [kind, , dishes] = o.menu[page]; list.className = 'dishes'; list.replaceChildren(...dishes.map(([id, name]) => { const b = el('button', { type: 'button', onclick: () => { const no = o.order({ [kind]: id }); drawMenu(); if (no) sum.textContent = no; } }, ...(id ? [copy(o.dish(kind, id))] : [el('i', { textContent: '―' })]), el('span', { textContent: name })); b.setAttribute('aria-pressed', o.mine[kind] === id); return b; })); }
    else { list.className = 'dishes looks'; list.replaceChildren(...looks('ware', (p) => { o.setLook('ware', p); drawMenu(); })); }
    list.scrollTop = fresh ? 0 : at; sum.textContent = o.menu.map(([k, , d]) => o.mine[k] && d.find(([id]) => id === o.mine[k])[1]).filter(Boolean).join('、') || 'お好きなものを選んでください。'; if (!o.mine.drink && o.menu.some(([k]) => o.mine[k])) sum.textContent += '。飲みものもひとつ選んでください。'; yes.disabled = !o.mine.drink;
  }
  const yes = icon(el('button', { type: 'button', className: 'close', onclick: () => { const f = ordered; openMenu(false); f?.(); } }), 'yes', '注文する');
  menu.append(el('h2', { textContent: 'メニュー' }), heads, list, el('div', { className: 'foot' }, sum, yes));

  // 形・柄・色を選ぶ列
  function looks(id, set) {
    const g = id === 'ware' ? { s: null, p: ['柄', o.patterns], def: [0, 0, '#f3ecdf'], cLabel: '器の色' } : goodOf(id), l = o.look(id), rows = [];
    const row = (name, kids) => { const n = el('div', { className: 'row' }, el('span', { textContent: name }), el('div', {}, ...kids)); n.setAttribute('role', 'group'); n.setAttribute('aria-label', name); rows.push(n); };
    const words = (names, key) => names.map((n, i) => { const b = tabBtn(n, l[key] === i, () => set({ [key]: i })); b.className = 'word'; return b; });
    if (g.s) row(g.sLabel ?? '形', words(g.s, 's')); if (g.p) row(g.p[0], g.p[0] === '柄' || g.p[0] === '彫り' ? g.p[1].map((n, i) => { const c = o.patternPic(i, l.c, g.p[1][0] === '店の紙'), b = el('button', { type: 'button', className: 'sw pat', title: n, onclick: () => set({ p: i }) }, c); b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', l.p === i); return b; }) : words(g.p[1], 'p'));
    const own = el('input', { type: 'color', value: l.c, title: '好きな色をつくる' }); own.setAttribute('aria-label', '好きな色をつくる'); let wait = 0; own.oninput = () => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; set({ c: own.value }, true); }); }; own.onchange = () => set({ c: own.value });
    const list = [['はじめの色', g.def[2]], ...COLORS.filter(([, c]) => c !== g.def[2])]; row(g.cLabel ?? '色', [el('label', { className: 'own' }, own), ...list.map(([n, c]) => { const b = el('button', { type: 'button', className: 'sw', title: n, onclick: () => set({ c }) }); b.style.background = c; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', l.c === c); return b; })]); return rows;
  }

  // ノートとパソコンは、ひらくか閉じるかも選べる
  function pages(id) {
    const pc = id === 'laptop', now = pc ? !o.mine.lid : o.noteOpen(), name = pc ? 'パソコン' : 'ノート';
    const n = el('div', { className: 'row' }, el('span', { textContent: '置き方' }), el('div', {}, ...[['ひらく', true], ['閉じる', false]].map(([t, on]) => { const q = tabBtn(t, now === on, () => { if (now === on) return; const no = pc ? o.setLid(!on) : o.setPage(on); draw(); tell(no || (on ? `${name}をひらきました。` : `${name}を閉じました。`)); }); q.className = 'word'; return q; })));
    n.setAttribute('role', 'group'); n.setAttribute('aria-label', '置き方'); return n;
  }

  function draw() {
    const m = o.mine; where.replaceChildren(el('b', { textContent: o.seat() }), icon(el('button', { type: 'button', className: 'small', onclick: o.standUp }), 'chair', '席を移る'));
    for (const [id, s] of slots) { const out = isOut(id); s.b.hidden = tabOf(id) !== tab; s.b.classList.toggle('on', id === picked); s.b.classList.remove('gone'); s.b.classList.toggle('out', out); s.b.setAttribute('aria-pressed', out); s.b.setAttribute('aria-label', `${s.name}を${!out ? '机に出す' : typeof id === 'number' || id === picked ? 'バッグに戻す' : '色や形を選ぶ'}`); s.b.lastChild.textContent = out ? (typeof id === 'number' || id === picked ? 'しまう' : '色や形') : s.name; }
    tabs.replaceChildren(...[['持ち物', 0], ['機械', 3], ['身だしなみ', 1], ['雑誌', 2]].map(([n, i]) => tabBtn(n, tab === i, () => { tab = i; if (picked && tabOf(picked) !== i) picked = null; inside.scrollLeft = 0; draw(); })));
    [...tags.children].filter((b) => b.className !== 'again').forEach((b, i) => b.setAttribute('aria-pressed', m.style === Object.keys(o.styles)[i]));
    if (picked && !isOut(picked)) picked = null; pocket.classList.toggle('looks', !!picked);
    if (picked) { tabs.append(icon(el('button', { type: 'button', className: 'small done', onclick: () => { picked = null; draw(); tell('机の物は、なぞると好きな場所に動かせます。'); } }), 'yes', 'これにする')); const id = picked, keep = [...pocket.querySelectorAll('.row > div')].map((n) => n.scrollLeft), same = pocket.dataset.id === id; pocket.dataset.id = id; pocket.replaceChildren(...(id === 'note' || id === 'laptop' ? [pages(id)] : []), ...looks(id, (p, live) => { const no = o.setLook(id, p, live); if (no) tell(no); if (!live || no) draw(); })); if (same) pocket.querySelectorAll('.row > div').forEach((n, i) => (n.scrollLeft = keep[i] ?? 0)); return; }
    pocket.dataset.id = ''; if (tab !== 2) return void pocket.replaceChildren(el('div', { className: 'sets' }, el('span', { textContent: 'まとめて出す' }), tags));
    const list = o.pile(); if (!list.length) return void pocket.replaceChildren(el('p', { textContent: '読みたい号を、3冊まで机に出せます。' }));
    pocket.replaceChildren(
      ...(list.length > 1 ? [el('div', {}, el('span', { textContent: 'いちばん上' }), ...list.map((i) => { const b = el('button', { type: 'button', className: 'tiny', onclick: () => o.setTop(i) }, copy(o.cover(i))); b.setAttribute('aria-pressed', i === o.top()); b.setAttribute('aria-label', `${o.issues[i].h}時号をいちばん上に置く`); return b; }))] : []),
      el('div', {}, icon(el('button', { type: 'button', className: 'small', onclick: () => o.setOpen(!m.open) }), m.open ? 'shutbook' : 'openbook', m.open ? '机の雑誌をとじる' : '机の雑誌をひらく')));
  }
  tell('置きたい荷物を押すと、机に出ます。');
  return { get picked() { return picked; }, unpick() { if (picked) { picked = null; draw(); } }, menu, cover: (i) => copy(o.cover(i)), draw, back, touch, openMenu, tell, replacePic(id, pic) { const s = slots.get(id); s.pic.replaceWith(pic); s.pic = pic; } };
}
