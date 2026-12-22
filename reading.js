// 手に持って読む雑誌。画面に重ねて描くので、文字がにじまない。
import { play } from './type.js';
import * as THREE from 'three';
import { drawCover, drawArt } from './covers.js';
import { MAGAZINE } from './config.js';
import { ARTICLES } from './articles.js';

const W = 840, H = 1188, serif = '"Shippori Mincho B1", "Hiragino Mincho ProN", serif', gothic = '"Zen Kaku Gothic New", "Hiragino Sans", sans-serif';

function wrap(g, text, x, y, w, lh) {
  let line = '';
  for (const ch of text) { if (g.measureText(line + ch).width > w && !'。、）」'.includes(ch)) { g.fillText(line, x, y); y += lh; line = ch; } else line += ch; }
  if (line) g.fillText(line, x, y); return y + lh;
}
function pageCanvas(draw, no) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#fbf9f3'; g.fillRect(0, 0, W, H); g.fillStyle = '#1b1712'; g.textAlign = 'left'; draw(g);
  if (no) { g.fillStyle = '#6b6258'; g.font = `700 24px ${gothic}`; g.textAlign = 'center'; g.fillText(String(no), W / 2, H - 34); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function pagesFor(it, date) {
  const [bg, ink, ac] = it.c, head = `${it.h}時号`, text = ARTICLES[it.h];
  return [
    pageCanvas((g) => drawCover(g, W, H, it, { name: MAGAZINE.name, date })),
    pageCanvas((g) => { g.font = `700 26px ${gothic}`; g.fillText(head + '　いまの店内', 76, 116); g.font = `800 50px ${serif}`; wrap(g, it.mood + '。', 76, 210, 690, 76); g.fillStyle = bg; g.fillRect(76, 420, 688, 520); g.save(); g.translate(240, 500); g.scale(3.6, 3.6); drawArt(g, it.h, it.c); g.restore(); g.fillStyle = '#1b1712'; g.font = `500 30px ${gothic}`; wrap(g, 'この号は、いま店にいる人の一歩となりにある話を集めました。', 76, 1010, 688, 46); }, 2),
    pageCanvas((g) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = ink; g.font = `700 28px ${gothic}`; g.fillText('一歩となり', 76, 116); g.font = `800 76px ${serif}`; it.topic.forEach((t, i) => g.fillText(t, 76, 250 + i * 104, 690)); g.font = `500 34px ${serif}`; wrap(g, it.lead, 76, 540, 660, 60); g.save(); g.translate(330, 700); g.scale(4, 4); drawArt(g, it.h, it.c); g.restore(); }, 3),
    pageCanvas((g) => { g.font = `700 26px ${gothic}`; g.fillText('読みもの（見本の記事）', 76, 116); g.font = `800 52px ${serif}`; it.topic.forEach((t, i) => g.fillText(t, 76, 208 + i * 70, 690)); g.font = `500 31px ${serif}`; let y = 380; for (const p of text.slice(0, 2)) y = wrap(g, '　' + p, 76, y, 690, 54) + 12; }, 4),
    pageCanvas((g) => { g.font = `500 31px ${serif}`; let y = 130; for (const p of text.slice(2)) y = wrap(g, '　' + p, 76, y, 690, 54) + 12; g.fillStyle = ac; g.fillRect(76, y + 30, 120, 8); g.fillStyle = '#1b1712'; g.font = `700 28px ${gothic}`; wrap(g, '読み終えたら、となりの席の人に一つだけ話してみてください。', 76, y + 100, 690, 46); }, 5),
    pageCanvas((g) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = ink; g.textAlign = 'center'; g.font = `800 58px ${serif}`; g.fillText('次の号は、', W / 2, 470); g.fillText(it.h < 20 ? `${it.h + 1}時に出ます。` : 'あすの10時に出ます。', W / 2, 560); g.font = `700 30px ${gothic}`; g.fillText(`一冊 ${MAGAZINE.price}円`, W / 2, 700); }),
  ];
}

// 紙の1ページ。横 NU × 縦 NV の網目を、めくれ具合に合わせて曲げる
const PW = 0.21, PH = 0.297, NU = 40, NV = 14, clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
const hump = (s) => 0.0085 * (1 - Math.exp(-s * 13)) * (1 - 0.62 * s) - 0.0045 * Math.exp(-s * 16); // とじ目で沈み、少しふくらむ
function sheet() {
  const g = new THREE.BufferGeometry(), n = (NU + 1) * (NV + 1), uv = new Float32Array(n * 2), ix = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { uv.set([i / NU, j / NV], (j * (NU + 1) + i) * 2); if (i < NU && j < NV) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1; ix.push(a, b, c + 1, a, c + 1, c); } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
// at(v) → [とじ目での向き, 外側へ向かう曲がり]。向きは 0 が右のページ、π が左のページ
function bend(g, at) {
  const P = g.attributes.position; let k = 0;
  for (let j = 0; j <= NV; j++) { const v = j / NV, [a, b] = at(v); let x = 0, z = 0; for (let i = 0; i <= NU; i++) { const s = i / NU, q = clamp(a + b * (Math.pow(s, 1.25) - 0.34), 0, Math.PI), c = Math.cos(q); if (i) { x += (c * PW) / NU; z += (Math.sin(q) * PW) / NU; } P.setXYZ(k++, x, (v - 0.5) * PH, z + hump(s) * Math.abs(c)); } }
  P.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
}
const paper = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false,
  uniforms: { A: { value: null }, B: { value: null }, hasA: { value: 0 }, hasB: { value: 0 }, sh0: { value: new THREE.Vector4(0, 0, 0, 0) }, shTop: { value: new THREE.Vector2() }, flip: { value: 0 }, gloss: { value: 1 } },
  vertexShader: 'varying vec2 u;varying vec3 n,p,o;void main(){u=uv;o=position;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}',
  // A は表（右ページの面）、B は裏。sh0 は上でめくれている紙の影: x=端の位置 y=浮き z=濃さ
  fragmentShader: `uniform sampler2D A,B;uniform float hasA,hasB,flip,gloss;uniform vec4 sh0;uniform vec2 shTop;varying vec2 u;varying vec3 n,p,o;
    void main(){bool f=gl_FrontFacing;if(flip>.5)f=false;vec2 m=vec2(1.-u.x,u.y);vec3 w=vec3(.93,.915,.87);vec3 a=mix(w,texture2D(A,u).rgb,hasA),b=mix(w,texture2D(B,m).rgb,hasB);
      vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;vec3 L=normalize(vec3(-.34,.42,.84)),V=normalize(-p),H=normalize(L+V);float d=dot(N,L)/L.z;
      vec3 c=f?a:b,back=f?b:a;c*=mix(vec3(1.),back,.05);                      // 裏の刷りが、うっすら透ける
      float through=clamp(-dot(N,normalize(vec3(.75,.1,.35))),0.,1.);c*=.38+.59*clamp(d,0.,1.14);c+=back*vec3(1.,.86,.66)*through*.10;
      c+=vec3(1.,.95,.86)*(pow(max(dot(N,H),0.),60.)*.055)*gloss;
      c*=1.-.42*exp(-u.x*24.);c*=1.-.10*smoothstep(.985,1.,u.x);
      if(sh0.z>0.){float e=mix(sh0.x,shTop.x,u.y),h=mix(sh0.y,shTop.y,u.y),x=o.x*sign(sh0.w),soft=.004+h*.36;c*=1.-sh0.z*(1.-smoothstep(e-soft,e+soft,x))*(.35+.65*exp(-h*7.));}
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` });

export function createReader(renderer) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.05, 10), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  camera.position.set(0, 0, 1); const book = new THREE.Group(); book.rotation.x = -0.2; scene.add(book);
  const page = () => { const m = new THREE.Mesh(sheet(), paper()); m.frustumCulled = false; book.add(m); return m; };
  const right = page(), left = page(), leaf = page(); bend(right.geometry, () => [0, 0]); bend(left.geometry, () => [Math.PI, 0]); left.material.uniforms.flip.value = 0; leaf.visible = false; leaf.position.z = 0.0009;
  // 下に重なっているページの小口と、本の影
  const edge = (side) => [1, 2, 3].map((k) => { const m = new THREE.Mesh(side > 0 ? right.geometry : left.geometry, new THREE.MeshBasicMaterial({ color: k % 2 ? 0xb9b2a2 : 0xe6e0d2, side: THREE.DoubleSide, toneMapped: false })); m.position.set(side * 0.0011 * k, -0.0005 * k, -0.0009 * k); m.frustumCulled = false; book.add(m); return m; }), edges = { r: edge(1), l: edge(-1) };
  const spine = new THREE.Mesh(new THREE.PlaneGeometry(0.012, PH), new THREE.MeshBasicMaterial({ color: 0x5a5044, toneMapped: false })); spine.position.z = -0.0062; book.add(spine);
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; { const g = sc.getContext('2d'); g.filter = 'blur(9px)'; g.fillStyle = '#000'; g.fillRect(22, 22, 84, 84); }
  const under = (x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(PW * 1.5, PH * 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false })); m.position.set(x, -0.012, -0.02); m.renderOrder = -1; book.add(m); return m; }, su = { r: under(PW / 2 + 0.006), l: under(-PW / 2 + 0.006) };
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: 0x0b0705, transparent: true, opacity: 0.45, depthWrite: false })); dim.position.z = -0.3; dim.renderOrder = -2; scene.add(dim);
  let pages = [], i = 0, one = false, turn = null, open = false, scale = 1, queue = 0, unit = 1;
  const set = (m, a, b) => { const u = m.material.uniforms; m.visible = !!(a || b); u.A.value = a ?? null; u.B.value = b ?? null; u.hasA.value = a ? 1 : 0; u.hasB.value = b ? 1 : 0; };
  function layout() { // 縦長の画面では1ページずつ、横長では見開き
    const s = renderer.getSize(new THREE.Vector2()), a = s.x / s.y; camera.aspect = a; camera.updateProjectionMatrix(); one = a < 1.05;
    const h = 2 * Math.tan(THREE.MathUtils.degToRad(17)), w = h * a; scale = Math.min((h * 0.8) / PH, (w * 0.94) / (one ? PW : PW * 2)); book.scale.setScalar(scale); book.position.y = h * 0.05; unit = w / scale;
  }
  const step = () => (one ? 1 : i === 0 ? 1 : 2), before = () => (one || i === 1 ? i - 1 : Math.max(0, i - 2)), R = (k) => (one || k === 0 ? pages[k] : pages[k + 1]), L = (k) => (one || k === 0 ? null : pages[k]);
  const rest = (k) => (one || k === 0 ? -PW / 2 : R(k) ? 0 : PW / 2); // 表紙と裏表紙は、画面のまん中に置く
  const lay = (l, r) => { set(left, null, L(l)); set(right, R(r), null); if (one) left.visible = false; const n = pages.length - 1, last = (k) => (one ? k : k === 0 ? 0 : k + 1); edges.r.forEach((m, k) => (m.visible = right.visible && k < Math.ceil((n - last(r)) / 2))); edges.l.forEach((m, k) => (m.visible = left.visible && k < Math.floor(l / 2))); su.r.visible = right.visible; su.l.visible = left.visible; spine.visible = left.visible && right.visible; };
  const calm = () => { for (const m of [left, right]) m.material.uniforms.sh0.value.z = 0; };
  function show() { leaf.visible = false; calm(); lay(i, i); book.position.x = rest(i) * scale; }
  // a=紙が右にあるときの見開き、b=左へめくったあとの見開き。p は 0(右)→1(左)
  function begin(dir, y = 0.2) {
    const a = dir > 0 ? i : before(), b = dir > 0 ? i + step() : i; if (turn || (dir > 0 ? b >= pages.length : i === 0)) return false;
    play('lift'); if (!hold) play('page', { at: 0.06, rate: a === 0 || b === pages.length - 1 ? 0.82 : 1 }); lay(a, b); set(leaf, R(a), L(b)); turn = { a, b, dir, p: dir > 0 ? 0 : 1, y, curl: 0, held: false, goal: dir > 0 ? 1 : 0, t: 0, from: dir > 0 ? 0 : 1, lead: dir, stiff: a === 0 || b === pages.length - 1 ? 0.62 : 1 }; if (still) { i = turn.goal ? b : a; turn = null; show(); return true; } pose(); return true;
  }
  function pose() {
    const { p, y, curl, stiff } = turn, tw = Math.sin(Math.PI * p) * 0.34 * stiff * (turn.held ? 1 : 0.75) * turn.lead, th = Math.PI * p;
    bend(leaf.geometry, (v) => { const near = 1 - ((v - y) / Math.max(y, 1 - y)) ** 2; return [th + tw * (near - 0.5), curl * (0.72 + 0.56 * near)]; });
    const P = leaf.geometry.attributes.position, lo = NU, hi = NV * (NU + 1) + NU, dark = 0.78 * Math.pow(Math.sin(Math.PI * clamp(p, 0, 1)), 0.45);
    // めくれている紙が、下のページに落とす影（光は左上から）
    for (const [m, sg] of [[right, 1], [left, -1]]) { const u = m.material.uniforms, e = (k) => sg * P.getX(k) + P.getZ(k) * 0.62 * sg; u.sh0.value.set(e(lo), P.getZ(lo), dark, sg); u.shTop.value.set(e(hi), P.getZ(hi)); }
    book.position.x = lerp(rest(turn.a), rest(turn.b), smooth(p, 0, 1)) * scale; leaf.visible = !(one && p > 0.985);
  }
  function finish() { play('settle', { rate: turn.stiff < 1 ? 0.8 : 1 }); i = turn.p > 0.5 ? turn.b : turn.a; turn = null; show(); if (queue) { const q = queue; queue = 0; begin(q); } }
  // 手を離したら、近いほうへ倒す
  function let_go(goal) { if (Math.abs(goal - turn.p) > 0.2) play('page', { k: 0.5 + 0.5 * Math.abs(goal - turn.p), rate: turn.stiff < 1 ? 0.85 : 1.05 }); turn.held = false; turn.goal = goal; turn.from = turn.p; turn.t = 0; turn.dir = goal ? 1 : -1; }
  let hold = null;
  return {
    get open() { return open; }, get page() { return i; }, get turn() { return turn; },
    start(p) { pages.forEach((t) => t.dispose()); pages = p; i = 0; open = true; turn = hold = null; queue = 0; layout(); show(); },
    close() { open = false; hold = null; },
    next() { if (turn) queue = 1; else begin(1); }, prev() { if (turn) queue = -1; else begin(-1); },
    get atEnd() { return i + step() >= pages.length; },
    // 指でつかんでめくる。x・y は画面の左上を 0、右下を 1 とした位置
    grab(x, y) { if (!turn) hold = { x, y, v: 0, last: x, start: x }; },
    drag(x, y) {
      if (!hold) return; if (!turn) { const d = x - hold.start; if (Math.abs(d) < 0.012) return; if (!begin(d < 0 ? 1 : -1, clamp(1 - (hold.y - 0.1) / 0.8, 0, 1))) { hold = null; return; } if (!turn) { hold = null; return; } turn.held = true; turn.want = turn.p; hold.start = x; hold.p = turn.p; }
      // 引いた長さを、紙の端が弧を描いて進む角度に直す
      const w = one ? 1.15 : 1.9, c0 = Math.cos(Math.PI * hold.p), c = clamp(c0 + ((x - hold.start) * unit) / (PW * w) * 2, -1, 1); turn.want = Math.acos(c) / Math.PI; hold.v = lerp(hold.v, x - hold.last, 0.5); hold.run = (hold.run ?? 0) + Math.abs(x - hold.last); if (hold.run > 0.045) { hold.run = 0; play('rustle', clamp(Math.abs(hold.v) * 40, 0.35, 1.3)); } hold.last = x; // 動かした分だけ、紙が鳴る
    },
    release() { const h = hold; hold = null; if (!h || !turn?.held) return false; const p = turn.want; let_go(h.v < -0.004 ? 1 : h.v > 0.004 ? 0 : p > 0.5 ? 1 : 0); return true; },
    update(dt) {
      if (!open) return; const a = one; layout(); if (a !== one) { if (!one && i > 0 && i % 2 === 0) i--; turn = hold = null; show(); }
      if (!turn) { book.position.x = rest(i) * scale; return; }
      if (hold) hold.v *= Math.exp(-dt * 12); // 止めてから離したときは、勢いなしとみなす
      const k = turn; let bendTo, lead;
      if (k.held) { k.p = lerp(k.p, k.want, 1 - Math.exp(-dt * 22)); const s = Math.sin(Math.PI * k.p), dirn = k.dir; bendTo = dirn * (0.35 + 1.55 * s) * (dirn > 0 ? 1 - 0.55 * k.p : 0.45 + 0.55 * k.p); lead = dirn; }
      else { // 端をつまんで持ち上げ → 先に倒れて → 空気を抱えながら、とじ目から外へ着く
        const span = Math.abs(k.goal - k.from), sec = Math.max(0.35, (queue ? 0.5 : 0.95) * Math.pow(span, 0.7)); k.t = Math.min(1, k.t + dt / sec); const e = k.from === 0 || k.from === 1 ? k.t * k.t * (3 - 2 * k.t) : 1 - Math.pow(1 - k.t, 2.2); k.p = lerp(k.from, k.goal, e); const q = k.goal ? k.p : 1 - k.p;
        bendTo = k.dir * 2.15 * Math.pow(Math.sin(Math.PI * clamp(q, 0, 1)), 0.75) * (1 - 1.6 * smooth(q, 0.34, 0.8)); lead = k.dir * (1 - 1.5 * smooth(q, 0.4, 0.85)); }
      k.curl = lerp(k.curl, bendTo * k.stiff, 1 - Math.exp(-dt * 16)); k.lead = lead; pose(); if (!k.held && k.t >= 1) finish();
    },
    render() { if (!open) return; const auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.clearDepth(); renderer.render(scene, camera); renderer.autoClear = auto; },
  };
}
