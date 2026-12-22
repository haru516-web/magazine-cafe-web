// 店に流れるジャズ。ピアノ・ベース・ブラシのトリオに、ときどきビブラフォン。曲も演奏も、その場で作って弾いている（録音や既存の曲は使っていない）。
import { makeSynth, room } from './foley.js';
const TAU = Math.PI * 2, mod = (a, n) => ((a % n) + n) % n;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const Q = { M: { scale: [0, 2, 4, 6, 7, 9, 11], tone: [0, 4, 7, 11], left: [4, 7, 11, 14] }, m: { scale: [0, 2, 3, 5, 7, 9, 10], tone: [0, 3, 7, 10], left: [3, 7, 10, 14] }, d: { scale: [0, 2, 4, 5, 7, 9, 10], tone: [0, 4, 7, 10], left: [4, 10, 14, 21] }, h: { scale: [0, 1, 3, 5, 6, 8, 10], tone: [0, 3, 6, 10], left: [3, 6, 10, 12] } };
// 曲の設計。数字は主音からの半音、字は和音の種類。1小節に2つまで
const c = (t) => t.trim().split('|').map((b) => b.trim().split(/\s+/).map((x) => { const [, n, q] = x.match(/^(\d+)(\w)$/); return { r: +n, q }; }));
const TUNES = [
  { key: 5, bpm: 118, feel: 'swing', form: ['A', 'A', 'B', 'E'], A: c('0M | 9m | 2m | 7d | 4m | 9d | 2m | 7d'), B: c('7m | 0d | 5M | 5M | 5m | 10d | 4m 9d | 2m 7d'), E: c('0M | 9m | 2m | 7d | 4m 9d | 2m 7d | 0M | 2m 7d') },
  { key: 10, bpm: 72, feel: 'ballad', form: ['A', 'B', 'A', 'E'], A: c('0M | 5M | 4m | 9d | 2m | 7d | 4m 9d | 2m 7d'), B: c('5M | 5m 10d | 4m | 9d | 2m | 2d | 2m | 7d'), E: c('0M | 5M | 4m | 9d | 2m | 7d | 0M | 0M') },
  { key: 2, bpm: 132, feel: 'bossa', form: ['A', 'A', 'B', 'E'], A: c('0M | 0M | 2m | 7d | 4m | 9d | 2m | 7d'), B: c('5M | 5m | 4m | 9d | 2m | 2m | 7d | 7d'), E: c('0M | 0M | 2m | 7d | 4m 9d | 2m 7d | 0M | 0M') },
  { key: 0, bpm: 104, feel: 'swing', form: ['A', 'A', 'B', 'E'], A: c('0m | 5m | 2h | 7d | 0m | 8M | 2h | 7d'), B: c('5m | 10d | 3M | 8M | 2h | 7d | 0m | 0m'), E: c('0m | 5m | 2h | 7d | 0m 8d | 2h 7d | 0m | 0m') },
];
const seeded = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// 2小節ぶんの旋律のリズム。[拍, 長さ]
const LINES = [[[0, 1.5], [1.5, 0.5], [2, 1], [3.5, 1.5], [5.5, 0.5], [6, 1.6]], [[0.5, 0.5], [1, 0.5], [1.5, 1], [3, 0.5], [3.5, 2.5]], [[1, 0.5], [1.5, 0.5], [2, 0.5], [2.5, 1.5], [4.5, 0.5], [5, 0.5], [5.5, 1.6]], [[0, 2.4], [2.5, 0.5], [3, 0.5], [3.5, 2]], [[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 0.5], [2, 0.5], [2.5, 0.5], [3, 0.5], [3.5, 1.5], [6, 0.5], [6.5, 1]], [[1.5, 0.5], [2, 0.5], [2.5, 0.5], [3, 1], [4, 0.5], [4.5, 1.4]]];
const SLOW = [[[0, 2], [2, 1], [3, 1], [4, 2.8]], [[0, 3], [3, 1], [4, 1.5], [5.5, 0.5], [6, 1.8]], [[1, 1], [2, 1], [3, 1], [4, 3]]];

export function writeTune(n, seed) {
  const T = TUNES[mod(n, TUNES.length)], rnd = seeded(seed), pick = (l) => l[Math.floor(rnd() * l.length)], slow = T.feel === 'ballad', ev = [];
  const chordAt = (bars, beat) => { const b = bars[mod(Math.floor(beat / 4), bars.length)]; return b[b.length > 1 && beat % 4 >= 2 ? 1 : 0]; };
  const pcs = (q, r, set) => Q[q][set].map((x) => mod(T.key + r + x, 12)), near = (p, list, dir = 0) => { let best = p, m = 99; for (let k = -7; k <= 7; k++) if (list.includes(mod(p + k, 12))) { const w = Math.abs(k) + (dir && Math.sign(k) !== dir ? 2.5 : 0) + (k ? 0 : dir ? 2 : 0); if (w < m) { m = w; best = p + k; } } return best; };
  // 主題は8小節ごとに決め、同じ記号の所ではくり返す。アドリブの回は毎回ちがう
  const phrase = (bars, lo, hi, solo) => { const out = []; let p = lo + 7 + Math.floor(rnd() * 5), rhythm = pick(slow ? SLOW : LINES), shape = rhythm.map(() => (rnd() < 0.5 ? -1 : 1)); for (let b = 0; b < bars.length; b += 2) { if (b % 4 === 2 || solo) { if (rnd() < (solo ? 0.75 : 0.35)) { rhythm = pick(slow ? SLOW : LINES); shape = rhythm.map(() => (rnd() < 0.5 ? -1 : 1)); } } if (solo && rnd() < 0.14) continue; // 息つぎ
      rhythm.forEach(([at, len], i) => { const beat = b * 4 + at, nextBeat = at % 1 === 0.5 && len > 0.6 ? beat + 0.5 : beat, h = chordAt(bars, nextBeat), strong = at % 2 === 0 || len >= 1, dir = p > hi - 4 ? -1 : p < lo + 4 ? 1 : shape[i]; p = near(p + dir * (rnd() < 0.24 ? 3 : 1), pcs(h.q, h.r, strong ? 'tone' : 'scale'), dir); if (p > hi) p -= 12; if (p < lo) p += 12; if (solo && !slow && at >= 1 && rnd() < 0.13) out.push({ beat: beat - 0.09, p: p - 1, len: 0.1, v: 0.35 }); out.push({ beat, p, len: len * 0.94, v: 0.58 + (at % 1 ? 0.13 : 0) + rnd() * 0.16 }); }); } return out; };
  const heads = { A: phrase(T.A, 65, 81), B: phrase(T.B, 67, 84) }; heads.E = [...heads.A.filter((n) => n.beat < 24), ...(() => { const h = T.E[6][0]; return [{ beat: 24, p: near(72, pcs(h.q, h.r, 'tone')), len: 3.5, v: 0.62 }]; })()];
  let beat = 0, voice = [57, 60, 64, 67], bass = 36; const chorus = slow ? 2 : 3, vib = rnd() < 0.55;
  const comp = slow ? [[[0, 3.6]], [[0, 1.8], [2, 1.8]], [[0.03, 2.6], [3, 0.9]]] : T.feel === 'bossa' ? [[[0, 1.2], [1.5, 1], [3, 0.8]], [[0.5, 1], [2, 1.2], [3.5, 0.6]]] : [[[0, 1.2], [1.5, 0.35]], [[1.5, 1.6]], [[0.5, 0.35], [2.5, 1.2]], [[1, 0.3], [2.5, 0.4]], [[0, 2.6]], [[3.5, 0.6]]];
  // はじめに4小節、ベースとブラシだけの前奏
  const intro = T.form[0] === 'A' ? T.A.slice(4) : [], parts = [{ bars: intro, kind: 'intro' }]; for (let k = 0; k < chorus; k++) for (const f of T.form) parts.push({ bars: T[f], head: heads[f], kind: k === 0 || (k === chorus - 1 && !slow) ? 'head' : 'solo', k }); parts.push({ bars: [T.E[6]], kind: 'end' });
  for (const { bars, head, kind, k } of parts) {
    const lead = kind === 'solo' ? phrase(bars, vib && k === 1 ? 62 : 64, vib && k === 1 ? 84 : 86, true) : head ?? [], inst = vib && kind === 'solo' ? 'vibe' : 'piano'; for (const n of lead) ev.push({ ...n, beat: beat + n.beat, i: inst, v: n.v * (inst === 'vibe' ? 0.8 : 1), lead: 1 });
    bars.forEach((bar, bi) => { const at = beat + bi * 4, next = bars[bi + 1]?.[0] ?? bars[0][0];
      if (kind === 'end') { const h = bar[0], root = near(38, [mod(T.key + h.r, 12)]); ev.push({ beat: at, i: 'bass', p: root, len: 5, v: 0.8 }, { beat: at, i: 'ride', v: 0.5 }); Q[h.q].left.concat(Q[h.q].tone[0] + 24).forEach((x, j) => ev.push({ beat: at + j * 0.13, i: 'piano', p: 48 + mod(T.key + h.r, 12) + x - (T.key + h.r > 9 ? 12 : 0), len: 6, v: 0.42 })); return; }
      bar.forEach((h, hi) => { const n = 4 / bar.length, start = hi * n, root = T.key + h.r, to = bar[hi + 1] ?? next, tr = near(bass, [mod(T.key + to.r, 12)]);
        // ベース
        const R0 = near(bass > 43 ? bass - 5 : bass < 31 ? bass + 5 : bass, [mod(root, 12)]); if (T.feel === 'swing' && kind !== 'intro') { let b = R0; for (let q = 0; q < n; q++) { if (q === 0) b = R0; else if (q === n - 1) b = tr + (rnd() < 0.5 ? 1 : -1) * (rnd() < 0.8 ? 1 : 2); else b = near(b + (tr > b ? 2 : tr < b ? -2 : rnd() < 0.5 ? 3 : -3), pcs(h.q, h.r, q === 2 ? 'tone' : 'scale'), Math.sign(tr - b) || 1); while (b > 50) b -= 12; while (b < 28) b += 12; ev.push({ beat: at + start + q, i: 'bass', p: b, len: 0.96, v: 0.72 + rnd() * 0.12 }); if (rnd() < 0.09) ev.push({ beat: at + start + q + 0.5, i: 'bass', p: b, len: 0.3, v: 0.36 }); } bass = b; }
        else { const five = near(R0 + 7 > 48 ? R0 - 5 : R0 + 7, [mod(root + (h.q === 'h' ? 6 : 7), 12)]); if (T.feel === 'bossa') { ev.push({ beat: at + start, i: 'bass', p: R0, len: 1.4, v: 0.76 }); if (n === 4) ev.push({ beat: at + 1.5, i: 'bass', p: R0, len: 0.45, v: 0.5 }, { beat: at + 2, i: 'bass', p: five, len: 1.4, v: 0.7 }, { beat: at + 3.5, i: 'bass', p: five, len: 0.45, v: 0.5 }); } else { ev.push({ beat: at + start, i: 'bass', p: R0, len: n === 4 ? 1.9 : 1.8, v: 0.74 }); if (n === 4) ev.push({ beat: at + 2, i: 'bass', p: five, len: 1.8, v: 0.64 }); } bass = R0; }
        // 左手。前の和音からなるべく動かない形を選ぶ
        const base = Q[h.q].left.map((x) => mod(root + x, 12)); let best = null, m = 1e9; for (let s = 50; s < 62; s++) for (let inv = 0; inv < 4; inv++) { const v = [], o = [...base.slice(inv), ...base.slice(0, inv)]; let p = s; if (mod(s, 12) !== o[0]) continue; for (const x of o) { while (mod(p, 12) !== x) p++; v.push(p); p++; } const w = v.reduce((a, x, i) => a + Math.abs(x - voice[i]), 0) + (v[3] > 72 ? 20 : 0) + (v[3] - v[0] > 15 ? 12 : 0); if (w < m) { m = w; best = v; } } voice = best ?? voice;
        if (kind === 'intro' && bi < 2) return; for (const [b, l] of bar.length > 1 ? [[rnd() < 0.5 ? 0 : 0.5, 1.2]] : pick(comp)) { const v = 0.3 + rnd() * 0.12; voice.forEach((p, i) => ev.push({ beat: at + start + b + i * 0.004, i: 'piano', p, len: l, v: v * (i === 3 ? 1.12 : 1) })); }
      });
      // ブラシ。回しながら、2拍目と4拍目を軽くはたく
      if (T.feel === 'swing') { for (const q of [0, 2]) ev.push({ beat: at + q, i: 'swirl', len: 2, v: 0.5 }); for (const q of [1, 3]) ev.push({ beat: at + q, i: 'tap', v: 0.5 + rnd() * 0.15 }, { beat: at + q, i: 'chick', v: 0.5 }); if (kind !== 'intro') for (const q of [0, 1, 1.5, 2, 3, 3.5]) ev.push({ beat: at + q, i: 'ride', v: (q % 2 === 1 ? 0.42 : q % 1 ? 0.24 : 0.32) * (kind === 'solo' ? 1.1 : 0.8) }); if (rnd() < 0.16) ev.push({ beat: at + 2.5, i: 'tap', v: 0.3 }); }
      else if (T.feel === 'ballad') { for (const q of [0, 2]) ev.push({ beat: at + q, i: 'swirl', len: 2, v: 0.62 }); for (const q of [1, 3]) ev.push({ beat: at + q, i: 'chick', v: 0.32 }); if (bi % 8 === 0) ev.push({ beat: at, i: 'ride', v: 0.34 }); }
      else { for (let q = 0; q < 4; q += 0.5) ev.push({ beat: at + q, i: 'tap', v: q % 1 ? 0.2 : 0.3 }); for (const q of bi % 2 ? [1, 2.5] : [0, 1.5, 3]) ev.push({ beat: at + q, i: 'rim', v: 0.42 }); for (const q of [1, 3]) ev.push({ beat: at + q, i: 'chick', v: 0.3 }); }
    });
    beat += bars.length * 4;
  }
  // 拍を秒に直す。スウィングは裏拍を遅らせ、人が弾くようにわずかにずらす
  const spb = 60 / T.bpm, sw = T.feel === 'swing' ? 0.64 : T.feel === 'ballad' ? 0.58 : 0.5, warp = (b) => { const w = Math.floor(b), f = b - w; return (w + (f < 0.5 ? f * 2 * sw : sw + (f - 0.5) * 2 * (1 - sw))) * spb; }, lay = { piano: 0.006, vibe: 0.012, bass: -0.004, ride: 0 };
  const list = ev.map((e) => ({ ...e, t: Math.max(0, warp(Math.max(0, e.beat)) + (lay[e.i] ?? 0) + (e.lead ? 0.008 : 0) + (rnd() - 0.5) * 0.012), d: (e.len ?? 0) * spb })).sort((a, b) => a.t - b.t); return { list, sec: beat * spb + 3.5, name: T.feel, bpm: T.bpm };
}

/* ---- 楽器の音 ---- */
export const VOICES = {
  // 弦のずれ（高い倍音ほど少し高い）・ハンマーの位置・2段の減衰
  piano(s, m) { const f = hz(m), L = m < 60 ? 3.4 : 2.6, d = s.buf(L), B = 0.00035 * 2 ** ((m - 60) / 9), list = []; for (let n = 1; n < 34; n++) { const q = n * f * Math.sqrt(1 + B * n * n); if (q > 8500) break; const a = (Math.abs(Math.sin(n * Math.PI * 0.122)) + 0.06) / Math.pow(n, 0.85) * Math.exp(-q / 3300), t = (1.5 * 2 ** ((60 - m) / 20)) / (1 + 0.16 * n); list.push([q, a * 0.62, t * 0.28], [q * 1.0004, a * 0.24, t], [q * 0.99945, a * 0.2, t * 0.9]); } s.ring(d, 0.002, list); s.add(d, s.filter(s.noise(0.05, (t) => Math.exp(-t / 0.009)), 'low', 700 + f), 0, 0.12); s.ring(d, 0, [[110, 0.12, 0.02], [205, 0.09, 0.016]]); return s.level(d); },
  // 指ではじくコントラバス。はじいた直後だけ音がわずかに高い
  bass(s, m) { const f = hz(m), d = s.buf(2), ph = new Float64Array(13); for (let i = 0; i < d.length; i++) { const t = i / s.SR, g = f * (1 + 0.007 * Math.exp(-t / 0.035)); let v = 0; for (let n = 1; n < 13; n++) { ph[n] += (TAU * g * n * (1 + 0.00006 * n * n)) / s.SR; v += (Math.sin(ph[n]) * (Math.abs(Math.sin(n * 0.62)) + 0.1) * (n === 1 ? 1 : n === 2 ? 1.1 : 1.35 / n) * Math.exp((-t * (1 + n * 0.75)) / 0.95)); } d[i] = v * Math.min(1, t / 0.006); } s.add(d, s.filter(s.noise(0.05, (t) => Math.min(1, t / 0.003) * Math.exp(-t / 0.01)), 'band', 900, 0.7), 0, 0.5); s.ring(d, 0, [[98, 0.25, 0.05]]); return s.level(d); },
  vibe(s, m) { const f = hz(m), L = 3.2, d = s.ring(s.buf(L), 0.001, [[f, 1, 1.5], [f * 3.99, 0.2, 0.42], [f * 9.9, 0.05, 0.08], [f * 2.01, 0.03, 0.3]]); for (let i = 0; i < d.length; i++) d[i] *= 0.84 + 0.16 * Math.cos((TAU * 4.6 * i) / s.SR); s.add(d, s.filter(s.noise(0.02, (t) => Math.exp(-t / 0.004)), 'low', 1500), 0, 0.2); return s.level(d); },
  ride(s) { const d = s.buf(1.6), list = []; for (let i = 0; i < 46; i++) { const f = 420 * 1.075 ** i * (0.97 + Math.random() * 0.06); if (f > 13000) break; list.push([f, (f < 1500 ? 0.12 : 0.34) * Math.random(), 0.12 + 0.42 * Math.random()]); } s.ring(d, 0, list); s.ring(d, 0, [[5200, 0.6, 0.012], [3350, 0.5, 0.02]]); s.add(d, s.filter(s.noise(1.2, (t) => Math.exp(-t / 0.24)), 'high', 6200), 0, 0.22); return s.level(d); },
  tap(s) { const d = s.buf(0.22); s.add(d, s.filter(s.noise(0.2, (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.036)), 'band', 3100, 0.45), 0, 1); s.ring(d, 0.001, [[196, 0.2, 0.03], [330, 0.12, 0.02]]); return s.level(d); },
  chick(s) { return s.level(s.filter(s.noise(0.09, (t) => Math.min(1, t / 0.002) * Math.exp(-t / 0.013)), 'high', 5600)); },
  rim(s) { return s.level(s.ring(s.buf(0.12), 0.001, [[1720, 0.9, 0.011], [2560, 0.5, 0.008], [820, 0.5, 0.012], [410, 0.3, 0.014]])); },
  swirl(s) { const L = 1.7; return s.level(s.filter(s.noise(L, (t, u) => Math.sin(u * Math.PI) ** 1.2 * (0.6 + 0.4 * Math.sin(u * Math.PI * 2 - 0.6))), 'band', (u) => 2700 + 1500 * Math.sin(u * TAU), 0.5)); },
};
const MIX = { piano: 0.34, bass: 0.52, vibe: 0.27, ride: 0.05, tap: 0.11, chick: 0.05, rim: 0.09, swirl: 0.05 }, PAN = { piano: -0.22, bass: 0.06, vibe: 0.3, ride: 0.34, tap: 0.14, chick: 0.24, rim: 0.12, swirl: 0.1 };

export function makeBand(ctx, dest) {
  const s = makeSynth(ctx.sampleRate), made = new Map(), bus = {}, desk = ctx.createGain(), rev = ctx.createConvolver(), rg = ctx.createGain(); desk.connect(dest); rev.buffer = room(ctx, 1.8); rg.gain.value = 0.16; rev.connect(rg).connect(dest);
  for (const n in MIX) { const g = ctx.createGain(); g.gain.value = MIX[n]; let o = g; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = PAN[n]; o = g.connect(p); } o.connect(desk); if (n !== 'bass') o.connect(rev); bus[n] = g; }
  const tuned = (i) => i === 'piano' || i === 'vibe' || i === 'bass', near = (p) => Math.round(p / 3) * 3, key = (e) => (tuned(e.i) ? e.i + near(e.p) : e.i); // 3半音ごとに作り、あいだは速さで補う
  const get = (k) => { if (!made.has(k)) { const [, i, m] = k.match(/^([a-z]+)(\d*)$/), d = VOICES[i](s, +m), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); made.set(k, b); } return made.get(k); };
  const hit = (e, t) => { const src = ctx.createBufferSource(), g = ctx.createGain(), v = Math.pow(e.v, 1.35); let until = 0; src.buffer = get(key(e)); if (tuned(e.i)) src.playbackRate.value = 2 ** ((e.p - near(e.p)) / 12); else src.playbackRate.value = 0.97 + Math.random() * 0.06; if (e.i === 'swirl') src.playbackRate.value = 1.7 / Math.max(0.4, e.d); g.gain.setValueAtTime(v, t); let o = src; if (e.i === 'piano') { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + 5200 * v; o = src.connect(f); } // 弱く弾くと、やわらかい音になる
    if (tuned(e.i)) { const end = t + e.d, rel = e.i === 'bass' ? 0.05 : e.i === 'vibe' ? 0.22 : 0.09; g.gain.setValueAtTime(v, end); g.gain.setTargetAtTime(0.0001, end, rel); until = end + rel * 7; } o.connect(g).connect(bus[e.i]); src.start(t); if (until) src.stop(until); };
  let song = null, n = Math.floor(Math.random() * 4), i = 0, t0 = 0, seed = 0;
  return {
    hit, get song() { return song; },
    prepare(list) { return [...new Set(list.map(key))]; }, make: get,
    next(at, past) { const old = past && Date.now() - past.when < 60000 && past.seed ? past : null; if (old) n = old.n; seed = old?.seed ?? 1 + Math.floor(Math.random() * 1e9); song = writeTune(n++, seed); i = 0; desk.gain.setValueAtTime(song.name === 'ballad' ? 1.5 : 1, ctx.currentTime); t0 = at - (old ? Math.max(0, Math.min(old.pos, song.sec - 8)) : 0); return song; },
    where() { return { n: n - 1, seed, pos: ctx.currentTime - t0 }; },
    // 少し先の音までを予約する。遅れた分は飛ばす
    upTo(until) { if (!song) return; while (i < song.list.length && t0 + song.list[i].t < until) { const e = song.list[i++], t = t0 + e.t; if (t >= ctx.currentTime - 0.02) hit(e, Math.max(t, ctx.currentTime)); } if (i >= song.list.length && until > t0 + song.sec) this.next(t0 + song.sec + 2.5); },
  };
}
