// 来店の体験（一人称）：ドアから入る → 店内を歩いて席を選ぶ → 自分の席を整える → 店員が飲みものを運ぶ → 今の号の案内 → 読む → 席の写真を撮って共有する。
import * as THREE from 'three';
import { MAGAZINE, ISSUES, HASHTAG } from './config.js';
import { FORMATS, SKIES, drawPhotoCover, siteUrl, postToX } from './share.js';
import { drawCover, fontsReady } from './covers.js';
import { start } from './cafe3d.js';
import { makeMarks, route } from './entrance.js';
import { makeStreet, fetchStreet } from './street.js';
import { createBag, makeThumb } from './bag.js';
import { icon } from './icons.js';
import { FILTERS, drawStamp, stampText } from './filters.js';
import { cleanTops } from './tables.js';
import { createReader, pagesFor } from './reading.js';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
import { LAPTOPS, makeMobby, tintMobby, makeSpread, makeTray, cigarette, puff, contact } from './props.js';
import { type, finish, play, rain as rainSound, music, soundButton, musicButton, calm } from './type.js';
import { GOODS, goodOf, lookOf, drawPattern, clockAt } from './goods.js';
import { DRINKS, FOODS, SWEETS, WARE, makeDrink, makeFood, makeSweet } from './menu.js';
import { packDesk } from './pack.js';
import { boundsOf } from './mats.js';

const $ = (s) => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep } = THREE.MathUtils;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const date = new Date().toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' });

// 座れる席。eye=目の位置、face=体の向き、table=机のまん中、stand=座る前に立つ所、serve=店員が立つ所、way=カウンターからの道
// top=四角い天板の大きさ（0は大テーブルなので天板を足さない）、cam=写真を撮る向き、d=写真を撮る距離。共有リンクが番号で指すので、足すときは最後に
const SEATS = {
  '窓ぎわ': { eye: [-5.22, 1.24, -2.05], face: -Math.PI / 2, table: [-5.95, 0.711, -2.05], stand: [-4.7, -2.05], serve: [-4.85, -1.2], way: [[0, -1.95]], cam: 0.32 },
  '窓ぎわの奥': { eye: [-5.22, 1.24, 0.45], face: -Math.PI / 2, table: [-5.95, 0.711, 0.45], stand: [-4.7, 0.45], serve: [-4.85, 1.3], way: [[0, 1.65], [-4.3, 1.65]], cam: 0.5 },
  'カウンター前': { eye: [3.47, 1.24, -2.1], face: Math.PI / 2, table: [4.2, 0.711, -2.1], stand: [2.9, -2], serve: [3.2, -1.2], way: [[0, -1.6]], cam: -0.2 },
  '窓ぎわのソファ': { eye: [-6.68, 1.24, -2.05], face: Math.PI / 2, table: [-5.95, 0.711, -2.05], stand: [-4.7, -1.45], serve: [-4.85, -1.2], way: [[0, -1.95]], cam: Math.PI - 0.32 },
  '大テーブル': { eye: [-2.55, 1.24, 0.62], face: Math.PI, table: [-2.55, 0.737, 0.09], stand: [-2.55, 1.2], serve: [-1.35, 1.2], way: [[0, -1.95], [0, 1.2]], cam: Math.PI, top: 0 },
  'ボックス席': { eye: [6.48, 1.24, 1.92], face: Math.PI, table: [6.48, 0.728, 1.2], stand: [5.5, 1.9], serve: [5.35, 1.45], way: [[0, -1.95], [0, 1.7], [5.05, 1.7]], cam: -Math.PI / 2, d: 0.58, top: [1.1, 0.59] },
  '手前のボックス席': { eye: [-2.84, 1.24, 2.72], face: -Math.PI / 2, table: [-3.55, 0.728, 2.72], stand: [-2.9, 1.95], serve: [-2.9, 1.75], way: [[0, -1.95], [0, 1.7]], cam: Math.PI / 2, d: 0.58, top: [0.59, 0.83] },
};
// 大テーブルの空いている椅子。[左右のテーブル, 辺, 位置]（人が座っている2脚はのぞく）
for (const [T, side, k] of [[-1, 'front', -1], [-1, 'front', 1], [-1, 'back', -1], [-1, 'back', 0], [-1, 'in', 0], [-1, 'out', 0], [1, 'front', 0], [1, 'front', 1], [1, 'back', -1], [1, 'back', 0], [1, 'back', 1], [1, 'in', 0], [1, 'out', 0]]) {
  const c = 2.55 * T, x = c + k * 0.72, tx = c + k * 0.47, dz = k ? 0.09 : 0, turn = k * 0.4, base = { label: '大テーブル', cam: Math.PI, top: 0 }, name = `大テーブル ${T < 0 ? '左' : '右'}${side}${k}`;
  if (side === 'front') SEATS[name] = { ...base, eye: [x, 1.24, 0.6], face: Math.PI + turn, table: [tx, 0.737, 0.07 - dz], stand: [x, 1.2], serve: [x - T, 1.2], way: [[0, -1.95], [0, 1.2]] };
  else if (side === 'back') SEATS[name] = { ...base, eye: [x, 1.24, -1.5], face: -turn, table: [tx, 0.737, -0.97 + dz], stand: [x, -1.95], serve: [x - T, -1.95], way: [[0, -1.95]] };
  else { const o = side === 'out' ? T : -T; SEATS[name] = { ...base, eye: [c + o * 1.5, 1.24, -0.45], face: (-o * Math.PI) / 2, table: [c + o * 0.95, 0.737, -0.45], stand: [c + o * 1.95, -0.45], serve: [c + o * 1.95, 0.35], way: side === 'in' ? [[0, -1.95]] : T < 0 ? [[0, -1.95], [-4.5, -1.95]] : [[0, -1.95], [0, 1.2], [4.6, 1.2]] }; }
}
const seatName = (n) => SEATS[n].label ?? n;
// ほかのお客さん。at=店員が立つ所、head=吹き出しの位置、table=雑誌を置く所
const GUESTS = [
  { at: [-1.0, -1.95], head: [-1.83, 1.5, -1.41], table: [-1.92, 0.737, -1.02] },
  { at: [0.3, 0.75], head: [1.83, 1.5, 0.51], table: [1.9, 0.737, 0.12] },
  { at: [1.6, 1.8], head: [2.0, 1.45, 2.5], table: [2.45, 0.71, 2.55] },
  { at: [4.3, 2.55], head: [5.6, 1.45, 3.25], table: [5.12, 0.71, 3.2] },
  { at: [5.1, -0.6], head: [6.4, 1.5, -1.51], table: [6.3, 0.728, -1.05] },
  { at: [-4.68, 1.5], head: [-6.55, 1.45, 1.7], table: [-6.05, 0.71, 1.76] },
  { at: [-4.68, -0.8], head: [-6.55, 1.45, -0.8], table: [-6.05, 0.71, -0.74] },
  { at: [-4.68, -3.0], head: [-6.55, 1.45, -3.3], table: [-6.05, 0.71, -3.08] },
];
// 店員の道順（GUESTS の順に回り、カウンターへ戻る）
const HOME = [1.6, -2.4];
const ROUND = [[[0, -2.4]], [[0, -1.95], [0, 0.75]], [[0, 1.75]], [[2.6, 1.75], [3.4, 2.55]], [[5.05, 1.75], [5.05, -0.6]], [[5.05, 1.75], [0, 1.7], [-4.68, 1.65]], [], []];
const BACK = [[-4.68, -2.35], [0, -2.4], HOME];

const issueOf = (i) => ISSUES[i], drinkName = (id) => DRINKS.find(([d]) => d === id)[1], dishNames = () => [FOODS.find(([f]) => f && f === mine.food)?.[1], SWEETS.find(([f]) => f && f === mine.sweet)?.[1]].filter(Boolean);

// ひと押しで机がそろう組み合わせ。だれの机かを一人ずつ思い浮かべて組む（どんな人かは、画面に書かない）。line は写真にのせることば、tint は誌名の段の色
const OUT = Object.fromEntries(GOODS.map((g) => [g.id, false])), set = (drink, food, sweet, out, more = {}) => { const v = {}, on = { ...OUT }; for (const [id, l] of Object.entries(out)) { on[id] = true; if (l !== 1) v[id] = { s: l[0], p: l[1], c: l[2] }; } return { drink, food, sweet, open: false, page: null, lid: false, at: {}, ...on, v, seq: Object.keys(out), ...more }; };
const ware = (d, f = d, w = f) => ({ drink: d, food: f, sweet: w });
const STYLES = {
  glitter: { name: '盛れるまで', line: '盛れるまで、帰らない。', sky: 'sun', tint: ['#f77fb0', '#ffffff', '#8c1d52'], set: set('pinksoda', '', 'berryparfait', { mat: [0, 9, '#f7bfd2'], keitai: [0, 4, '#e0568a'], camera: [1, 3, '#eba3b4'], perfume: [2, 2, '#eba3b4'], lip: [1, 2, '#e0568a'], curler: [3, 0, '#e0568a'], scrunchie: [3, 8, '#d9c3a0'] }) },
  exam: { name: 'あと一問', line: 'あと一問だけ、のつもり。', sky: 'snow', tint: ['#f6ecd4', '#c8293a', ''], set: set('icelatte', '', '', { note: [1, 0, '#3a66a8'], redbook: [1, 0, '#c4232c'], pencase: [0, 9, '#22325c'], watch: [2, 1, '#232327'] }, { page: true }) },
  deadline: { name: 'あと二杯', line: '締切まで、あと二杯。', sky: 'rain', tint: ['#22325c', '#f4c21f', '#0d1530'], set: set('coffee', 'sandwich', '', { laptop: [0, 2, '#232327'], cord: [2, 1, '#e8843a'], mouse: [3, 1, '#232327'], caramel: [1, 0, '#efc846'] }) },
  track: { name: '最後の曲まで', line: '最後の曲まで、席を立たない。', sky: 'dusk', tint: ['#8fc7e8', '#c8293a', '#fff6e2'], set: set('bluesoda', 'hotdog', '', { cd: [1, 7, '#3a66a8'], phones: [1, 1, '#e8843a'], wallet: [2, 9, '#b3262e'], gum: [2, 1, '#e0568a'] }) },
  matinee: { name: '半券の余韻', line: '半券は、まだしまわない。', sky: 'cloud', tint: ['#7a1f2b', '#f6ecd4', '#2c0a10'], set: set('vienna', '', 'montblanc', { ticket: [3, 1, '#f3e3b4'], watch: [4, 0, '#c98a3c'], glasses: [0, 2, '#7a4a2c'], glasscase: [1, 5, '#7a2230'] }) },
  yellow: { name: '黄色だらけ', line: '黄色いものしか、頼んでいない。', sky: 'sun', tint: ['#f4c21f', '#7a1f2b', '#ffffff'], set: set('mix', 'omurice', 'pudding', { mat: [0, 5, '#f7e08a'], mobby: 1, phone: [1, 7, '#efc846'] }) },
};
const BASE = { seat: '窓ぎわ', drink: '', food: '', sweet: '', open: false, ...OUT, v: {}, seq: [], mags: [], top: null, style: '', page: null, lid: false, at: {}, atSeat: '' };
const mine = { ...BASE }; try { Object.assign(mine, JSON.parse(localStorage.getItem('seat1'))); } catch {}
{ // 前の版の保存を読みかえ、使えない値は直す
  if (mine.food === 'cake') Object.assign(mine, { food: '', sweet: 'cake' }); if (!mine.v || typeof mine.v !== 'object') mine.v = {}; if (LAPTOPS[mine.laptopColor] && !mine.v.laptop) mine.v.laptop = { s: 0, p: 0, c: LAPTOPS[mine.laptopColor] }; delete mine.laptopColor; if (!Array.isArray(mine.seq)) mine.seq = []; if (!Array.isArray(mine.mags)) mine.mags = []; mine.mags = mine.mags.filter((i) => ISSUES[i]);
  const has = (list, id) => list.some(([d]) => d === id); if (!SEATS[mine.seat]) mine.seat = BASE.seat; if (!has(DRINKS, mine.drink)) mine.drink = BASE.drink; if (!has(FOODS, mine.food)) mine.food = ''; if (!has(SWEETS, mine.sweet)) mine.sweet = ''; if (typeof mine.page !== 'boolean') mine.page = null; mine.lid = mine.lid === true;
  mine.at = Object.fromEntries(Object.entries(mine.at ?? {}).filter(([k, q]) => (goodOf(k) || ['drink', 'food', 'sweet', 'mags'].includes(k)) && Array.isArray(q) && q.length === 3 && q.every(Number.isFinite)));
}
// 机はいつも、何もない状態から。前に来たときの荷物は控えておいて、バッグの札から出せる（色や形の好みは残る）
const before = GOODS.some((g) => g.id !== 'mat' && mine[g.id]) || mine.mags.length || mine.drink ? structuredClone(mine) : null; Object.assign(mine, { ...BASE, seat: mine.seat, v: mine.v, seq: [], mags: [], at: {} });
// トップで選んだ号・スタイル、共有された席があれば、それで始める（自分の席の記録は、何か選ぶまで上書きしない）
const query = new URLSearchParams(location.search), nowH = new Date().getHours(), wantH = +query.get('h') || (nowH >= 10 && nowH <= 20 ? nowH : 14);
let hourIdx = clamp(Math.round(wantH) - 10, 0, ISSUES.length - 1), invited = false;
if (STYLES[query.get('style')]) Object.assign(mine, structuredClone(STYLES[query.get('style')].set), { style: query.get('style'), mags: [], top: null });
{ const m = (query.get('seat') ?? '').match(/^(\d{1,2})(\d)(\d)(\d)(\d)(\d)(\d)$/)?.slice(1).map(Number), S = Object.keys(SEATS);
  if (m && S[m[0]] && DRINKS[m[1]] && m[2] < 3) { invited = true; Object.assign(mine, { ...OUT, seat: S[m[0]], drink: DRINKS[m[1]][0], food: m[2] === 1 ? 'toast' : '', sweet: m[2] === 2 ? 'cake' : '', laptop: m[3] > 0, v: m[3] ? { laptop: { s: 0, p: 0, c: Object.values(LAPTOPS)[m[3] - 1] ?? LAPTOPS.silver } } : {}, open: !!m[4] && !m[3], note: !!m[5], mobby: !!m[6], seq: [], mags: [], top: null, style: '' }); }
  // 新しい形：2-席-飲みもの-食事-甘いもの-ひらく-器-荷物…（荷物は 番号・形・柄・色）
  const n = (query.get('seat') ?? '').split('-'), num = (x) => (/^[0-9a-z]{1,2}$/.test(x ?? '') ? parseInt(x, 36) : -1), look = (x) => { const q = x?.match(/^([0-9a-z])([0-9a-z])([0-9a-z])([0-9a-f]{6})$/); return q && [parseInt(q[1], 36), { s: parseInt(q[2], 36), p: parseInt(q[3], 36), c: '#' + q[4] }]; };
  if (n[0] === '2' && n.length < 90 && S[num(n[1])] && DRINKS[num(n[2])] && FOODS[num(n[3])] && SWEETS[num(n[4])]) { invited = true; const out = { ...OUT, mat: false }, v = {}, seq = []; const w = look(n[6]); if (w) v.ware = w[1]; for (const x of n.slice(7)) { const q = look(x), g = q && GOODS[q[0]]; if (g && g.id !== 'smoke' && !out[g.id]) { out[g.id] = true; v[g.id] = q[1]; seq.push(g.id); } } Object.assign(mine, { ...out, seat: S[num(n[1])], drink: DRINKS[num(n[2])][0], food: FOODS[num(n[3])][0], sweet: SWEETS[num(n[4])][0], open: n[5] === '1' && !out.laptop, page: n.includes('_o') ? true : n.includes('_c') ? false : null, lid: n.includes('_x'), atSeat: S[num(n[1])], at: Object.fromEntries(n.map((x) => x.match(/^_([0-9a-zDFSM])([0-9a-z]{2})([0-9a-z]{2})([0-9a-z]{2})$/)).filter(Boolean).map(([, k, ...q]) => { const [x, z, r] = q.map((w) => parseInt(w, 36)); return [{ D: 'drink', F: 'food', S: 'sweet', M: 'mags' }[k] ?? GOODS[parseInt(k, 36)]?.id, [x / 1000 - 0.6, z / 1000 - 0.6, r / 206]]; }).filter(([k]) => k)), v, seq, mags: [], top: null, style: '' }); } }
const SPOT = { drink: 'D', food: 'F', sweet: 'S', mags: 'M' }; // 共有リンクの中の、荷物でない物のしるし
const outs = () => { const a = GOODS.filter((g) => mine[g.id]).map((g) => g.id), k = (id) => { const i = mine.seq.indexOf(id); return i < 0 ? -1 : i; }; return a.sort((x, y) => k(x) - k(y)); }; // 出した順
const wareOf = (kind) => { const q = lookOf(mine.v, 'ware'); return mine.v.ware ? q : { s: WARE[kind][0], p: WARE[kind][1], c: WARE[kind][2] }; };
const seatCode = () => { const b = (n) => n.toString(36), at = (list, id) => b(list.findIndex(([d]) => d === id)), t = (i, l) => b(i) + b(l.s) + b(l.p) + l.c.slice(1).toLowerCase(); return ['2', b(Object.keys(SEATS).indexOf(mine.seat)), at(DRINKS, mine.drink || DRINKS[0][0]), at(FOODS, mine.food), at(SWEETS, mine.sweet), +mine.open, mine.v.ware ? t(0, wareOf('drink')) : '0', ...outs().filter((id) => id !== 'smoke').map((id) => t(GOODS.findIndex((g) => g.id === id), lookOf(mine.v, id))), ...(mine.note && mine.page !== null ? [mine.page ? '_o' : '_c'] : []), ...(mine.laptop && mine.lid ? ['_x'] : []), ...(mine.atSeat === mine.seat ? Object.entries(mine.at) : []).filter(([k]) => k !== 'smoke').map(([k, [x, z, r]]) => { const w = (v) => clamp(Math.round(v), 0, 1295).toString(36).padStart(2, '0'); return '_' + (SPOT[k] ?? GOODS.findIndex((g) => g.id === k).toString(36)) + w((x + 0.6) * 1000) + w((z + 0.6) * 1000) + w((((r % 6.2832) + 6.2832) % 6.2832) * 206); })].join('-'); };

// たまに雨の日にする（確認用に ?rain=1 / ?rain=0）
const rainQ = new URLSearchParams(location.search).get('rain'), rain = rainQ ? rainQ === '1' : Math.random() < 0.3, streetFiles = fetchStreet(rain); streetFiles.glb.catch(() => {}); streetFiles.light.catch(() => {});
// 読みこむあいだ、店の中のようすが一行ずつ打たれる
{ const p = $('.loading p'), h = +query.get('h') || (nowH >= 10 && nowH <= 20 ? nowH : 14), L = [`${h}時の店へ、ようこそ。`, '看板に、灯りを入れています。', 'コーヒーを、いれています。', '棚に、今日の号をならべています。', '床を、もう一度みがいています。', 'まもなく、開店です。']; if (!calm) (async () => { for (let i = 0; !$('#stage').classList.contains('ready') && !p.dataset.bad; i = Math.min(i + 1, L.length)) { if (i === L.length) { await new Promise((ok) => setTimeout(ok, 500)); continue; } p.textContent = L[i]; await type(p, { cps: 20, sound: 0.7 }); await new Promise((ok) => setTimeout(ok, 900)); } })(); }
fontsReady().then(() => start({ first: hourIdx + 0.01, date, game: makeGame })).catch((e) => { console.error(e); $('.loading p').dataset.bad = 1; finish($('.loading p')); $('.loading p').textContent = 'お店を開けられませんでした。再読み込みしてください。'; });

async function makeGame(api) {
  const { snap, scene, camera, renderer, stage, staff, fan, walkStaff, drawHour, gl, mirror, inside, setLens, tone, lensWin, lensThumbs, develop } = api, cv = renderer.domElement, reader = createReader(renderer);
  // 焼いた光のない物には、店内の平均の明るさを足す
  const lit = (m) => { if (!m.isMeshStandardMaterial || m.userData.lit) return; m.userData.lit = 1; m.envMapIntensity = 1.1; const was = m.onBeforeCompile, own = m.userData.grain; if (!own) m.customProgramCacheKey = () => 'lit'; m.onBeforeCompile = (q, w) => { was?.call(m, q, w); q.fragmentShader = q.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 wn = inverseTransformDirection(geometryNormal, viewMatrix); irradiance = irradiance * .5 + vec3(1.5, 1.16, .8) * (.7 + .4 * wn.y - .25 * wn.x); }`); }; };
  const litAll = (o) => { o.traverse((m) => m.isMesh && [].concat(m.material).forEach(lit)); return o; };
  clearTables(); // 天板は店のテーブルのまま使う。同じテーブルの席はまとめる
  const tops = new Map(); for (const s of Object.values(SEATS)) { const big = s.top === 0, x = big ? Math.sign(s.table[0]) * 2.55 : s.table[0], z = big ? -0.45 : s.table[2]; tops.set(`${x},${z}`, { x, z, y: s.table[1] - 0.0006, rx: big ? 1.35 : s.top ? s.top[0] / 2 + 0.12 : 0.46, rz: big ? 0.95 : s.top ? s.top[1] / 2 + 0.12 : 0.46 }); }
  const topInfo = cleanTops(inside, [...tops.values()]);

  // 自分の机。+Z が自分の側、+X が右
  const desk = new THREE.Group(), items = {}, cig = litAll(cigarette()); scene.add(desk, cig); cig.visible = false;
  let seat = SEATS[mine.seat], phase = 'desk', t = 0, jobs = [], run = 0, fast = 1, left = 1, served = false, bought = [], mags = [], books = [], pile = {}, stacks = [], lift = null, smoking = null, rounding = false, mobby = null, cam = null;
  const puffs = Array.from({ length: 22 }, () => { const p = puff(); p.userData.age = 9; scene.add(p); return p; }); let puffN = 0;

  // 前から机にある物を、自分の席の分だけ片づける（店の形は1つにつながっているので、机の上に収まる固まりを探して抜く）
  function clearTables() {
    scene.updateMatrixWorld(true); const v = V(0, 0, 0), spots = Object.values(SEATS), on = (x, y, z) => !(Math.hypot(Math.abs(x) - 2.55, z + 0.45) < 0.2) && y > 0.7 && y < 1 && spots.some(({ table: s, top }) => (x - s[0]) ** 2 + (z - s[2]) ** 2 < (top ? 0.52 : 0.36) ** 2) || (y > 0.7 && y < 0.9 && ((Math.abs(x) - 2.55) / 1.28) ** 2 + ((z + 0.45) / 0.86) ** 2 < 1 && Math.hypot(Math.abs(x) - 2.55, z + 0.45) > 0.2) || (Math.abs(x) < 0.45 && Math.abs(z) < 0.45 && y < 1.3); // 通路のまん中に残っている椅子も外す
    scene.traverse((m) => {
      if (!m.isMesh || m.isSkinnedMesh || !m.geometry.index) return; for (let q = m; q; q = q.parent) if (q === staff) return; const P = m.geometry.attributes.position, I = m.geometry.index, inside = new Uint8Array(P.count), key = []; let any = false;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); if (on(v.x, v.y, v.z)) { inside[i] = 1; any = true; } key.push(`${Math.round(v.x * 2e3)},${Math.round(v.y * 2e3)},${Math.round(v.z * 2e3)}`); }
      if (!any) return; const id = new Map(), par = [], find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, w = key.map((k) => { if (!id.has(k)) { id.set(k, par.length); par.push(par.length); } return id.get(k); });
      for (let k = 0; k < I.count; k += 3) { const a = find(w[I.getX(k)]); par[find(w[I.getX(k + 1)])] = a; par[find(w[I.getX(k + 2)])] = a; }
      const stays = new Set(); for (let i = 0; i < P.count; i++) if (!inside[i]) stays.add(find(w[i]));
      const keep = []; for (let k = 0; k < I.count; k += 3) if (stays.has(find(w[I.getX(k)]))) keep.push(I.getX(k), I.getX(k + 1), I.getX(k + 2));
      if (keep.length < I.count) { m.geometry = m.geometry.clone(); m.geometry.setIndex(keep); }
    });
    for (const s of Object.values(SEATS)) { const h = new THREE.Raycaster(V(s.table[0] + 0.03, 1.1, s.table[2] + 0.02), V(0, -1, 0), 0, 0.6).intersectObjects(scene.children, true).find((q) => q.object.isMesh && !q.object.isSkinnedMesh); if (h && h.point.y > 0.66 && h.point.y < 0.78) s.table[1] = h.point.y + 0.0006; }
  }
  // 置く場所。パソコン・雑誌・飲みもの・皿は決まった所、ほかは空いている所をさがす
  const flagOf = (id) => (id === 'note' ? noteOpen() : id === 'laptop' && !!mine.lid); // ノートはひらくか、パソコンは閉じるか
  const noteOpen = () => mine.page ?? (!mine.laptop && !mine.open), PLACES = ['drink', 'food', 'sweet', 'mags'];
  let peek = ''; const zoom = { o: null, k: 0, at: null, r: 0.1, p: 0 }; let spots = {}, magAt = [-0.04, 0.11, 0]; const FREE = ['mobby', 'spread'];
  function setItem(name, obj, act, flat) {
    const old = items[name]; if (old) { old.removeFromParent(); delete items[name]; if (!FREE.includes(name) && old !== obj) old.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); [].concat(m.material).forEach((q) => { if (q.map && !q.map.userData.keep) q.map.dispose(); q.dispose(); }); }); } if (!obj) return;
    litAll(obj); obj.userData.act = act; obj.userData.name = name; if (!obj.userData.shaded) { obj.userData.shaded = 1; obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.removeFromParent(); const b = boundsOf(obj); obj.userData.foot = [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, (b.max.x - b.min.x) / 2, (b.max.z - b.min.z) / 2, b.max.y]; if (!flat) obj.add(contact(obj, ['drink', 'food', 'sweet', 'mobby'].includes(name) || !!goodOf(name)?.round)); } desk.add(obj); items[name] = obj;
  }
  const spot = (name) => { const [x, z, r] = spots[name] ?? [0, 0, 0]; if (items[name]) { items[name].position.set(x, 0, z); items[name].rotation.y = r; } };
  const makeGood = (id) => goodOf(id).make(lookOf(mine.v, id), flagOf(id));
  function setGood(id) {
    if (!mine[id]) return setItem(id, null); if (id === 'mobby') { if (mobby) { if (mobby.userData.tint !== lookOf(mine.v, id).c) tintMobby(mobby, (mobby.userData.tint = lookOf(mine.v, id).c)); if (items.mobby !== mobby || mobby.parent !== desk) setItem(id, mobby, id); } return; }
    const key = JSON.stringify([lookOf(mine.v, id), flagOf(id)]); if (items[id]?.userData.key !== key) { setItem(id, makeGood(id), id, goodOf(id).under); items[id].userData.key = key; }
  }
  // 選んだ内容を机に並べる。置ききれない荷物はバッグに戻し、その名前を返す
  let shut = false, back = false; // 置ききれずノートを閉じたか、動かした物を元の場所に戻したか
  const slideFrom = (o, w) => { delete o.userData.slide; if (w && !still && Math.hypot(w[0] - o.position.x, w[1] - o.position.z) > 0.002) o.userData.slide = [w[0] - o.position.x, w[1] - o.position.z, 1]; };
  function arrange(drop, moved, from) {
    const same = seat === SEATS[mine.seat], was = {}, wasMag = same && (items.spread ?? mags[0]) ? [(items.spread ?? mags[0]).position.x, (items.spread ?? mags[0]).position.z] : null; if (same) for (const n in items) was[n] = [items[n].position.x, items[n].position.z];
    if (seat !== SEATS[mine.seat]) puffs.forEach((p) => (p.userData = {}, p.material.opacity = 0)); seat = SEATS[mine.seat]; desk.position.set(...seat.table); desk.rotation.y = seat.face + Math.PI;
    GOODS.forEach((g) => setGood(g.id)); setItem('drink', served ? makeDrink(mine.drink, wareOf('drink')) : null, 'drink'); setItem('food', mine.food && served ? makeFood(mine.food, wareOf('food')) : null, 'food'); setItem('sweet', mine.sweet && served ? makeSweet(mine.sweet, wareOf('sweet')) : null, 'sweet');
    // まず、あとから雑誌が届いても全部のる量かを確かめる。のらなければノートを閉じ、それでも余る物はバッグへ
    const gone = [], solve = (more) => packDesk({ cord: mine.cord && mine.laptop, seat, open: mine.open && !mine.laptop, laptop: mine.laptop, lid: mine.lid, page: noteOpen(), food: !!mine.food, sweet: !!mine.sweet, goods: outs().filter((id) => !goodOf(id).fixed && (id !== 'mobby' || mobby)).map((id) => ({ ...goodOf(id), foot: items[id].userData.foot })), others: GUESTS.map((g) => g.table), ...more });
    const trim = (more) => { for (;;) { const q = solve(more); if (!q.over.length) return q; if (mine.note && noteOpen()) { mine.page = false; shut = true; setGood('note'); continue; } const out = q.over.filter((n) => goodOf(n)); if (!out.length) return q; for (const id of out) { mine[id] = false; gone.push(id); setItem(id, null); } } };
    shut = false; if (mine.atSeat !== mine.seat) mine.at = {}; trim({}); const has = pileOf().length > 0; let q = solve({ mags: has, at: mine.at, moved }); back = false;
    if (moved) { // 置きたい所がふさがっていたら、ほかの物に少しよけてもらう
      const to = mine.at[moved], off = (p) => (p.over.length ? 9 : Math.hypot(p.spots[moved][0] - to[0], p.spots[moved][1] - to[1])); if (off(q) > 0.04) { const at = { [moved]: to, ...mine.at }, p = solve({ mags: has, at, moved }); if (off(p) < off(q) - 0.02) { q = p; for (const k in at) if (p.spots[k]) at[k] = p.spots[k]; mine.at = at; } }
    }
    if (q.over.length && moved) { back = true; mine.at = { ...mine.at, [moved]: from }; q = solve({ mags: has, at: mine.at }); }
    // 自分で置いた場所のままでは全部のらないとき。動かす物をなるべく少なくする
    if (q.over.length) for (const k of Object.keys(mine.at)) { const at = { ...mine.at }; delete at[k]; const p = solve({ mags: has, at }); if (!p.over.length) { mine.at = at; q = p; break; } }
    if (q.over.length) { mine.at = {}; q = trim({ mags: has }); }
    spots = q.spots; magAt = spots.mags ?? [-0.04, 0.11, 0]; spots.spread = magAt; if (gone.length) save(); cig.visible = !!mine.smoke;
    for (const n of Object.keys(items)) if (n !== 'spread') { spot(n); slideFrom(items[n], was[n]); } items.drink?.userData.level(left);
    if (drop === 'cord' && items.cord) { play('bag'); items.cord.userData.plugIn(); play('plug', { at: 0.5 }); } else if (drop && items[drop]) { items[drop].userData.fall = 0.09; if (phase === 'desk') play('bag', 0.8); play(stuff(drop), { at: 0.15 }); }
    layMags(); for (const o of [items.spread, ...mags]) if (o) slideFrom(o, wasMag && [wasMag[0] + o.position.x - magAt[0], wasMag[1] + o.position.z - magAt[1]]); return gone.map((id) => goodOf(id).name);
  }
  // 机の上の号。出すのは、自分で選んだ号と、店でもらった号だけ。写真では、いちばん上の号を表紙の号にそろえる
  const pileOf = () => { const a = phase === 'desk' ? [...mine.mags, ...bought.filter((i) => !mine.mags.includes(i))] : [...books], up = a.lastIndexOf(mine.top); if (up >= 0) a.push(...a.splice(up, 1)); if (cam && a.length) { a.pop(); return [...a.filter((i) => i !== cam.issue), cam.issue]; } return a; };
  function layMags() {
    mags.forEach((m) => m.removeFromParent()); mags = []; const a = pileOf(), open = mine.open && !mine.laptop && a.length; setItem('spread', open ? spreadOf(a.pop()) : null, 'mags'); if (open) spot('spread');
    for (const i of a) addMag(i, false); if (items.spread) items.spread.userData.y = mags.length * 0.0066;
  }
  const spreads = new Map(), spreadOf = (i) => { if (!spreads.has(i)) { const p = pagesFor(issueOf(i), date); spreads.set(i, makeSpread(p[1], p[2])); } return spreads.get(i); };
  makeMobby(gl).then((m) => { mobby = m; tintMobby(m, (m.userData.tint = lookOf(mine.v, 'mobby').c)); pics.set('mobby', makeThumb(renderer, scene.environment, m, { yaw: 0.2, pitch: 0.2 })); bag.replacePic('mobby', pics.get('mobby')); if (phase !== 'read') { arrange('mobby'); if (['door', 'enter', 'walk'].includes(phase)) desk.visible = cig.visible = false; } });

  // 雑誌。自分の机では手前向きに、1冊ずつ積み重なる
  const covers = new Map(), coverTex = (i) => { if (!covers.has(i)) { const c = document.createElement('canvas'); c.width = 420; c.height = 594; drawCover(c.getContext('2d'), 420, 594, issueOf(i), { name: MAGAZINE.name, date }); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; covers.set(i, tx); } return covers.get(i); };
  const book = (i) => { const side = new THREE.MeshBasicMaterial({ color: 0x9d978c }); return new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.006, 0.297), [side, side, new THREE.MeshBasicMaterial({ map: coverTex(i), color: 0xa8a298 }), side, side, side]); };
  function addMag(i, fall = true) { const m = book(i), n = mags.length, [x, z, r] = magAt; if (!n) m.add(contact(m)); m.position.set(x + Math.sin(n * 7) * 0.008, 0.0032 + n * 0.0066, z + Math.cos(n * 5) * 0.008); m.rotation.y = r + 0.07 + Math.sin(n * 3) * 0.1; m.userData.act = 'mags'; if (fall) play('drop', { at: 0.2 }); m.userData.fall = fall ? 0.2 : 0; m.userData.y = m.position.y; desk.add(m); mags.push(m); return m; }
  function put(table, i, key) { const n = (pile[key] = (pile[key] ?? 0) + 1), m = book(i), y = table[1] + 0.003 + (n - 1) * 0.0068; m.position.set(table[0] + Math.sin(n * 7 + table[0]) * 0.012, y + 0.25, table[2] + Math.cos(n * 5 + table[2]) * 0.012); m.rotation.y = Math.sin(n * 3 + table[2] * 2) * 0.3 + (table[0] < 0 ? -Math.PI / 2 : Math.PI / 2); m.userData.y = y; scene.add(m); stacks.push(m); play('drop', { ...heard(table[0], table[2], 1.2), at: 0.22 }); }

  /* ---- 席を整える画面 ---- */
  const save = () => { try { localStorage.setItem('seat1', JSON.stringify(mine)); } catch {} };
  // 荷物の素材ごとの音
  const STUFF = { note: 'drop', redbook: 'drop', campus: 'drop', mags: 'drop', ticket: 'rustle', smoke: 'rustle', candy: 'rustle', caramel: 'rustle', gum: 'rustle', pencase: 'soft', wallet: 'soft', hankie: 'soft', mat: 'soft', scrunchie: 'soft', mobby: 'soft', curler: 'soft', phones: 'hard', laptop: 'hard', camera: 'hard', phone: 'hard', ears: 'hard', keitai: 'hard', cd: 'hard', mouse: 'hard', glasscase: 'hard', lighter: 'metal', lip: 'metal', clip: 'metal', watch: 'metal', glasses: 'metal', perfume: 'bottle', food: 'plate', sweet: 'plate' }, stuff = (n) => (n === 'drink' ? (items.drink?.userData.hot ? 'cup' : 'glass') : STUFF[n] ?? 'hard');
  // その場所から聞こえるように。遠いほど小さくこもり、向きで左右に寄る
  const heard = (x, z, k = 1) => { const dx = x - camP.x, dz = z - camP.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - yaw; return { k: k / (1 + d * 0.32), pan: d < 0.3 ? 0 : -Math.sin(a) * 0.75, far: clamp(d / 10, 0, 1) }; };
  function choose(patch, drop) { if (Object.values(patch).includes(false)) play('bag'); if (patch.cord) patch.laptop = true; if (patch.open) patch.laptop = false; if (patch.laptop) patch.open = false; if (patch.laptop === false) patch.cord = false; Object.assign(mine, { style: '' }, patch); for (const k in patch) if (!patch[k] && mine.at[k]) { mine.at = { ...mine.at }; delete mine.at[k]; } const over = arrange(drop); save(); options(drop); return over.length ? `机がいっぱいなので、${over.join('と')}はバッグに戻しました。大テーブルなら、もっと置けます。` : shut ? '机がいっぱいなので、ノートは閉じて置きました。' : ''; }
  const chip = (text, on, act, color) => { const b = el('button', { type: 'button', textContent: text, onclick: act }); b.setAttribute('aria-pressed', on); if (color) { b.classList.add('dot'); b.style.setProperty('--c', color); } return b; };
  // バッグの中身。絵は、机に置く3Dの物をそのまま描く
  const pics = new Map(), pic = (id, make, view) => { if (!pics.has(id)) pics.set(id, makeThumb(renderer, scene.environment, make(), view)); return pics.get(id); };
  const thumb = (id) => pic(id, id === 'mobby' ? () => new THREE.Mesh(new THREE.SphereGeometry(0.03), new THREE.MeshStandardMaterial({ color: 0xe0a52c })) : () => goodOf(id).make(lookOf(mine.v, id), false), { pitch: 0.55, yaw: 0.5, ...goodOf(id).view });
  const dish = (kind, id) => pic(kind + id, () => ({ drink: makeDrink, food: makeFood, sweet: makeSweet })[kind](id, wareOf(kind)), { size: 180, pitch: kind === 'drink' ? 0.6 : id.includes('parfait') ? 0.35 : 0.75 });
  const repic = (id) => { pics.delete(id); if (id === 'mobby') { if (!mobby) return; const at = mobby.parent; pics.set(id, makeThumb(renderer, scene.environment, mobby, { yaw: 0.2, pitch: 0.2 })); at?.add(mobby); } bag.replacePic(id, thumb(id)); };
  const patPics = new Map(), patternPic = (i, c, paper) => { const k = i + c + !!paper, q = el('canvas', { width: 52, height: 52 }), g = q.getContext('2d'); if (paper && !i) { g.fillStyle = c; g.fillRect(0, 0, 52, 52); g.strokeStyle = '#7a2230'; g.lineWidth = 3; g.strokeRect(9, 9, 34, 34); } else { if (!patPics.has(k)) { const big = el('canvas', { width: 128, height: 128 }); drawPattern(big.getContext('2d'), 128, paper ? i - 1 : i, c); if (patPics.size > 300) patPics.clear(); patPics.set(k, big); } g.drawImage(patPics.get(k), 0, 0, 80, 80, 0, 0, 52, 52); } return q; };
  const latest = () => hourIdx, keep = (patch) => choose({ style: mine.style, ...patch }), bagCover = new Map();
  // 机の上の、その物を置く場所（画面の中の位置）
  const point = (id) => { const [x, z] = typeof id === 'number' && pileOf().length ? magAt : [0, 0.05], q = desk.localToWorld(V(x, 0.05, z)).project(camera); return [((q.x + 1) / 2) * stage.clientWidth, ((1 - q.y) / 2) * stage.clientHeight]; };
  const bag = createBag({
    root: $('#desk'), stage, mine, issues: ISSUES, latest, thumb, point, styles: STYLES, menu: [['drink', '飲みもの', DRINKS], ['food', '食事', FOODS], ['sweet', '甘いもの', SWEETS]], dish, patternPic, patterns: goodOf('hankie').p[1], look: (id) => (id === 'ware' ? wareOf('drink') : lookOf(mine.v, id)), seat: () => seatName(mine.seat), standUp: () => standUp(),
goods: GOODS,
    cover: (i) => { if (!bagCover.has(i)) { const c = el('canvas', { width: 210, height: 297 }); drawCover(c.getContext('2d'), 210, 297, issueOf(i), { name: MAGAZINE.name }); bagCover.set(i, c); } return bagCover.get(i); },
    full: () => mine.mags.length >= 3, top: () => pileOf().at(-1), setTop: (i) => keep({ top: i }), pile: () => pileOf(), before, again() { const { seat: _, ...b } = structuredClone(before); choose({ ...b, style: b.style ?? '' }); GOODS.forEach((g) => mine.v[g.id] && repic(g.id)); },
    put(id, on) { if (typeof id !== 'number') { const rest = mine.seq.filter((x) => x !== id); return choose({ [id]: on, seq: on ? [...rest, id] : rest }, on ? id : undefined); } const rest = mine.mags.filter((x) => x !== id); keep(on ? { mags: [...rest, id], top: id } : { mags: rest, top: mine.top === id ? null : mine.top }); if (on) (items.spread ?? mags.at(-1)).userData.fall = 0.09; },
    setLook(id, patch, live) { mine.v = { ...mine.v, [id]: { ...(id === 'ware' ? wareOf('drink') : lookOf(mine.v, id)), ...patch } }; if (id === 'ware') { for (const k of [...pics.keys()]) if (/^(drink|food|sweet)/.test(k)) pics.delete(k); return keep({}); } const no = keep({}); repic(id); void live; return no; },
    setOpen: (b) => choose({ open: b }, 'spread'), noteOpen: () => noteOpen(), setLid, setPage: (b) => { play('page'); return choose(b && mine.open && SEATS[mine.seat].top !== 0 ? { page: b, open: false } : { page: b }); }, order: (patch) => choose(patch, Object.keys(patch)[0]), setStyle(id) { vibe = STYLES[id]; choose({ ...structuredClone(STYLES[id].set), style: id }); GOODS.forEach((g) => mine.v[g.id] && repic(g.id)); },
  });
  const options = () => bag.draw();
  const repaintBag = () => bagCover.forEach((c, i) => drawCover(c.getContext('2d'), 210, 297, issueOf(i), { name: MAGAZINE.name })); repaintBag();
  // 机の物を押したとき。荷物はしまい、雑誌はひらき、飲みものと食べものはメニューをひらく
  function setLid(b) { if (b) play('soft'); else for (let i = 0; i < 5; i++) play('click', { k: 0.35, at: 0.7 + i * 0.11 + Math.random() * 0.05, rate: 1.25 }); const no = choose({ lid: b }); if (!still) items.laptop?.userData.swing(); return no; }
  function touchDesk(what) { if (goodOf(what)) bag.touch(what); else if (what === 'mags') choose({ open: !mine.open }, 'spread'); }
  function decorate() { run++; jobs = []; rounding = false; moving.clear(); phase = 'desk'; desk.visible = true; if (!served) { left = 1; pile = {}; stacks.forEach((m) => m.removeFromParent()); stacks = []; } lift = smoking = null; says.forEach((s) => s.d.remove()); says.clear(); reader.close(); panel(''); staff.position.set(HOME[0], 0, HOME[1]); fan.visible = tray.visible = false; away = Promise.resolve(); arrange(); home(); options(); $('#desk').hidden = false; $('#shoot').hidden = !served; bag.openMenu(false); icon($('#go'), served ? 'yes' : 'bell', served ? '準備できた' : '店員を呼んで注文する'); drawHour(hourIdx); clock(); }
  $('#go').onclick = () => (served ? settle() : enter()); $('#shoot').onclick = openCamera; icon($('#shoot'), 'camera', '席の写真を撮る');
  // 注文したあとに荷物を整えなおしたら、そのまま席に戻る
  function settle() { run++; $('#desk').hidden = true; phase = 'ready'; books = [...mine.mags, ...bought.filter((i) => !mine.mags.includes(i))]; arrange(); home(); clock(); ready(); }

  /* ---- 吹き出しと案内 ---- */
  const says = new Set(), moving = new Set();
  function say(at, text, sec = 2.2, who = '') { const d = el('div', { className: 'say ' + who, textContent: text }); d.hidden = true; stage.append(d); says.add({ d, at: typeof at === 'function' ? at : () => at, left: Math.max(sec, text.length / 22 + 1.1) }); type(d, { cps: 24, sound: who === 'me' ? 0.45 : 0.75 }); }
  const MARK = { 雑誌を読む: 'book', 席の写真を撮る: 'camera', 飲む: 'drink', 近くで見る: 'look', 机の眺めに戻る: 'back', おかわりする: 'refill', タバコを吸う: 'smoke', 次の正時まで過ごす: 'clock', 試し読みページへ: 'page', 席を整えなおす: 'bag', この号をもらう: 'take', 今回はやめる: 'no', 前のページ: 'prev', 次のページ: 'next', 読むのをやめる: 'no', 戻る: 'back', ほかにできること: 'more' };
  const coverMark = (label) => { const c = bag.cover(ISSUES.findIndex((q) => `${q.h}時号` === label)); return c; };
  function panel(text, buttons = [], title = '') {
    const p = $('#panel'); p.hidden = !text; p.classList.toggle('reading', reader.open); if (!text) return;
    const words = el('p', { textContent: text }), fresh = panel.last !== text; panel.last = text; p.replaceChildren(...(title ? [el('b', { textContent: title })] : []), words, el('div', {}, ...buttons.map(([label, fn, sub]) => icon(el('button', { type: 'button', className: sub ? 'sub' : '', onclick: fn }), MARK[label] ?? coverMark(label), label)))); if (fresh && !reader.open) type(words, { cps: 38, grow: 0.01, sound: 0.4 }); words.onclick = () => finish(words);
  }
  const clock = () => { const h = issueOf(hourIdx).h; if (clockAt.h !== h) { clockAt.h = h; for (const id of ['phone', 'keitai']) { const o = items[id]; if (!o) continue; const n = makeGood(id); litAll(n); o.remove(...o.children.filter((x) => !x.userData.shade)); o.add(...n.children); } } $('#clock').textContent = `${issueOf(hourIdx).h}:00`; $('#have').textContent = phase !== 'desk' && books.length ? `机の上に ${books.length}冊` : ''; };
  const wait = (sec) => new Promise((done) => jobs.push({ sec, done }));
  const walk = (path, speed) => new Promise((done) => jobs.push({ pts: path.map(([x, z]) => V(x, 0, z)), speed, done }));
  const staffWalk = async (path) => { moving.add(1); await walk(path, 1.9); moving.delete(1); };
  const face = (to, dt) => { let d = Math.atan2(to.x - staff.position.x, to.z - staff.position.z) - staff.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); staff.rotation.y += d * (1 - Math.exp(-dt * 9)); };
  const staffHead = () => staff.position.clone().setY(1.8), me = () => V(camP.x, 0, camP.z), mouth = () => camera.position.clone().add(V(0, -0.16, -0.55).applyQuaternion(camera.quaternion));

  /* ---- 店の前から、席につくまで ---- */
  const front = await makeStreet({ files: streetFiles, gl, renderer, issue: issueOf(hourIdx), name: MAGAZINE.name, date, floor: mirror, still, inside, small: innerWidth < 760 }), seatMarks = makeMarks(SEATS), friend = invited ? mine.seat : ''; scene.add(front.group, front.leaf, seatMarks.group);
  const tag = el('div', { className: 'say seat' }); tag.hidden = true; stage.append(tag);
  let shutYet = true, tread = 0.2, side = 1, tagSeat = '', steps = [], goal = null, hot = '', bob = 0, turnTo = null; const afoot = () => phase === 'door' || phase === 'enter' || phase === 'walk';
  function outside() { phase = 'door'; camP.set(0.1, 1.55, 14.6); yaw = wantYaw = Math.PI; pitch = wantPitch = 0.15; $('#desk').hidden = true; arrange(); desk.visible = cig.visible = false; seatMarks.group.visible = false; staff.position.set(HOME[0], 0, HOME[1]); fan.visible = tray.visible = false; away = Promise.resolve(); drawHour(hourIdx); clock(); panel(rain ? '外は雨です。ドアを押して、雨宿りにどうぞ。' : 'ドアを押して、お入りください。'); }
  async function openDoor() {
    if (phase !== 'door') return; const id = ++run; phase = 'enter'; panel(''); play('latch'); shutYet = false; wantYaw = near(yaw, Math.PI); wantPitch = -0.02; steps = [[0, 3.2]]; await new Promise((ok) => (goal = ok)); if (id !== run) return; look(); if (friend) { lookAt(V(SEATS[friend].eye[0], 1.1, SEATS[friend].eye[2])); wantPitch = clamp(wantPitch, -0.2, 0); }
    say(staffHead, 'いらっしゃいませ。お好きなお席へどうぞ', 4.5);
  }
  function look() { phase = 'walk'; goal = turnTo = null; steps = []; hot = ''; desk.visible = cig.visible = false; seatMarks.group.visible = true; panel(friend ? '友だちの席にしるしがあります。座りたい椅子を押してください。' : '丸いしるしの椅子を押すと、座れます。なぞると見まわせます。'); }
  function standUp() { run++; if (!sofa()) play('chair', 0.9); play('sit', { k: 0.5, at: 0.1 }); $('#desk').hidden = true; camP.y = 1.5; const [x, z] = seat.stand; look(); wantPitch = -0.3; steps = [[x, z]]; }
  const sofa = () => /ソファ|ボックス/.test(mine.seat);
  async function sitAt(name) {
    const s = SEATS[name], id = ++run; hot = name; steps = [...route([camP.x, camP.z], s.stand)]; turnTo = V(s.eye[0], 0.6, s.eye[2]); panel(''); if (steps.length) await new Promise((ok) => (goal = ok)); if (id !== run) return;
    mine.seat = name; save(); seat = s; phase = 'sit'; tag.hidden = true; seatMarks.group.visible = false; home(); if (!sofa()) play('chair'); play('sit', { at: sofa() ? 0.3 : 0.62 }); if (!sofa()) play('chair', { k: 0.45, at: 1.12, rate: 1.12 }); await wait(1.5); if (id === run && !served) play('zip'); if (id === run) decorate();
  }
  const seatRay = (e) => { aimRay(e); return ray.intersectObjects(seatMarks.marks.map((m) => m.box))[0]?.object.userData.seat ?? ''; };
  // 外ではドア、店内では椅子か床を押す
  function press(e) {
    if (phase === 'door') { aimRay(e); if (ray.intersectObjects([front.door])[0]) openDoor(); return; }
    if (phase !== 'walk') return; const name = seatRay(e); if (name) return void sitAt(name);
    const d = ray.ray.direction, o = ray.ray.origin; if (d.y > -0.03) return; const k = Math.min(-o.y / d.y, 9); run++; goal = turnTo = null; hot = ''; steps = route([camP.x, camP.z], [o.x + d.x * k, o.z + d.z * k]); if (steps.length) turnTo = V(o.x + d.x * k * 1.6, 1.35, o.z + d.z * k * 1.6);
  }
  function stroll(dt) {
    if (phase === 'enter' && camP.z < 8.2 && front.leaf.rotation.y < 1.75) { if (!front.leaf.rotation.y) { play('creak'); play('doorbell', { at: 0.22 }); } front.leaf.rotation.y = Math.min(1.75, front.leaf.rotation.y + dt * 1.7); }
    if (phase === 'enter' && camP.z < 3.9 && !shutYet) { shutYet = true; play('shut', { k: 0.8, far: 0.2 }); play('doorbell', { k: 0.3, at: 0.05 }); }
    let go = (still ? 40 : phase === 'enter' ? (camP.z > 7 ? 3 : 1.9) : 2.3) * dt; const moving = steps.length > 0;
    while (go > 0 && steps.length) { const [x, z] = steps[0], dx = x - camP.x, dz = z - camP.z, d = Math.hypot(dx, dz); if (d <= go) { camP.x = x; camP.z = z; go -= d; steps.shift(); } else { camP.x += (dx / d) * go; camP.z += (dz / d) * go; go = 0; } }
    bob += moving ? dt * 8.5 : 0; if (!moving) tread = 0.2; else if ((tread += dt) > (phase === 'enter' && camP.z > 7 ? 0.42 : 0.5)) { tread = 0; play(camP.z > 5.1 ? (rain ? 'puddle' : 'stone') : 'wood', { k: 0.85 + Math.random() * 0.3, pan: (side = -side) * 0.12 }); } camP.y += (1.55 + (moving && !still ? Math.sin(bob) * 0.012 : 0) - camP.y) * (1 - Math.exp(-dt * 8));
    if (turnTo) { const p = steps.length > 1 ? V(steps[0][0], 1.3, steps[0][1]) : turnTo; if (Math.hypot(p.x - camP.x, p.z - camP.z) > 0.4) { lookAt(p); wantPitch = clamp(wantPitch, -0.45, 0.1); } }
    if (moving && !steps.length) { turnTo = null; const ok = goal; goal = null; ok?.(); }
    front.group.visible = camP.z > 4.55; front.update(dt, camP); front.leaf.visible = phase !== 'walk'; seatMarks.update(t, hot);
    // 指した席か、いちばん近い席の名前を出す
    let name = hot; if (phase === 'walk' && !name) { let best = 3.6; for (const m of seatMarks.marks) { const s = SEATS[m.name], d = Math.hypot(s.eye[0] - camP.x, s.eye[2] - camP.z), p = V(s.eye[0], 1, s.eye[2]).project(camera); if (d < best && p.z < 1 && Math.abs(p.x) < 0.8) { best = d; name = m.name; } } if (!name) name = friend; }
    tag.hidden = phase !== 'walk' || !name; if (!tag.hidden) { const s = SEATS[name], p = V(s.eye[0], 1.2, s.eye[2]).project(camera); tag.hidden = p.z > 1 || Math.abs(p.x) > 1; tag.textContent = name === friend ? `友だちの席（${seatName(name)}）` : seatName(name); tagSeat = name; tag.style.transform = `translate(${clamp(((p.x + 1) / 2) * stage.clientWidth, tag.offsetWidth / 2 + 8, stage.clientWidth - tag.offsetWidth / 2 - 8)}px,${((1 - p.y) / 2) * stage.clientHeight}px) translate(-50%,-100%)`; }
  }

  /* ---- 店での流れ ---- */
  // 店員のお盆。飲みもの・食べもの・刷りたての号をのせて運ぶ
  const tray = litAll(makeTray()); let load = {}, away = Promise.resolve(); tray.position.set(0, 1.042, 0.42); tray.visible = false; staff.add(tray);
  function carry(what = {}) {
    Object.values(load).forEach((o) => o.removeFromParent()); load = {};
    const add = (k, o, x, z) => { litAll(o); o.add(contact(o, true)); o.position.set(x, 0.0085, z); tray.add(o); load[k] = o; };
    if (what.drink) add('drink', makeDrink(mine.drink, wareOf('drink')), what.food || what.sweet || what.mags ? 0.125 : 0, what.food || what.sweet ? 0.08 : 0);
    if (what.food) add('food', makeFood(mine.food, wareOf('food')), 0.12, -0.075); if (what.sweet) add('sweet', makeSweet(mine.sweet, wareOf('sweet')), what.food ? -0.105 : 0.12, what.food ? 0 : -0.075);
    if (what.mags && !(what.food && what.sweet)) { const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const b = book(hourIdx); b.position.set(Math.sin(k * 7) * 0.003, 0.003 + k * 0.0066, Math.cos(k * 5) * 0.003); g.add(b); } add('mags', g, -0.105, 0); }
    tray.visible = true;
  }
  // お盆から机へ、すっと移す
  function handOver(...names) {
    staff.updateMatrixWorld(true); desk.updateMatrixWorld(true); const from = Object.fromEntries(names.filter((n) => load[n]).map((n) => [n, desk.worldToLocal(load[n].getWorldPosition(V(0, 0, 0)))]));
    served = true; arrange(); for (const n in from) { load[n].removeFromParent(); delete load[n]; const o = items[n]; if (!o) continue; delete o.userData.slide; o.userData.fly = { t: 0, p: from[n], to: o.position.clone() }; o.position.copy(from[n]); o.children.forEach((c) => c.userData.shade && (c.visible = false)); }
  }
  async function enter() {
    play('bell'); const id = ++run, on = () => id === run; phase = 'seat'; $('#desk').hidden = true; left = 1; books = [...mine.mags]; bought = []; arrange(); home(); clock(); fan.visible = tray.visible = false; panel('');
    say(mouth, 'すみません', 1.6, 'me'); await wait(1); await staffWalk([[0, -2.4], ...seat.way, seat.serve]); await wait(0.5); if (!on()) return;
    say(staffHead, 'ご注文はお決まりですか？', 3.5); watch(); await wait(1.3); if (!on()) return;
    await new Promise((ok) => bag.openMenu(true, ok)); if (!on()) return;
    const eat = dishNames(); say(mouth, `${[drinkName(mine.drink), ...eat].join('と、')}をください`, 2.2, 'me'); await wait(1.7); if (!on()) return; play('pencil', heard(staff.position.x, staff.position.z, 1.6));
    say(staffHead, 'かしこまりました。少しお待ちください', 2.6); await wait(1.8); if (!on()) return;
    home(); ready(); await staffWalk([...[...seat.way].reverse(), [0, -2.4], HOME]); await wait(6); if (!on()) return; // カウンターで用意する時間
    carry({ drink: true, food: !!mine.food, sweet: !!mine.sweet, mags: true }); await staffWalk([[0, -2.4], ...seat.way, seat.serve]); while (on() && (cam || reader.open)) await wait(0.3); await wait(0.5); if (!on()) return;
    phase = 'seat'; picking = false; panel(''); say(staffHead, `お待たせしました。${drinkName(mine.drink)}です`, 2.8); watch(); await wait(1.4); if (!on()) return;
    handOver('drink', 'food', 'sweet'); home(); await wait(0.7); if (!on()) return; for (const n of ['drink', 'food', 'sweet'].filter((n) => items[n])) { peek = n; await wait(3.6); if (!on()) return; if (!peek) break; } peek = ''; await wait(0.9); if (on()) offer(id); // 届いたものを、しばらく近くで眺める
  }
  function offer(id) {
    const it = issueOf(hourIdx); tray.visible = false; fan.visible = true; watch(); say(staffHead, `${it.h}時号、できました。いかがですか？`, 5);
    const answer = async (yes) => {
      if (id !== run) return; panel('');
      if (yes) { say(mouth, 'ください', 1.5, 'me'); await wait(0.7); if (id !== run) return; const had = books.includes(hourIdx); if (!had) books.push(hourIdx); bought.push(hourIdx); if (had) play('drop'); else { const open = mine.open && !mine.laptop; arrange(open ? 'spread' : undefined); if (!open && mags.length) { const m = mags.at(-1); delete m.userData.slide; m.userData.fall = 0.2; play('drop', { at: 0.2 }); } } clock(); home(); say(staffHead, 'ありがとうございます', 1.8); } else say(mouth, '今回はいいです', 1.5, 'me');
      await wait(1.3); if (id === run) round(id);
    };
    panel(`『${it.topic.join('')}』 一冊${MAGAZINE.price}円。（店内の体験なので、お金はかかりません）`, [['この号をもらう', () => answer(true)], ['今回はやめる', () => answer(false), true]], `${it.h}時号のご案内`);
  }
  // 店員がほかの席を回り、全員が買う。待たずに、読んだり飲んだりできる
  async function round(id) {
    const it = issueOf(hourIdx); rounding = true; home(); ready();
    await staffWalk([...seat.way].reverse()); if (id !== run) return;
    for (let k = 0; k < GUESTS.length; k++) {
      const g = GUESTS[k]; await staffWalk([...ROUND[k], g.at]); if (id !== run) return; const at = V(g.head[0], 0, g.head[2]); staff.rotation.y = Math.atan2(at.x - staff.position.x, at.z - staff.position.z);
      say(staffHead, `${it.h}時号はいかがですか`, 1.5); await wait(0.7); if (id !== run) return;
      say(V(...g.head), ['ください！', '一冊お願いします', '私も！', 'いただきます'][k % 4], 1.8, 'me'); await wait(0.6); if (id !== run) return; put(g.table, hourIdx, k); await wait(0.5); if (id !== run) return;
    }
    fan.visible = tray.visible = false; await staffWalk(BACK); if (id !== run) return; rounding = false; if (follow) home(); if (phase === 'ready' && !picking) ready();
  }
  let picking = false, stepAt = -2;
  function ready(more) {
    phase = 'ready'; picking = false; const it = issueOf(hourIdx), list = [];
    if (books.length) list.push(['雑誌を読む', chooseBook]);
    list.push(['席の写真を撮る', openCamera]);
    if (!served) return panel(`${drinkName(mine.drink)}を用意しています。`, list);
    const see = ['drink', 'food', 'sweet', ...GOODS.map((g) => g.id)].filter((n) => items[n]); const rest = [[peek ? '机の眺めに戻る' : '近くで見る', () => { peek = peek ? '' : see[0]; home(); ready(); }, true]];
    if (left > 0.05) list.push(['飲む', drink, true]); else if (!rounding) list.push(['おかわりする', refill, true]);
    if (mine.smoke) rest.push(['タバコを吸う', smoke, true]);
    if (!rounding && hourIdx < ISSUES.length - 1) list.push(['次の正時まで過ごす', nextHour, true]);
    rest.push(['席を整えなおす', decorate, true], ['戻る', () => ready(), true]); if (peek) list.unshift(rest[0]); else list.push(['ほかにできること', () => ready(true), true]);
    if (more === true) return panel('机の物は、なぞると好きな場所に動かせます。', rest, 'ほかにできること');
    panel(rounding ? '店員がほかの席も回っています。みんな手に取っています。' : hourIdx < ISSUES.length - 1 ? '店じゅうの机に、同じ号が届きました。' : '今日の最終号です。店じゅうの机に、同じ号が届きました。', list, `${it.h}時号`);
  }
  async function nextHour() {
    const id = run; phase = 'seat'; hourIdx++; panel('時計が進みます。次の号ができるまで…'); home(); drink(); for (let k = 1; k <= 12 && id === run; k++) { await wait(0.3); $('#clock').textContent = k < 12 ? `${issueOf(hourIdx - 1).h}:${String(k * 5).padStart(2, '0')}` : `${issueOf(hourIdx).h}:00`; play(k < 12 ? 'tick' : 'chime'); } await away; if (id !== run) return; drawHour(hourIdx); clock();
    fan.visible = true; await staffWalk([[0, -2.4], ...seat.way, seat.serve]); if (id === run) offer(id);
  }
  function chooseBook() { const list = [...new Set(books)]; if (list.length === 1) return read(list[0]); picking = true; panel('どれを読みますか？', [...list.map((i) => [`${issueOf(i).h}時号`, () => read(i)]), ['戻る', ready, true]], '机の上の雑誌'); }
  function read(i) { play('slide'); phase = 'read'; says.forEach((s) => s.d.remove()); says.clear(); home(); reader.start(pagesFor(issueOf(i), date)); panel('ページをつまんで引くか、左右を押すとめくれます。', [['前のページ', () => reader.prev(), true], ['次のページ', () => reader.next()], ['読むのをやめる', stopReading, true]]); }
  function stopReading() { play('drop', 0.7); reader.close(); ready(); }

  /* ---- 席の写真。画面の枠に写ったとおりに撮れる ---- */
  const frame = $('#frame'), fg = frame.getContext('2d'), box = $('#camera'), shot = $('#shot'); let blobUrl = '';
  // 机を中心に、回る角度 a・離れ d・高さ up で構える。席ごとに、うしろがきれいに写る角度を選ぶ
  const tune = { d: 0.74, up: 0.42, pitch: -0.47 };
  const ANGLES = {
    room: ['店内ごし', 43, () => ({ a: Math.PI + seat.cam, ...tune, d: seat.d ?? tune.d })],
    hand: ['手もと', 42, () => ({ a: 0, d: 0.6, up: 0.55, pitch: -0.74 })],
    top: ['真上', 40, () => ({ a: 0, d: 0.03, up: 0.98, pitch: -1.54 })],
  };
  const lineOf = () => STYLES[mine.style]?.line ?? (served ? `${seatName(mine.seat)}で、${drinkName(mine.drink)}と。` : `${seatName(mine.seat)}で、一冊。`);
  const caption = () => [seatName(mine.seat), served && drinkName(mine.drink), ...(served ? dishNames() : [])].filter(Boolean).join('・');
  // 店の外観。選んだ天気の写真に、机の写真と同じフィルターをかける
  const skyImg = {}; let sky = [STYLES[query.get('style')]?.sky, localStorage.getItem('sky1')].find((v) => SKIES.some(([k]) => k === v)) ?? (rain ? 'rain' : 'sun'), dev = {};
  const skyWait = {}, loadSky = (k) => (skyWait[k] ??= (() => { const im = (skyImg[k] = new Image()); im.src = `assets/sky/${k}.webp`; return im.decode().then(() => { im.ok = true; if (cam && sky === k) redraw(); }, () => { delete skyWait[k]; }); })());
  const frontPic = () => { const im = skyImg[sky]; if (!im?.ok) return null; const key = sky + lensId; if (dev.key !== key) dev = { key, c: lensId ? develop(im, im.naturalWidth, im.naturalHeight, lensId) : im }; return dev.c; };
  const redraw = () => drawPhotoCover(fg, cam.f, cover());
  // 誌名の段の色。選ばなければ号の色。地だけ選んだときは、文字と影を読みやすい色に合わせる
  const tint = (() => { try { const v = JSON.parse(localStorage.getItem('tint1')) || {}; return Object.fromEntries(['bg', 'ink', 'under'].filter((k) => v[k] === '' && k === 'under' || /^#[0-9a-f]{6}$/i.test(v[k])).map((k) => [k, v[k]])); } catch { return {}; } })();
  const lum = (h) => [1, 3, 5].reduce((s, i, k) => s + (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2 * [0.21, 0.72, 0.07][k], 0);
  let vibe = STYLES[query.get('style')]; // えらんだ組み合わせの色。号の色のかわりに使う
  const coverColors = () => { const c = vibe?.tint ?? issueOf(cam.issue).c, bg = tint.bg ?? c[0], light = lum(bg) > 0.22, ink = tint.ink ?? (tint.bg ? (light ? '#2b1220' : '#fff6e2') : c[1]), dim = '#' + [1, 3, 5].map((i) => Math.round(parseInt(bg.slice(i, i + 2), 16) * 0.5).toString(16).padStart(2, '0')).join(''); return [bg, ink, tint.under ?? (tint.bg || tint.ink ? (lum(ink) < 0.22 ? '#ffffff' : dim) : c[2])]; };
  const TINTS = { bg: ['背景', ['#f5a9b8', '#f7cfd8', '#c8293a', '#7a1f2b', '#ef7d22', '#f4c21f', '#f6ecd4', '#ffffff', '#a9cfa4', '#1f5a43', '#8fc7e8', '#2468ad', '#b9a4e3', '#3b2b70', '#8a5a3c', '#17130f']], ink: ['文字', ['#2b1220', '#17130f', '#7a1f2b', '#c8293a', '#e85d8a', '#ef7d22', '#f4c21f', '#fff6e2', '#ffffff', '#1f5a43', '#2468ad', '#3b2b70']], under: ['影', ['#ffffff', '#fff6e2', '#f5a9b8', '#c8293a', '#7a1f2b', '#ffb23c', '#f7e27a', '#7cc3dc', '#1f5a43', '#b9a4e3', '#17130f']] };
  function tintUi() {
    const old = [...document.querySelectorAll('#tints .row > div')].map((r) => r.scrollLeft), now = coverColors();
    const put = (k, v) => { if (v == null) delete tint[k]; else tint[k] = v; try { localStorage.setItem('tint1', JSON.stringify(tint)); } catch {} redraw(); };
    $('#tints').replaceChildren(...Object.entries(TINTS).map(([k, [name, list]], n) => {
      const pick = (v, i) => () => { put(k, v); tintUi(); $('#tints').children[n].querySelectorAll('button, input')[i].focus({ preventScroll: true }); };
      const auto = chip(k === 'bg' && !vibe ? '号の色' : 'おまかせ', tint[k] == null, pick(null, 0)), none = k === 'under' ? [chip('なし', tint.under === '', pick('', 1))] : [];
      const own = el('input', { type: 'color', value: now[n] || '#ffffff', title: '好きな色をつくる' }); own.setAttribute('aria-label', `${name}の色を自分でつくる`); let wait = 0; own.oninput = () => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; if (cam) put(k, own.value); }); }; own.onchange = () => { put(k, own.value); tintUi(); };
      const wrap = el('label', { className: 'own' }); wrap.append(own); if (tint[k] && !list.includes(tint[k])) wrap.classList.add('on');
      const row = el('div', { className: 'row' }), box = el('div'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', `${name}の色`);
      box.append(auto, ...none, wrap, ...list.map((c, i) => { const b = el('button', { type: 'button', className: 'sw', onclick: pick(c, i + 2 + none.length) }); b.style.background = c; b.setAttribute('aria-label', `${name}の色 ${i + 1}`); b.setAttribute('aria-pressed', tint[k] === c); return b; })); row.append(el('span', { textContent: name }), box); return row; }));
    document.querySelectorAll('#tints .row > div').forEach((r, i) => (r.scrollLeft = old[i] || 0));
  }
  const cover = (photo) => ({ it: { ...issueOf(cam.issue), c: coverColors() }, photo, front: frontPic(), date, line: cam.line || lineOf(), sub: cam.line || STYLES[mine.style] ? caption() : '', stamp: (g, ...r) => drawStamp(g, lensId, issueOf(hourIdx).h, ...r) });
  // カメラのフィルター。景色にも写真にもかかる
  let lensId = [query.get('lens'), localStorage.getItem('lens1')].find((v) => FILTERS.some(([f]) => f && f === v)) ?? ''; const lensBtn = icon($('#lensBtn'), 'lens', 'カメラのフィルター'), lensBox = $('#lensBox'), stampEl = $('#stamp');
  function pickLens(id) { lensId = id; localStorage.setItem('lens1', id); setLens(id); lensBtn.classList.toggle('on', !!id); stampEl.className = id; document.querySelectorAll('.lens').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id)); if (cam) redraw(); }
  function fillLens(box) { const pics = lensThumbs(FILTERS.map(([id]) => id)); box.replaceChildren(...FILTERS.map(([id, n], i) => { const b = el('button', { type: 'button', className: 'lens', onclick: () => pickLens(id) }, pics[i], el('span', { textContent: n })); b.dataset.id = id; b.setAttribute('aria-pressed', id === lensId); return b; })); }
  function showLens(on) { if (on) fillLens(lensBox); lensBox.hidden = !on; lensBtn.setAttribute('aria-expanded', on); }
  soundButton($('#soundBtn'), (b, on) => icon(b, on ? 'sound' : 'mute', on ? '音を消す' : '音を出す')); musicButton($('#musicBtn'), (b, on) => { icon(b, 'music', on ? '音楽を止める' : '音楽を流す'); b.classList.toggle('off', !on); }); const tools = $('#tools'), moreBtn = icon($('#moreBtn'), 'more', '音とフィルター'), showTools = (on) => { tools.hidden = !on; moreBtn.setAttribute('aria-expanded', on); }; moreBtn.onclick = () => { showTools(tools.hidden && lensBox.hidden); showLens(false); }; lensBtn.onclick = () => { showTools(false); showLens(true); }; cv.addEventListener('pointerdown', () => { showTools(false); lensBox.hidden || showLens(false); }); pickLens(lensId);
  function openCamera() {
    if (lift || smoking) return; cam = { f: 'story', issue: pileOf().at(-1) ?? hourIdx, line: '', zoom: 1, old: [yaw, pitch] };
    $('#desk').hidden = true; $('#panel').classList.add('off'); box.hidden = false; $('#line').value = lineOf(); stage.classList.add('shooting'); showTools(false); showLens(false); camTab('構図'); loadSky(sky); angle('room'); aimCamera(); fillLens($('#lenses'));
  }
  // スマホでは、変えるものを一つずつ出す
  function camTab(name) { const all = [...box.querySelectorAll('[data-tab]')], names = [...new Set(all.map((n) => n.dataset.tab))]; all.forEach((n) => n.classList.toggle('now', n.dataset.tab === name)); $('#camtabs').replaceChildren(...names.map((n) => chip(n, n === name, () => { camTab(n); cameraUi(); }))); }
  function closeCamera() { const o = cam.old; cam = null; layMags(); box.hidden = true; stage.classList.remove('shooting'); $('#panel').classList.remove('off'); $('#desk').hidden = phase !== 'desk'; [yaw, pitch] = o; desk.rotation.y = seat.face + Math.PI; home(); }
  function angle(id) { const a = ANGLES[id], v = a[2](), h = seat.face + v.a; cam.id = id; cam.p = tableP().add(V(-Math.sin(h) * v.d, v.up, -Math.cos(h) * v.d)); cam.fov = a[1]; $('#zoom').value = cam.zoom = 1; yaw = wantYaw = h; pitch = wantPitch = v.pitch; desk.rotation.y = h + Math.PI; cameraUi(); }
  function cameraUi() {
    frame.width = FORMATS[cam.f].w; frame.height = FORMATS[cam.f].h; redraw();
    $('#skies').replaceChildren(...SKIES.map(([k, n]) => chip(n, sky === k, () => { sky = k; localStorage.setItem('sky1', k); loadSky(k); cameraUi(); })));
    $('#angles').replaceChildren(...Object.entries(ANGLES).map(([id, [n]]) => chip(n, cam.id === id, () => angle(id))));
    $('#formats').replaceChildren(...Object.entries(FORMATS).map(([id, q]) => chip(q.name, cam.f === id, () => { cam.f = id; cameraUi(); })));
    $('#colors').replaceChildren(...ISSUES.map((it, i) => { const b = el('button', { type: 'button', className: 'sw', textContent: it.h, onclick: () => { cam.issue = i; vibe = null; layMags(); cameraUi(); $('#colors').children[i].focus({ preventScroll: true }); } }); b.style.background = it.c[0]; b.style.color = it.c[1]; b.setAttribute('aria-label', `${it.h}時号にする`); b.setAttribute('aria-pressed', cam.issue === i); return b; }));
    tintUi(); const row = $('#colors'), on = row.children[cam.issue]; row.scrollLeft = on.offsetLeft - row.offsetLeft - row.clientWidth / 2 + 18;
  }
  $('#line').oninput = (e) => { cam.line = e.target.value; redraw(); };
  $('#closeCamera').onclick = closeCamera;
  for (const [q, n, l] of [['#closeCamera', 'back', '席に戻る'], ['#take', 'shutter', '撮る'], ['#send', 'share', '送る'], ['#save', 'save', '画像を保存'], ['#toX', 'x', 'Xに投稿'], ['#again', 'again', '撮りなおす']]) icon($(q), n, l);
  // 枠の位置と、写真が入る窓
  function frameRect() {
    const F = FORMATS[cam.f], W = stage.clientWidth, H = stage.clientHeight, wide = W > 760, aw = wide ? W - box.offsetWidth : W, ah = wide ? H : H - box.offsetHeight, k = Math.min((aw - 24) / F.w, (ah - 24) / F.h), w = F.w * k, h = F.h * k, x = (aw - w) / 2, y = (ah - h) / 2, u = w / 100;
    return { x, y, w, h, hx: x, hy: y + F.top * u, hw: w, hh: (F.bottom - F.top) * u };
  }
  const makeShot = () => { const F = FORMATS[cam.f], hh = Math.round((F.bottom - F.top) * F.w / 100), out = document.createElement('canvas'); out.width = F.w; out.height = F.h; aimCamera(); lensWin(); drawPhotoCover(out.getContext('2d'), cam.f, cover(snap(F.w, hh, cam.fov * cam.zoom))); return out; };
  const aimCamera = () => { camera.position.copy(cam.p); camera.rotation.set(pitch, yaw + Math.PI, 0, 'YXZ'); };
  $('#take').onclick = async () => {
    play('shutter');
    await loadSky(sky); if (!cam) return; const c = makeShot(), blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.93)); if (!blob || !cam) return;
    const name = `${issueOf(cam.issue).h}ji-seat.jpg`, file = new File([blob], name, { type: 'image/jpeg' }), text = `${cam.line || lineOf()}\n1時間ごとに雑誌が生まれる喫茶店「最後の砦」の、わたしの席。`, url = siteUrl(`visit.html?seat=${seatCode()}${lensId ? '&lens=' + lensId : ''}`);
    URL.revokeObjectURL(blobUrl); blobUrl = URL.createObjectURL(blob); $('#shotImg').src = blobUrl; $('#shotImg').alt = `${issueOf(cam.issue).h}時号の、誌名と${caption()}の席と店の外観を並べた写真`; $('#save').href = blobUrl; $('#save').download = name;
    const can = !!navigator.canShare?.({ files: [file] }); $('#send').hidden = !can;
    $('#send').onclick = () => navigator.share({ files: [file], text: `${text}\n#${HASHTAG}${url ? '\n' + url : ''}` }).catch((e) => { if (e.name !== 'AbortError') $('#shotNote').textContent = '共有できませんでした。画像を保存して、投稿に付けてください。'; });
    $('#toX').onclick = () => postToX(text, url); $('#shotNote').textContent = can ? '上向きの矢印から、画像つきで投稿できます。' : 'Xには文だけが入ります。先に画像を保存して、投稿に付けてください。'; shot.showModal();
  };
  $('#again').onclick = () => shot.close();
  function openRead() { open(`read.html?i=${issueOf(books.at(-1) ?? hourIdx).h}`, '_blank', 'noopener'); }
  function drink() { peek = ''; if (lift || !items.drink || left < 0.05) return; home(); const hot = items.drink.userData.hot; play(hot ? 'cup' : 'ice', 0.6); play(hot ? 'sip' : 'straw', { at: 0.72 }); play(hot ? 'cup' : 'glass', { k: 0.85, at: 2.22 }); lift = { t: 0, from: left, to: Math.max(0, left - 0.25), pos: items.drink.position.clone() }; }
  // おかわりも、店員が運んでくる
  async function refill() {
    if (rounding || phase !== 'ready') return; const id = run; phase = 'seat'; panel(`${drinkName(mine.drink)}のおかわりをお持ちします。`); say(mouth, 'おかわりください', 1.5, 'me'); await wait(0.8); await away; if (id !== run) return;
    carry({ drink: true }); await staffWalk([[0, -2.4], ...seat.way, seat.serve]); await wait(0.6); if (id !== run) return; say(staffHead, 'おかわりをお持ちしました', 2.4); watch(); await wait(0.9); if (id !== run) return;
    left = 1; handOver('drink'); home(); await wait(1.4); if (id !== run) return; ready(); away = staffWalk([...[...seat.way].reverse(), [0, -2.4], HOME]).then(() => { if (id === run) tray.visible = false; });
  }
  function smoke() { if (smoking || !mine.smoke) return; smoking = { t: 0, n: 0 }; play('rustle', 0.5); play('draw', { at: 0.95 }); play('puff', { at: 2.45 }); follow = false; wantPitch = -0.16; wantYaw = seat.face; }

  /* ---- 視線。なぞって見まわす。机の物は、押すと使える ---- */
  const camP = V(...seat.eye), tableP = () => V(...seat.table); let yaw = seat.face, pitch = -0.6, wantYaw = yaw, wantPitch = pitch, follow = false, grab = null, shift = [0, 0];
  const near = (a, to) => a + Math.atan2(Math.sin(to - a), Math.cos(to - a));
  const lookAt = (p) => { wantYaw = near(yaw, Math.atan2(p.x - camP.x, p.z - camP.z)); wantPitch = clamp(Math.atan2(p.y - camP.y, Math.hypot(p.x - camP.x, p.z - camP.z)), -1.1, 0.6); };
  function home() { follow = false; wantYaw = near(yaw, seat.face); wantPitch = phase === 'desk' ? (stage.clientWidth > 760 ? -0.72 : -0.68) : -0.5; }
  const watch = () => (follow = true);
  const ray = new THREE.Raycaster(), aimRay = (e) => { const r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); }, hit = (e) => { aimRay(e); let o = ray.intersectObjects([desk, cig], true).find((h) => h.object.isMesh)?.object; if (!o) return null; for (; o; o = o.parent) { if (o === cig) return 'smoke'; if (o.userData.act) return o.userData.act; } return null; };
  const uses = { drink: () => (left > 0.05 ? drink() : refill()), smoke, mags: () => phase === 'ready' && books.length && chooseBook(), mobby: () => { if (items.mobby) { items.mobby.userData.fall = 0.05; play('soft'); } }, laptop: () => setLid(!mine.lid), lighter: () => play('lighter'), camera: () => play('shutter'), ticket: () => play('rustle'), cord: () => { play('plug'); items.cord.userData.toggle(); }, note: () => { play('page'); choose({ page: !noteOpen() }); }, food: () => { if (items.food) { items.food.userData.fall = 0.04; play('plate'); } } };
  const onPage = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  // 机の物をなぞると、持ち上がって指についてくる。離すと、いちばん近い空いている所に置かれる
  const onTable = (e) => { aimRay(e); const p = ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -seat.table[1]), V(0, 0, 0)); return p && desk.worldToLocal(p); };
  function hold(e) {
    if (cam || reader.open || lift || smoking || picking || peek || zoom.k > 0.15 || !(phase === 'desk' || phase === 'ready')) return null; const name = hit(e); if (!name || name === 'mat' || name === 'cord') return null;
    const objs = name === 'mags' ? [items.spread, ...mags].filter(Boolean) : [items[name]].filter(Boolean), p = onTable(e); if (!objs.length || !p) return null; return { name, objs, p, from: objs.map((o) => [o.position.x, o.position.z]), at: name === 'mags' ? magAt : spots[name] };
  }
  function drag(h, e) {
    if (h.name === 'laptop' && mine.cord) { if (!h.on) bag.tell('充電コードをしまうと、パソコンを動かせます。'); h.on = 'no'; return; } const p = onTable(e); if (!p) return; if (!h.on) { h.on = 'yes'; play(stuff(h.name), 0.5); cv.classList.add('hold'); }
    let dx = p.x - h.p.x, dz = p.z - h.p.z; const x = h.at[0] + dx, z = h.at[1] + dz, far = Math.hypot(x, z), m = seat.top === 0 ? 0.5 : 0.36; if (far > m) { dx = (x * m) / far - h.at[0]; dz = (z * m) / far - h.at[1]; }
    h.to = [h.at[0] + dx, h.at[1] + dz, h.at[2]]; h.objs.forEach((o, i) => { delete o.userData.slide; o.userData.held = true; o.position.x = h.from[i][0] + dx; o.position.z = h.from[i][1] + dz; });
  }
  function drop(h) {
    cv.classList.remove('hold'); h.objs.forEach((o) => { o.userData.held = false; }); if (h.on !== 'yes' || !h.to) return;
    const at = {}; for (const n of [...Object.keys(mine.at), ...Object.keys(items), 'mags']) if (n !== h.name && !at[n] && spots[n] && !['spread', 'mat', 'cord'].includes(n) && (n === 'mags' ? mags.length || items.spread : items[n])) at[n] = spots[n]; at[h.name] = h.to; Object.assign(mine, { at, atSeat: mine.seat }); arrange(undefined, h.name, h.at); if (phase === 'desk') bag.tell(back ? 'そこには置けないので、元の場所に戻しました。' : '机の物は、なぞると好きな場所に動かせます。');
    if (mine.at[h.name]) mine.at[h.name] = h.name === 'mags' ? magAt : spots[h.name]; for (const o of h.name === 'mags' ? [items.spread, ...mags] : [items[h.name]]) if (o) o.userData.fall = 0.022; play(stuff(h.name)); save();
  }
  cv.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, y: e.clientY, moved: 0, hold: hold(e) }; cv.setPointerCapture(e.pointerId); if (reader.open) reader.grab(...onPage(e)); });
  cv.addEventListener('pointercancel', () => { if (grab?.hold) drop(grab.hold); grab = null; reader.release(); });
  cv.addEventListener('pointermove', (e) => {
    if (!grab) { if (e.pointerType !== 'mouse' || reader.open || cam) return; if (phase === 'door') { aimRay(e); cv.classList.toggle('hit', !!ray.intersectObjects([front.door])[0]); } else if (phase === 'walk') { if (!turnTo) hot = seatRay(e); cv.classList.toggle('hit', !!hot); } else cv.classList.toggle('hit', desk.visible && !!hit(e)); return; }
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.x = e.clientX; grab.y = e.clientY; grab.moved += Math.abs(dx) + Math.abs(dy);
    if (cam && grab.moved > 5) { const k = 0.0022 * cam.zoom; yaw = wantYaw += dx * k; pitch = wantPitch = clamp(wantPitch + dy * k, -1.57, 0.5); return; }
    if (afoot() || phase === 'sit') { if (grab.moved > 5 && (phase === 'walk' || phase === 'door')) { turnTo = steps.length && goal ? turnTo : null; const k = 0.0042; yaw = wantYaw += dx * k; pitch = wantPitch = clamp(wantPitch + dy * k, -0.9, 0.6); if (phase === 'door') yaw = wantYaw = clamp(near(Math.PI, yaw), Math.PI - 0.7, Math.PI + 0.7); } return; }
    if (reader.open) return void reader.drag(...onPage(e)); if (grab.hold) { if (grab.moved >= 8) drag(grab.hold, e); return; }
    if (grab.moved > 5) { follow = false; const k = 0.0042; wantYaw = clamp(near(seat.face, wantYaw + dx * k), seat.face - 2.5, seat.face + 2.5); wantPitch = clamp(wantPitch + dy * k, -1.15, 0.7); yaw = wantYaw; pitch = wantPitch; }
  });
  cv.addEventListener('pointerup', (e) => {
    if (!grab) return; const tap = grab.moved < 8, h = grab.hold; grab = null; if (h && !tap) return drop(h); if (cam) return; if (afoot() || phase === 'sit') { if (tap) press(e); return; }
    if (reader.open) { if (!reader.release() && tap) { const r = cv.getBoundingClientRect(); e.clientX - r.left > r.width / 2 ? reader.next() : reader.prev(); } return; }
    if (tap && peek) { const w = hit(e); if (w && items[w] && w !== peek) { peek = w; return; } peek = ''; if (phase === 'ready') ready(); return; }
    const what = tap && hit(e); if (!what) { if (tap && phase === 'desk') bag.unpick(); return; }
    if (phase === 'desk') touchDesk(what); else if (uses[what]) uses[what](); else if (items[what]) { items[what].userData.fall = 0.04; play(stuff(what), { at: 0.08 }); }
  });
  cv.addEventListener('wheel', (e) => { if (cam) { e.preventDefault(); $('#zoom').value = cam.zoom = clamp(cam.zoom * Math.exp(e.deltaY * 0.001), 0.55, 1.4); } }, { passive: false }); $('#zoom').oninput = (e) => { cam.zoom = +e.target.value; };
  cv.addEventListener('pointercancel', () => (grab = null));
  addEventListener('keydown', (e) => { if (e.target.closest?.('#desk, #camera, #shot, .menu')) return; const k = e.key; if (cam) { if (k === 'Escape') closeCamera(); return; }
    if (phase === 'door') { if (k === 'Enter' || k === 'ArrowUp') openDoor(); return; }
    if (phase === 'walk') { // 矢印で向きを変えて歩き、Enter で名前の出ている席に座る
      if (k === 'ArrowLeft' || k === 'ArrowRight') { turnTo = null; wantYaw += k === 'ArrowLeft' ? 0.3 : -0.3; } if (k === 'ArrowUp' || k === 'ArrowDown') { const q = k === 'ArrowUp' ? 0.9 : -0.9; run++; goal = turnTo = null; hot = ''; steps = route([camP.x, camP.z], [camP.x + Math.sin(wantYaw) * q, camP.z + Math.cos(wantYaw) * q]); }
      if (k === 'Enter' && !tag.hidden) sitAt(tagSeat); if (k.startsWith('Arrow')) e.preventDefault(); return;
    }
    if (afoot() || phase === 'sit') return; if (reader.open) { if (k === 'ArrowRight') reader.next(); if (k === 'ArrowLeft') reader.prev(); if (k === 'Escape') stopReading(); } else { const d = { ArrowLeft: [0.25, 0], ArrowRight: [-0.25, 0], ArrowUp: [0, 0.15], ArrowDown: [0, -0.15] }[k]; if (d) { follow = false; wantYaw = clamp(near(seat.face, wantYaw + d[0]), seat.face - 2.5, seat.face + 2.5); wantPitch = clamp(wantPitch + d[1], -1.15, 0.7); } } });

  const blow = (p, v, size, op, life) => { const s = puffs[puffN++ % puffs.length]; s.position.copy(p); s.userData = { age: 0, v, size, op, life }; };
  let trail = 0;
  // 時刻で店の明るさと色が変わる。雨の日は、外に近いほど雨の音が大きい
  const TONES = { 10: [0.99, 1.01, 1.05], 11: [1, 1.01, 1.03], 12: [1.01, 1.01, 1], 13: [1, 1, 1], 14: [1, 1, 1], 15: [1.02, 1, 0.97], 16: [1.04, 0.99, 0.92], 17: [1.06, 0.94, 0.83], 18: [0.97, 0.86, 0.78], 19: [0.86, 0.78, 0.76], 20: [0.76, 0.71, 0.74] }; let wet = -1;
  // 店の気配。ほかの席の食器や紙の音、外ではすずめの声
  let staffTread = 0, near_ = 1, life = 4; function hum(dt) {
    const v = phase === 'door' ? 0.3 : phase === 'enter' ? (front.leaf.rotation.y > 0.1 ? clamp(1.25 - (camP.z - 3) / 9, 0.45, 1) : 0.3) : reader.open ? 0.93 : 1; if (Math.abs(v - near_) > 0.03 || near_ === 1.1) music((near_ = v));
    if ((life -= dt) > 0) return; life = 3 + Math.random() * 7; if (phase === 'door') { if (!rain) play('chirp', { k: 0.5 + Math.random() * 0.6, pan: Math.random() * 1.6 - 0.8, far: 0.3 }); return; }
    const g = GUESTS[Math.floor(Math.random() * GUESTS.length)], n = ['cup', 'cup', 'page', 'settle', 'soft', 'ice', 'plate'][Math.floor(Math.random() * 7)]; play(n, heard(g.table[0], g.table[2], 1.1)); }
  near_ = 1.1;
  function weather(dt) { hum(dt); const q = TONES[issueOf(hourIdx).h], k = still ? 1 : 1 - Math.exp(-dt * 0.9); tone.x += (q[0] - tone.x) * k; tone.y += (q[1] - tone.y) * k; tone.z += (q[2] - tone.z) * k; if (rain) { const w = phase === 'door' || (phase === 'enter' && camP.z > 5) ? 1 : 0.35; if (w !== wet) rainSound((wet = w)); } }
  tone.set(...TONES[issueOf(hourIdx).h]);
  function update(dt) {
    t += dt; weather(dt);
    for (const j of [...jobs]) {
      if (j.sec !== undefined) { if ((j.sec -= dt) <= 0) { jobs.splice(jobs.indexOf(j), 1); j.done(); } continue; }
      let go = j.speed * dt; while (go > 0 && j.pts.length) { const to = j.pts[0], d = staff.position.distanceTo(to); if (d <= go) { staff.position.copy(to); go -= d; j.pts.shift(); } else { face(to, dt); staff.position.addScaledVector(to.clone().sub(staff.position).normalize(), go); go = 0; } }
      if (!j.pts.length) { jobs.splice(jobs.indexOf(j), 1); j.done(); }
    }
    if (moving.size && (staffTread += dt) > 0.47) { staffTread = 0; play('wood', heard(staff.position.x, staff.position.z, 1.1)); }
    walkStaff(moving.size ? 1 : 0, moving.size ? dt : dt * 0.4); if (!moving.size && (phase === 'seat' || phase === 'walk')) face(me(), dt * 0.6);
    for (const m of stacks) m.position.y += (m.userData.y - m.position.y) * (1 - Math.exp(-dt * 8));
    for (const o of [...Object.values(items), ...mags]) { if (o === items.drink && lift) continue; const f = o.userData.fly; if (f) { f.t = Math.min(1, f.t + dt / (still ? 0.01 : 0.9)); const u = smoothstep(f.t, 0, 1); o.position.lerpVectors(f.p, f.to, u); o.position.y += Math.sin(u * Math.PI) * 0.05; if (f.t >= 1) { play(stuff(o === items.food ? 'food' : o === items.sweet ? 'sweet' : 'drink')); delete o.userData.fly; o.children.forEach((c) => c.userData.shade && (c.visible = true)); } continue; } const sl = o.userData.slide; if (sl) { const k = sl[2] * Math.exp(-dt * 9); o.position.x += sl[0] * (k - (sl[3] ? sl[2] : 0)); o.position.z += sl[1] * (k - (sl[3] ? sl[2] : 0)); sl[2] = k; sl[3] = 1; if (k < 0.004) { o.position.x -= sl[0] * k; o.position.z -= sl[1] * k; delete o.userData.slide; } } o.userData.fall = o.userData.held ? 0.022 : (o.userData.fall ?? 0) * Math.exp(-dt * 9); o.position.y = (o.userData.y ?? 0) + o.userData.fall; }
    reader.update(dt); if (!afoot()) front.update(dt, camP);

    // 目
    if (afoot()) stroll(dt); else camP.lerp(V(...seat.eye), 1 - Math.exp(-dt * (phase === 'sit' ? 3 : 6))); if (follow && !cam) lookAt(staff.position.clone().setY(Math.hypot(staff.position.x - camP.x, staff.position.z - camP.z) < 1.6 ? 1.42 : 1.25));
    if (cam) { wantYaw = yaw; wantPitch = pitch; } const k = 1 - Math.exp(-dt * (follow ? 3 : 5)); yaw += (wantYaw - yaw) * k; pitch += (wantPitch - pitch) * k;
    const W = stage.clientWidth, H = stage.clientHeight, wide = W > 760, open = phase === 'desk'; { const at = phase === 'walk' || phase === 'sit' ? 0 : open ? 1 : phase === 'ready' || phase === 'read' ? (served ? 3 : 2) : phase === 'seat' ? (served ? 3 : 2) : -1; if (at !== stepAt) { stepAt = at; const ol = $('#steps'); ol.hidden = at < 0; [...ol.children].forEach((n, i) => { n.className = i < at ? 'did' : ''; i === at ? n.setAttribute('aria-current', 'step') : n.removeAttribute('aria-current'); }); } } { const s = !cam && !reader.open && !open && bag.menu.hidden ? stampText(lensId, issueOf(hourIdx).h) : ''; stampEl.hidden = !s; if (s) { if (stampEl.textContent !== s) stampEl.textContent = s; stampEl.style.bottom = (wide || $('#panel').hidden ? 18 : $('#panel').offsetHeight + 26) + 'px'; } } if (cam) { const q = frameRect(); lensWin(q.hx / W, 1 - (q.hy + q.hh) / H, q.hw / W, q.hh / H); } else lensWin(); lensBtn.hidden = reader.open || !bag.menu.hidden; if (lensBtn.hidden && !lensBox.hidden) showLens(false); shift[0] += (0 - shift[0]) * k; shift[1] += ((!bag.menu.hidden ? bag.menu.offsetHeight * 0.55 : open ? $('#desk').offsetHeight * (wide ? 0.54 : 0.5) : reader.open ? 0 : $('#panel').offsetHeight * 0.42) - shift[1]) * k; // 選ぶ画面で隠れない所を、画面のまん中にする
    camera.position.copy(camP).add(V(0, Math.sin(t * 1.3) * 0.0015, 0)); camera.rotation.set(pitch, yaw + Math.PI, 0, 'YXZ');
    const fh = wide ? (open ? 68 : 62) : open ? 96 : 88; if (Math.abs(camera.fov - fh) > 0.1) camera.fov = lerp(camera.fov, fh, k);
    $('#panel').classList.toggle('busy', !!(lift || smoking));
    camera.setViewOffset(W, H, shift[0], shift[1], W, H); camera.updateMatrixWorld();
    // 色や形を選んでいる物に寄る。なぞると、まわりから見られる
    { const o = !cam && !reader.open && !lift && !smoking && (open ? bag.picked && items[bag.picked] : phase === 'ready' || phase === 'seat' ? peek && items[peek] : null); if (o && o !== zoom.o) { if (!zoom.o || zoom.k < 0.05) zoom.at = null; if (o && !zoom.o) { home(); zoom.p = wantPitch; } zoom.o = o; } zoom.k += ((o ? 1 : 0) - zoom.k) * (still ? 1 : 1 - Math.exp(-dt * 4.2)); $('#desk').classList.toggle('close-up', !!o);
      if (o) { const f = o.userData.foot, c = o.localToWorld(V(f[0], f[4] * 0.5, f[1])), r = Math.max(0.032, Math.hypot(f[2], f[3], f[4] / 2)); zoom.r = zoom.at ? lerp(zoom.r, r, k * 1.6) : r; if (zoom.at) zoom.at.lerp(c, Math.min(1, k * 1.6)); else zoom.at = c; }
      if (zoom.k > 0.002 && zoom.at) { const vis = (H - $('#desk').offsetHeight) / H, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), d = clamp((zoom.r * (wide ? 1 : 1.2)) / (tan * Math.max(0.3, Math.min(vis, W / H))), 0.13, 0.72), a = seat.face + Math.PI - Math.atan2(Math.sin(yaw - seat.face), Math.cos(yaw - seat.face)) * 2.2, e = clamp((!open && o && o.userData.foot[4] < 0.1 ? (zoom.e = 1.12) : o ? (zoom.e = 0.62) : zoom.e ?? 0.62) - (pitch - zoom.p) * 1.4, 0.18, 1.35), p = zoom.at.clone().add(V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d)), m = new THREE.Matrix4().lookAt(p, zoom.at, V(0, 1, 0)), u = smoothstep(zoom.k, 0, 1); camera.position.lerp(p, u); camera.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(m), u); camera.updateMatrixWorld(); } }
    if (cam) { // 枠の窓のまん中が、写真のまん中になるようにそろえる
      const q = frameRect(); Object.assign(frame.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px' }); aimCamera(); camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad((cam.fov * cam.zoom) / 2)) * H / q.hh));
      camera.setViewOffset(W, H, W / 2 - (q.hx + q.hw / 2), H / 2 - (q.hy + q.hh / 2), W, H); camera.updateMatrixWorld();
    }

    // 飲む：口もとまで持ち上げて、戻す
    if (lift && items.drink) { const o = items.drink; lift.t += dt / 2.3; const u = Math.min(1, lift.t), up = smoothstep(u, 0, 0.36) * (1 - smoothstep(u, 0.64, 1)), to = desk.worldToLocal(camera.position.clone().add(V(0.015, o.userData.hot ? -0.09 : -0.15, -0.33).applyQuaternion(camera.quaternion))); o.position.copy(lift.pos).lerp(to, up); o.position.y += Math.sin(up * Math.PI) * 0.03; o.rotation.x = up * 0.42; left = lerp(lift.from, lift.to, smoothstep(u, 0.36, 0.64)); o.userData.level(left); if (u >= 1) { o.rotation.x = 0; o.position.copy(lift.pos); lift = null; if (phase === 'ready' && !picking) ready(); } }
    for (const o of [items.drink, items.food, items.sweet, load.drink, load.food, load.sweet]) o?.userData.tick?.(still ? 6 : t + 6, o === items.drink ? left : 1); for (const g of GOODS) items[g.id]?.userData.tick?.(t, 1);

    // タバコ
    if (cig.visible && items.smoke) {
      const rest = desk.localToWorld(items.smoke.position.clone().add(V(-0.034, 0.03, 0.02))), lay = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, desk.rotation.y + 2.2, 0, 'YXZ')); let up = 0;
      if (smoking) {
        smoking.t += dt; const u = smoking.t; up = smoothstep(u, 0, 0.9) * (1 - smoothstep(u, 2.3, 3.2)); cig.userData.fire.emissiveIntensity = 0.5 + 3.5 * smoothstep(u, 1, 1.5) * (1 - smoothstep(u, 1.9, 2.4));
        if (u > 2.5 && u < 4 && (smoking.n += dt) > 0.09) { smoking.n = 0; const f = V(0, 0, -1).applyQuaternion(camera.quaternion); blow(camera.position.clone().addScaledVector(f, 0.16).add(V(0, -0.075, 0)), f.multiplyScalar(0.34).add(V((Math.random() - 0.5) * 0.08, 0.05 + Math.random() * 0.05, (Math.random() - 0.5) * 0.08)), 0.3, 0.2, 2.6); }
        if (u > 4.4) { smoking = null; home(); }
      }
      const held = camera.position.clone().add(V(0.022, -0.085, -0.15).applyQuaternion(camera.quaternion)), hq = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, Math.PI - 0.3, 0)));
      cig.position.copy(rest).lerp(held, up); cig.quaternion.copy(lay).slerp(hq, up);
      if ((trail += dt) > 0.35) { trail = 0; cig.updateMatrixWorld(); blow(cig.localToWorld(V(0, 0, 0.062)), V((Math.random() - 0.5) * 0.015, 0.075, (Math.random() - 0.5) * 0.015), 0.05, 0.13, 2.4); }
    }
    for (const p of puffs) { const u = p.userData; if (!u.v || (u.age += dt) > u.life) { p.material.opacity = 0; continue; } const a = u.age / u.life; p.position.addScaledVector(u.v, dt * (1 - a * 0.6)); p.scale.setScalar(0.01 + u.size * Math.sqrt(a)); p.material.opacity = u.op * Math.sin(Math.min(1, a * 1.05) * Math.PI); }

    for (const s of says) {
      s.left -= dt; if (s.left <= 0) { s.d.remove(); says.delete(s); continue; }
      const p = s.at().clone().project(camera), on = p.z < 1 && Math.abs(p.x) < 1.15 && Math.abs(p.y) < 1.3; s.d.hidden = !on || reader.open || !!cam;
      if (on) { const w = s.d.offsetWidth / 2 + 8; s.d.style.transform = `translate(${clamp(((p.x + 1) / 2) * W, w, W - w)}px,${clamp(((1 - p.y) / 2) * H, 110, H - 160)}px) translate(-50%,-100%)`; }
    }
  }
  outside();
  window.__visit = { seatCode, get state() { return { phase, hourIdx, pile, books, left, rounding, open: reader.open, yaw, pitch }; }, mine, items, get spots() { return spots; }, get mags() { return mags; }, desk, GUESTS, topInfo, reader, read, camera, scene, choose, arrange, set peek(n) { peek = n; }, set served(v) { served = v; }, layMags, SEATS, camP, openDoor, sitAt, standUp, get steps() { return steps; }, openCamera, closeCamera, angle, makeShot, get cam() { return cam; }, step: (sec) => { for (let i = 0; i < sec * 20; i++) update(0.05); } };
  return { update, overlay: () => reader.render() };
}
