// 音のしくみ。効果音（foley.js）とジャズ（jazz.js）を、場所や距離に合わせて鳴らす。
import { makeFoley, makeSynth, room, typewriter } from './foley.js';
import { makeBand } from './jazz.js';
const store = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch { return null; } }, keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
let ctx = null, out = null, hits = null, foley = null, wet = null, on = keep('sound1') !== '0', quiet = true, lastKey = 0; const marks = new Set();
const ready = () => on && ctx?.state === 'running', tell = () => { quiet = ctx?.state !== 'running'; marks.forEach((f) => f()); if (!quiet) { rain(rainOn); music(musicAt); } };
const tape = fetch(new URL('assets/typewriter.m4a', import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))); tape.catch(() => {}); // 本物のタイプライターの録音
function wake() { // 画面に触れるまで、音を出させてくれないブラウザがある
  if (!on) return; if (!ctx) { const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return; ctx = new A({ latencyHint: 'interactive' }); ctx.onstatechange = tell; out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 4; out.attack.value = 0.004; out.release.value = 0.18; const v = ctx.createGain(); v.gain.value = 1; out.connect(v).connect(ctx.destination); wet = ctx.createConvolver(); wet.buffer = room(ctx); wet.connect(out); hits = ctx.createDynamicsCompressor(); hits.threshold.value = -5; hits.ratio.value = 6; hits.attack.value = 0.003; hits.release.value = 0.08; hits.connect(v); foley = makeFoley(ctx, hits, wet); /* 打つ音で音楽がへこまないよう、別の道にする */ tape.then((d) => typewriter(ctx, d)).then(foley.use).catch(() => {}); foley.warm(['page', 'settle', 'lift', 'drop', 'latch', 'creak', 'doorbell', 'wood', 'stone', 'chair', 'sit', 'shut']); }
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); else if (quiet) tell();
}
for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { capture: true, passive: true });
setTimeout(wake); // 前の画面で押していれば、押さなくても続けて鳴る
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });
// 効果音。o は強さの数か、{ k, pan, far, rate, at }
export function play(name, o = {}) { if (!ready()) return; if (name === 'key') { const n = performance.now(); if (n - lastKey < 48) return; lastKey = n; } foley.play(name, typeof o === 'number' ? { k: o } : o); }
// 雨。1=外、0.35=店内（窓ごしにこもる）、0=なし
let rainOn = 0, rg = null, rf = null;
export function rain(v) { rainOn = v; if (!ready() || (!v && !rg)) return; if (!rg) { const s = makeSynth(ctx.sampleRate), n = 5, d = s.buf(n), src = ctx.createBufferSource(), b = ctx.createBuffer(1, d.length, ctx.sampleRate); s.add(d, s.filter(s.filter(s.noise(n, () => 1), 'low', 5200, 0.5), 'high', 320, 0.6), 0, 0.34); s.add(d, s.filter(s.crackle(n, () => 420, () => 1), 'band', 2600, 0.7), 0, 1.2); s.add(d, s.filter(s.crackle(n, () => 34, () => 1), 'band', 1150, 2), 0, 3); const f = Math.floor(ctx.sampleRate * 0.05); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[d.length - f + i] * (1 - k); } b.copyToChannel(s.level(d, 0.8), 0); src.buffer = b; src.loop = true; src.loopEnd = n - 0.05; rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 900; rg = ctx.createGain(); rg.gain.value = 0; src.connect(rf).connect(rg).connect(out); src.start(); }
  rg.gain.setTargetAtTime(v * 0.24, ctx.currentTime, 0.5); rf.frequency.setTargetAtTime(v > 0.6 ? 9000 : 1100, ctx.currentTime, 0.4); }
// ジャズ。近さ 1=店内、0.3=扉の外（低い音だけがもれる）、0=なし
let musicAt = 0, musicOn = keep('music1') !== '0', band = null, mg = null, mf = null, timer = 0, todo = [];
export function music(v) {
  musicAt = v; if (!ready()) return; const want = musicOn ? v : 0; if (!want && !band) return;
  if (!band) { mg = ctx.createGain(); mg.gain.value = 0; mf = ctx.createBiquadFilter(); mf.type = 'lowpass'; mf.Q.value = 0.4; mf.frequency.value = 500; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 62; hp.connect(mf).connect(mg).connect(out); band = makeBand(ctx, hp); let past = null; try { past = JSON.parse(store('jazz')); } catch {} const song = band.next(ctx.currentTime + 0.6, past); todo = band.prepare(song.list); let name = song; // 前の画面で流れていた曲の、続きから
    timer = setInterval(() => { if (!ready()) return; const t = performance.now(); if (band.song !== name) { name = band.song; todo = band.prepare(name.list); } while (todo.length && performance.now() - t < 9) band.make(todo.shift()); band.upTo(ctx.currentTime + 0.9); }, 160); addEventListener('pagehide', () => store('jazz', JSON.stringify({ ...band.where(), when: Date.now() }))); }
  mg.gain.setTargetAtTime(want ? 0.3 + 0.5 * want : 0, ctx.currentTime, 0.45); mf.frequency.setTargetAtTime(want > 0.9 ? 7200 : 260 + 5200 * want ** 2.6, ctx.currentTime, 0.45);
}
export const musicButton = (b, draw) => { const show = () => { b.setAttribute('aria-pressed', musicOn); draw(b, musicOn); }; b.addEventListener('click', () => { musicOn = !musicOn; keep('music1', musicOn ? '1' : '0'); music(musicAt); show(); }); show(); };
// 音を出す・消すボタン。まだ鳴っていないときの一押しは「音を出す」になる
export function soundButton(b, draw) { let asked = false; const show = () => { const now = on && !quiet; b.setAttribute('aria-pressed', now); b.classList.toggle('quiet', !now); draw(b, now); }; for (const e of ['pointerdown', 'keydown']) b.addEventListener(e, () => (asked = on && quiet), true); marks.add(show); b.addEventListener('click', () => { on = asked || !on; asked = false; keep('sound1', on ? '1' : '0'); if (on) { wake(); setTimeout(() => { play('ding'); b.dispatchEvent(new Event('soundon')); }, 120); } else ctx?.suspend(); tell(); }); show(); }
