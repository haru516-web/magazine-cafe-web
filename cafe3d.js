// 店内の3D。光は Blender で計算して焼き付け、映り込みだけをその場で計算する。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { filterMaterial } from './filters.js';
import { MAGAZINE, ISSUES } from './config.js';
import { drawCover, drawArt } from './covers.js';
import { LITE, asset } from './lite.js';

const $ = (s) => document.querySelector(s), K = 5; // K は 3d/export.py と同じ値
const VIEWS = {
  全体: { p: [0, 13.1, 13.4], t: [0, 0, -0.35], orbit: true },
  入口: { p: [0.3, 1.55, 3.7], t: [-0.6, 1.25, -3] },
  窓ぎわの席: { p: [-4.6, 1.3, 1.5], t: [-6.7, 1.0, -1.0] },
  大テーブル: { p: [-1.0, 1.45, 1.55], t: [-3.0, 0.75, -1.2] },
  雑誌の棚: { p: [-1.3, 1.62, -1.75], t: [-1.3, 1.62, -4.6] },
  カウンター: { p: [2.2, 1.5, -1.9], t: [4.4, 1.2, -4.2] },
};
const HOUR = 36, OPEN = 10, LAST = 20;
const PH = [[0, '新しい号の時間', '店員が刷りたての号を持って、席を回ります。'], [0.56, '読む時間', '店のあちこちで、同じ号が開かれています。'], [0.84, 'もうすぐ正時', 'つぎの一冊を待つ、そわそわする時間です。']];

// game を渡すと、時間・店員・カメラは呼んだ側が動かす（来店の体験ページ用）
export async function start({ setIssue, onIssue, first, date, game }) {
  const stage = $('#stage'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 860;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.3;
  stage.prepend(renderer.domElement);
  if (LITE) { // ページを離れたら描画のメモリをすぐ返す。「戻る」で戻ってきたら読み込み直す
    addEventListener('pagehide', () => { renderer.setAnimationLoop(null); renderer.forceContextLoss(); }); addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
  }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.05, 80), freed = new Set();

  // 読み込み（受け取った量で進み具合を出す）
  const draco = new DRACOLoader().setDecoderPath('./vendor/draco/').setWorkerLimit(LITE ? 2 : 4), gl = new GLTFLoader().setDRACOLoader(draco), got = {};
  const files = { cafe: 'cafe.glb', staff: 'staff.glb', A: 'light_A.webp', B: 'light_B.webp', C: 'light_C.webp' }, size = {};
  const prog = () => { const v = Object.values(got).reduce((a, b) => a + b, 0), n = Object.values(size).reduce((a, b) => a + b, 0); if (Object.keys(size).length === 5) $('.bar i').style.width = Math.min(100, (v / n) * 100) + '%'; };
  const buf = async (k) => { const r = await fetch(asset(files[k])); if (!r.ok) throw Error(files[k]); size[k] = +r.headers.get('content-length') || 1; const rd = r.body.getReader(), out = []; got[k] = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; out.push(value); got[k] += value.length; prog(); } return new Blob(out); };
  const lm = async (k) => { const b = await createImageBitmap(await buf(k), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(b); t.flipY = false; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const glb = async (k) => gl.parseAsync(await (await buf(k)).arrayBuffer(), './assets/');
  const [cafe, staffG, A, B, C] = await Promise.all([glb('cafe'), glb('staff'), lm('A'), lm('B'), lm('C')]), LM = { A, B, C };

  // 床の映り込み。床を鏡に見立てた逆さのカメラで描き、ぼかして床に重ねる
  const mirror = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) }), mcam = new THREE.PerspectiveCamera(), mu = { value: mirror.texture }, ms = { value: new THREE.Vector2(1, 1) }, ma = { value: 1 }, flip = new THREE.Matrix4().makeScale(1, -1, 1); mcam.matrixAutoUpdate = false; let floor = null;
  // 焼いた光を各部に割り当てる
  const parts = {}, todays = [], done = new Map(); scene.add(cafe.scene);
  const top = (o) => { while (o.parent && o.parent !== cafe.scene) o = o.parent; return o.name; };
  cafe.scene.traverse((o) => {
    if (!o.isMesh) return; const n = top(o), [S, g] = n.split('_'); o.matrixAutoUpdate = false; o.updateMatrix();
    if (S === 'today') { o.material = new THREE.MeshBasicMaterial({ map: o.material.map, color: 0x8f8a80 }); todays[+g] = o; return; }
    (parts[g] ??= []).push(o);
    const id = o.material.uuid + S;
    if (!done.has(id)) {
      const m = o.material.clone(), nm = m.name.split('.')[0]; done.set(id, m);
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
      const two = ['lace', 'doily', 'linen', 'spread', 'cover14', 'covers', 'tent', 'page', 'frost', 'glass', 'outside', 'lampglass', 'menu'].includes(nm) || S === 'C'; m.side = two ? THREE.DoubleSide : THREE.FrontSide;
      if (S === 'fx') {
        if (nm === 'lace' || nm === 'doily') { m.transparent = false; m.alphaTest = 0.4; m.alphaToCoverage = true; if (nm === 'lace') { m.emissive.set(0xffdfb4); m.emissiveMap = m.map; m.emissiveIntensity = 0.5; } else { m.emissive.set(0xfff0d8); m.emissiveMap = m.map; m.emissiveIntensity = 0.3; } }
        else if (nm === 'glass' || nm === 'frost') { m.transparent = true; m.depthWrite = false; m.roughness = nm === 'glass' ? 0.05 : 0.5; }
      } else {
        m.lightMap = LM[S]; m.lightMapIntensity = K * Math.PI;
        m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          #ifdef USE_LIGHTMAP
            irradiance = lightMapIrradiance;
            radiance *= clamp(dot(lightMapIrradiance, vec3(.3, .55, .15)) * .55 + .06, 0.0, 1.0);
          #endif`); };
        if (nm === 'floor') { floor = o; const base = m.onBeforeCompile; m.onBeforeCompile = (s) => { base(s); s.uniforms.mir = mu; s.uniforms.mres = ms; s.uniforms.mamt = ma; s.uniforms.mdep = { value: mirror.depthTexture }; s.uniforms.minv = { value: mcam.projectionMatrixInverse };
          s.fragmentShader = `uniform sampler2D mir;uniform highp sampler2D mdep;uniform mat4 minv;uniform vec2 mres;uniform float mamt;
          float mirDist(vec2 p) { vec4 v = minv * vec4(vec3(p, texture2D(mdep, p).r) * 2.0 - 1.0, 1.0); return min(length(v.xyz / v.w), 30.0); }
` + s.fragmentShader.replace('radiance *=', 'radiance *= 0.0 *').replace('#include <opaque_fragment>', `
            vec3 vd = normalize(vViewPosition), gn = normalize(vNormal); vec2 q = gl_FragCoord.xy / mres; q.y = 1.0 - q.y; q += (normal - gn).xy * .05;
            float fr = .06 + 1.0 * pow(1.0 - clamp(dot(gn, vd), 0.0, 1.0), 2.4); vec3 rf = vec3(0.0); float near0 = length(vViewPosition), far0 = 0.0, wt = 0.0;
            // 床から離れた物ほど、大きく、たてに長くにじませる（椅子の脚もとはくっきり、棚の本は色だけ）
            for (int a = -1; a <= 1; a++) far0 += mirDist(q + vec2(0.0, float(a) * .012)) / 3.0;
            float off = max(far0 - near0, 0.0), rad = .003 + .06 * off / max(far0, .1); vec2 sp = vec2(mres.y / mres.x, 2.6) * rad; float lod = clamp(log2(rad * mres.y * .5 * .55), 0.0, 6.0);
            for (int a = -2; a <= 2; a++) for (int b = -3; b <= 3; b++) { vec2 k = vec2(float(a) / 2.0, float(b) / 3.0); float w = exp(-2.0 * dot(k, k)); rf += textureLod(mir, clamp(q + k * sp, .002, .998), lod).rgb * w; wt += w; }
            rf = min(rf / wt, vec3(4.0)) * mix(.55, 1.0, exp(-off * .45));
            outgoingLight += rf * fr * mamt * (1.15 - roughnessFactor * .6);
            #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'floor'; }
      }
    }
    o.material = done.get(id); if (S === 'fx' && /glass|frost/.test(o.material.name)) o.renderOrder = 2;
  });

  // 席の案内カードは、時間に合わせて刷り直す
  const tc = document.createElement('canvas'); tc.width = 512; tc.height = 724; const tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace; tt.flipY = false; tt.anisotropy = 8;
  for (const m of done.values()) if (m.name.split('.')[0] === 'tent') { tt.wrapS = m.map.wrapS; tt.wrapT = m.map.wrapT; m.map = tt; }
  // 店員と、手に持つ号
  const staff = staffG.scene, sp = new THREE.Group(); sp.add(staff); scene.add(sp);
  staff.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; const m = o.material; m.envMapIntensity = 1.2; m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 wn = inverseTransformDirection(geometryNormal, viewMatrix); irradiance = irradiance * .5 + vec3(1.5, 1.16, .8) * (.75 + .45 * wn.y - .3 * wn.x); }`); }; // 動く人には光を焼き付けられないので、店内の平均の明るさを足す
      if (/hair|braid|eyelash|eyebrow/i.test(o.name + m.name)) { m.transparent = false; m.depthWrite = true; m.alphaTest = 0.35; m.alphaToCoverage = true; m.side = THREE.DoubleSide; } } });
  const mixer = new THREE.AnimationMixer(staff), clip = staffG.animations[0], fps = 24;
  const walk = mixer.clipAction(THREE.AnimationUtils.subclip(clip, 'walk', 0, 24, fps)).play(), idle = mixer.clipAction(THREE.AnimationUtils.subclip(clip, 'idle', 30, 40, fps)).play(); idle.timeScale = 0.12; walk.timeScale = 1.05; walk.weight = 0;
  const cc = document.createElement('canvas'); cc.width = 420; cc.height = 594; const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace; ct.anisotropy = 8;
  const fan = new THREE.Group(), fm = new THREE.MeshBasicMaterial({ map: ct, color: 0x9a948a, side: THREE.DoubleSide });
  for (let k = 0; k < 4; k++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), fm); q.position.set(0.045 * (k - 1.5), 0, 0.005 * k); q.rotation.z = (1.5 - k) * 0.14; fan.add(q); }
  fan.position.set(0, 1.12, 0.32); fan.rotation.x = -0.42; sp.add(fan);
  const sh = document.createElement('canvas'); sh.width = sh.height = 128; { const g = sh.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, '#000b'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.006; sp.add(blob);

  // 店の真ん中から見た景色を映り込みに使う
  sp.visible = false; const crt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true }), cube = new THREE.CubeCamera(0.1, 40, crt); cube.position.set(0, 1.5, 0.2);
  scene.background = new THREE.Color(0x140d09); const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cube.update(renderer, scene); renderer.toneMapping = tm;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromCubemap(crt.texture).texture; sp.visible = true;

  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.14, 0.6, 1.25); comp.addPass(bloom); comp.addPass(new OutputPass());
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, v: { value: 1 }, tone: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tDiffuse;uniform float v;uniform vec3 tone;varying vec2 u;void main(){vec3 c=texture2D(tDiffuse,u).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.2);c*=vec3(1.035,1.,.93)*tone;c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.62);float d=length(u-.5);c*=1.-v*smoothstep(.35,.85,d)*.42;gl_FragColor=vec4(c,1.);}' }); comp.addPass(grade);
  const lens = new ShaderPass(filterMaterial('')), lensRes = new THREE.Vector2(); lens.enabled = false; comp.addPass(lens);
  const setLens = (id) => { lens.enabled = !!id; lens.material = filterMaterial(id); lens.uniforms = lens.material.uniforms; }, lensWin = (x = 0, y = 0, w = 1, h = 1) => lens.uniforms.win?.value.set(x, y, w, h);

  // カメラ。外から見おろす out と、店内を歩く in の2つ。どちらもドラッグで見まわし、押した場所へ行く
  const cv = renderer.domElement, EYE = 1.55, clampN = THREE.MathUtils.clamp, base = { d: 1 };
  let mode = 'out', fly = null, yaw = 0, pitch = 0, az = 0, pol = 0, dist = 1, vy = 0, vp = 0, push = 0, active = false, full = false;
  const oT = new THREE.Vector3(...VIEWS.全体.t), pos = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), v3 = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  cv.tabIndex = 0; cv.setAttribute('aria-label', '店内の3D。矢印キーでも歩けます'); cv.style.touchAction = 'pan-y';
  const fovOf = (m) => (m === 'out' ? 34 : camera.aspect < 1 ? 68 : 54);
  const limit = (p) => { p.x = clampN(p.x, -6.1, 6.3); p.z = clampN(p.z, -3.3, 4.1); if (p.x > 1.3 && p.z < -1.9) p.z = -1.9; return p; }; // 壁とカウンターの手前で止まる
  function pose(m, o) { // その状態でのカメラの位置と向き
    if (m === 'out') { v3.set(Math.sin(az) * Math.sin(pol), Math.cos(pol), Math.cos(az) * Math.sin(pol)).multiplyScalar(dist).add(oT); o.p.copy(v3); o.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(v3, oT, new THREE.Vector3(0, 1, 0))); }
    else { o.p.copy(pos); o.q.setFromEuler(eu.set(pitch, yaw, 0)); }
    return o;
  }
  const cur = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, near = (a, b) => b + Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const mark = (n) => document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', b.textContent === n));
  function go(m, set, sec, now) { const a = { p: camera.position.clone(), q: camera.quaternion.clone(), f: camera.fov }; mode = m; set(); vy = vp = push = 0; fly = { a, s: now || still ? 1 : 0, sec }; }
  function place(name, now) {
    const v = VIEWS[name], p = v3.set(...v.p).clone(), t = new THREE.Vector3(...v.t); mark(name);
    if (v.orbit) { const d = p.sub(t); base.d = d.length() * Math.max(1, (camera.aspect < 1 ? 1.32 : 1.5) / camera.aspect); go('out', () => { dist = base.d; az = 0; pol = Math.acos(d.y / d.length()); }, 1.8, now); }
    else { const d = t.sub(p).normalize(); go('in', () => { pos.copy(p); yaw = Math.atan2(-d.x, -d.z); pitch = Math.asin(d.y); }, 1.8, now); }
  }
  if (!game) for (const n of Object.keys(VIEWS)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { place(n); used(); }; $('#views').append(b); }

  // 押した先が床か壁かを計算で求める（重い当たり判定はしない）
  function aim(e) {
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(ndc, camera); const o = ray.ray.origin, d = ray.ray.direction;
    if (mode === 'out') { const k = -o.y / d.y, h = new THREE.Vector3().copy(o).addScaledVector(d, k); return Math.abs(h.x) < 7.2 && h.z > -6.4 && h.z < 4.9 ? { h: h.setY(0), floor: h.z > -4.7 } : null; }
    let k = d.y < -0.001 ? -o.y / d.y : Infinity, floor = true; for (const [c, w] of [['x', 7.2], ['z', 4.7]]) if (d[c]) { const q = (Math.sign(d[c]) * w - o[c]) / d[c]; if (q < k) { k = q; floor = false; } }
    return { h: new THREE.Vector3().copy(o).addScaledVector(d, k), floor };
  }
  function walkTo(e) {
    const a = aim(e); if (!a) return; mark('');
    const to = limit(new THREE.Vector3(a.h.x, EYE, a.h.z));
    if (mode === 'out') { // 上から店の中へ降りる。押した場所の少し手前に立ち、そこを見る
      const st = limit(to.clone().add(new THREE.Vector3(Math.sin(az), 0, Math.cos(az)).multiplyScalar(1.5))); go('in', () => { pos.copy(st); yaw = az; pitch = -0.1; }, 1.9); return;
    }
    if (!a.floor) { to.z = Math.max(to.z, -2.6); to.x = clampN(to.x, -5.4, 5.6); } // 壁の物は、少し離れて見る
    const d = to.distanceTo(pos), y = near(Math.atan2(pos.x - a.h.x, pos.z - a.h.z), yaw); go('in', () => { pos.copy(to); if (!a.floor || d > 0.8) yaw = a.floor ? yaw + (y - yaw) * 0.6 : y; pitch = a.floor ? pitch * 0.5 : clampN(Math.atan2(a.h.y - EYE, Math.max(0.6, Math.hypot(a.h.x - to.x, a.h.z - to.z))), -0.35, 0.16); }, 0.5 + d * 0.22);
  }

  // 指とマウス
  const pts = new Map(); let moved = 0, pinch = 0;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  const tip = $('#tip'); function used() { tip?.classList.add('gone'); } // 案内のない画面でも使える
  const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  cv.addEventListener('pointerdown', (e) => { if (game || e.button) return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); active = true; ring.visible = false; if (pts.size === 1) { moved = 0; vy = vp = 0; } else { moved = 99; pinch = spread(); } stage.classList.add('dragging'); });
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (game) return;
    if (!p) { if (e.pointerType === 'mouse' && !fly) { const a = aim(e); ring.visible = !!a?.floor; if (ring.visible) { ring.position.set(a.h.x, 0.012, a.h.z); ring.scale.setScalar(mode === 'out' ? 1.7 : 1); } } return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (pts.size > 1) { const n = spread(); push += (n - pinch) * 0.012; pinch = n; used(); return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved < 6 || (fly && mode === 'out')) return; used(); mark('');
    const k = mode === 'out' ? 0.004 : THREE.MathUtils.degToRad(camera.fov) / stage.clientHeight; // 店内では、つかんだ景色が指についてくる
    if (mode === 'out') { vy = -dx * k; vp = -dy * k; az += vy; pol += vp; } else { yaw += dx * k; pitch += dy * k; vy = clampN(dx * k, -0.03, 0.03); vp = clampN(dy * k, -0.02, 0.02); }
  });
  const up_ = (e) => { if (!pts.delete(e.pointerId)) return; if (!pts.size) stage.classList.remove('dragging'); if (e.type === 'pointerup' && moved < 6) { walkTo(e); used(); } if (e.type === 'pointercancel') vy = vp = 0; };
  cv.addEventListener('pointerup', up_); cv.addEventListener('pointercancel', up_); cv.addEventListener('pointerleave', () => { ring.visible = false; });
  stage.addEventListener('pointerleave', () => { if (!pts.size) active = false; });
  // ホイールは、店内を一度さわったあとだけ前後の移動に使う（それまではページが普通に動く）
  cv.addEventListener('wheel', (e) => { if (game || !active && !full && !e.ctrlKey) return; e.preventDefault(); used(); if (!fly) push += clampN(-e.deltaY * (e.deltaMode ? 16 : 1), -120, 120) * (e.ctrlKey ? 0.02 : 0.0035); }, { passive: false });
  const keys = new Set(), KEY = { ArrowUp: 'f', w: 'f', ArrowDown: 'b', s: 'b', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r' };
  cv.addEventListener('keydown', (e) => { const k = KEY[e.key]; if (!game && k && !e.metaKey && !e.ctrlKey) { keys.add(k); e.preventDefault(); used(); mark(''); } }); cv.addEventListener('keyup', (e) => keys.delete(KEY[e.key])); cv.addEventListener('blur', () => keys.clear());
  const fb = $('#full') ?? document.createElement('button'); fb.onclick = () => { full = !full; stage.classList.toggle('full', full); document.documentElement.classList.toggle('locked', full); fb.textContent = full ? '閉じる' : '大きく見る'; cv.style.touchAction = full ? 'none' : 'pan-y'; cv.focus({ preventScroll: true }); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { active = false; if (full) fb.onclick(); } });

  function moveCam(dt) {
    if (keys.size) { if (keys.has('l')) { mode === 'out' ? (az -= dt) : (yaw += dt * 1.3); } if (keys.has('r')) { mode === 'out' ? (az += dt) : (yaw -= dt * 1.3); } push += ((keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0)) * dt * 2.2; }
    if (!pts.size) { const k = Math.exp(-dt * 6); vy *= k; vp *= k; if (mode === 'out') { az += vy; pol += vp; } else { yaw += vy; pitch += vp; } }
    const st = push * (1 - Math.exp(-dt * 9)); push -= st;
    if (mode === 'out') {
      dist = Math.min(base.d * 1.12, dist * Math.exp(-st * 0.45)); az = clampN(az, -0.95, 0.95); pol = clampN(pol, 0.12, 1.32);
      if (!fly && dist < base.d * 0.5) { mark(''); const y = az; go('in', () => { limit(pos.set(oT.x + Math.sin(y) * 3, EYE, oT.z + Math.cos(y) * 3)); yaw = y; pitch = -0.06; }, 1.5); } // 近づき続けると店に入る
    } else { pitch = clampN(pitch, -0.95, 0.75); if (st) { if (Math.abs(st) > 0.002) mark(''); pos.x -= Math.sin(yaw) * st; pos.z -= Math.cos(yaw) * st; limit(pos); } }
    pose(mode, cur);
    if (fly) { fly.s = Math.min(1, fly.s + dt / fly.sec); const s = fly.s, e = s * s * (3 - 2 * s); camera.position.lerpVectors(fly.a.p, cur.p, e); camera.quaternion.slerpQuaternions(fly.a.q, cur.q, e); camera.fov = fly.a.f + (fovOf(mode) - fly.a.f) * e; if (s >= 1) fly = null; }
    else { camera.position.copy(cur.p); camera.quaternion.copy(cur.q); camera.fov = fovOf(mode); }
    camera.updateProjectionMatrix(); sp.visible = mode === 'out' || Math.hypot(sp.position.x - camera.position.x, sp.position.z - camera.position.z) > 0.85; // すれ違うとき視界をふさがない
  }

  let lastA = 0; const sizeTo = (w, h) => { camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); comp.setPixelRatio(renderer.getPixelRatio()); comp.setSize(w, h); { const pr = renderer.getPixelRatio(); ms.value.set(w * pr, h * pr); mirror.setSize(Math.ceil(w * pr / 2), Math.ceil(h * pr / 2)); } }; const resize = () => { const w = stage.clientWidth, h = stage.clientHeight; sizeTo(w, h); if (!game && mode === 'out' && !fly && w / h !== lastA) place('全体', true); lastA = w / h; };
  new ResizeObserver(resize).observe(stage); resize(); if (!game) place('全体', true);

  // 時間と店員の道順
  const L = [[1.6, -2.4], [0, -2.4], [0, 1.65], [-4.68, 1.65], [-4.68, -2.35], [0, -2.4], [1.6, -2.4]], Rr = [[1.6, -2.4], [0, -2.4], [0, 1.7], [5.05, 1.75], [5.05, -0.9], [5.05, 1.75], [0, 1.7], [0, -2.4], [1.6, -2.4]];
  const paths = [L, Rr].map((r) => { const p = new THREE.CurvePath(); for (let i = 1; i < r.length; i++) p.add(new THREE.LineCurve3(new THREE.Vector3(r[i - 1][0], 0, r[i - 1][1]), new THREE.Vector3(r[i][0], 0, r[i][1]))); return p; });
  let t = first, playing = !still, shown = -1, face = 0; const bubble = $('#bubble'), tmp = new THREE.Vector3();
  const pb = $('#play') ?? document.createElement('button'), label = () => { pb.textContent = playing ? '一時停止' : '時間を進める'; pb.setAttribute('aria-label', pb.textContent); }; label();
  pb.onclick = () => { playing = !playing; label(); }; if (!game) $('#t').oninput = (e) => { t = +e.target.value; };
  onIssue?.((i, from) => { if (from === 'rack' || from === 'clock') { t = i; shown = i; draw(i); } });
  function draw(i) { drawCover(cc.getContext('2d'), 420, 594, ISSUES[i], { name: MAGAZINE.name, date }); ct.needsUpdate = true;
    const g = tc.getContext('2d'), it = ISSUES[i], w = 512, h = 724; g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h); g.fillStyle = it.c[0]; g.fillRect(0, 0, w, h * 0.6); g.save(); g.translate(106, 70); g.scale(3, 3); drawArt(g, it.h, it.c); g.restore(); g.fillStyle = '#1b1712'; g.textAlign = 'center';
    g.font = '400 82px "Dela Gothic One"'; g.fillText(it.h + '時号', w / 2, h * 0.75); g.font = '800 34px "Shippori Mincho B1"'; g.fillText('ただいま発売中', w / 2, h * 0.84); g.font = '700 30px "Zen Kaku Gothic New"'; g.fillText(`一冊 ${MAGAZINE.price}円`, w / 2, h * 0.92); tt.needsUpdate = true; }
  draw(Math.floor(t));
  const walkStaff = (mv, dt) => { walk.weight += (mv - walk.weight) * (1 - Math.exp(-dt * 8)); idle.weight = 1 - walk.weight; mixer.update(dt); };
  const act = await game?.({ mirror: { mir: mu, mres: ms }, inside: cafe.scene, setLens, tone: grade.uniforms.tone.value, lensWin, develop: (...a) => develop(...a), lensThumbs: (...a) => lensThumbs(...a), snap: (...a) => snap(...a), THREE, scene, camera, renderer, stage, gl, todays, staff: sp, fan, walkStaff, drawHour: (i) => { draw(i); todays.forEach((o, k) => (o.visible = k <= i)); } });

  function tick(dt) {
    if (playing) t = (t + dt / HOUR) % (LAST - OPEN + 1);
    const i = Math.floor(t), f = t - i, ph = f < PH[1][0] ? 0 : f < PH[2][0] ? 1 : 2, last = i === LAST - OPEN && ph > 0;
    if (i !== shown) { shown = i; draw(i); setIssue(i); }
    todays.forEach((o, k) => (o.visible = k <= i));
    let mv = 0;
    if (ph === 0) { const path = paths[i % 2], u = f / PH[1][0], e = Math.min(1, u * 1.03); path.getPointAt(e, sp.position); path.getTangentAt(Math.min(e, 0.999), tmp); face = Math.atan2(tmp.x, tmp.z); mv = e < 1 && playing ? 1 : 0; } else { sp.position.set(1.6, 0, -2.4); face = 0.1; }
    let d = face - sp.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); sp.rotation.y += d * (1 - Math.exp(-dt * 7));
    walk.weight += (mv - walk.weight) * (1 - Math.exp(-dt * 8)); idle.weight = 1 - walk.weight; mixer.update(playing ? dt : dt * 0.3); fan.visible = ph === 0;
    const m = Math.floor(f * 60); $('#clock').textContent = `${OPEN + i}:${String(m).padStart(2, '0')}`; $('#phase').textContent = last ? '今日の最終号' : PH[ph][1]; $('#ptext').textContent = last ? '棚に、今日の11冊がそろいました。' : PH[ph][2]; $('#t').value = t;
    bubble.hidden = ph !== 0 || !sp.visible; if (!bubble.hidden) { tmp.copy(sp.position).setY(1.86).project(camera); const on = tmp.z < 1 && Math.abs(tmp.x) < 0.95 && Math.abs(tmp.y) < 0.9; bubble.hidden = !on; if (on) { bubble.textContent = `${OPEN + i}時号、できました`; bubble.style.transform = `translate(${((tmp.x + 1) / 2) * stage.clientWidth}px,${((1 - tmp.y) / 2) * stage.clientHeight}px) translate(-50%,-120%)`; } }
  }
  const cplane = new THREE.Plane(), up = new THREE.Vector3(0, 1, 0), floorPt = new THREE.Vector3(0, 0.004, 0), cp = new THREE.Vector4(), cq = new THREE.Vector4();
  const col = new THREE.Color(), dark = new THREE.Color(0x140d09), hide = (g, v) => parts[g]?.forEach((o) => (o.visible = v));
  let seen = true; new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe(stage);
  function paint(dt) {
    if (floor) { camera.updateMatrixWorld(); mcam.matrixWorld.copy(flip).multiply(camera.matrixWorld).multiply(flip); mcam.matrixWorldInverse.copy(mcam.matrixWorld).invert(); mcam.matrixWorldAutoUpdate = false; mcam.projectionMatrix.copy(camera.projectionMatrix); mcam.projectionMatrix.elements[9] *= -1; { // 画面の中心をたてにずらしているとき、鏡の中では逆向きになる
         // 床より下（土台）を写さないよう、手前の面を床にそろえる
        cplane.setFromNormalAndCoplanarPoint(up, floorPt).applyMatrix4(mcam.matrixWorldInverse); const e = mcam.projectionMatrix.elements; cp.set(cplane.normal.x, cplane.normal.y, cplane.normal.z, cplane.constant); cq.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(cq)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert(); } floor.visible = blob.visible = false; renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, mcam); renderer.setRenderTarget(null); floor.visible = blob.visible = true; }
    if (lens.enabled) { lens.uniforms.res.value.copy(renderer.getDrawingBufferSize(lensRes)); if (!still) lens.uniforms.tm.value = (lens.uniforms.tm.value + dt) % 600; }
    comp.render(dt);
  }
  // いまのカメラの位置から、指定した大きさの写真を1枚撮る
  function snap(w, h, fov) {
    const pr = renderer.getPixelRatio(), out = document.createElement('canvas'), old = camera.fov; out.width = w; out.height = h;
    camera.clearViewOffset(); camera.fov = fov; renderer.setPixelRatio(1); sizeTo(w, h); paint(0); out.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h);
    camera.fov = old; renderer.setPixelRatio(pr); resize(); return out;
  }
  // 画像にフィルターをかける。店の外観の写真と、フィルターの見本に使う
  function develop(src, w, h, id) {
    const tx = new THREE.CanvasTexture(src), rt = new THREE.WebGLRenderTarget(w, h), px = new Uint8Array(w * h * 4), m = filterMaterial(id), u = m.uniforms, q = new FullScreenQuad(m), old = [u.tDiffuse.value, u.res.value.clone(), u.win.value.clone()], c = document.createElement('canvas'), g = (c.width = w, c.height = h, c.getContext('2d')), im = g.createImageData(w, h);
    u.tDiffuse.value = tx; u.res.value.set(w, h); u.win.value.set(0, 0, 1, 1); renderer.setRenderTarget(rt); q.render(renderer); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); [u.tDiffuse.value] = old; u.res.value.copy(old[1]); u.win.value.copy(old[2]);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); g.putImageData(im, 0, 0); tx.dispose(); rt.dispose(); q.dispose(); return c;
  }
  // いまの景色に、それぞれのフィルターをかけた小さな見本をつくる
  function lensThumbs(ids, size = 132) { const on = lens.enabled; lens.enabled = false; const base = snap(size * 2, size * 2, 46); lens.enabled = on; return ids.map((id) => develop(base, size, size, id)); }
  let lastT = performance.now(), slow = 0, n = -150, tipT = 0;
  renderer.setAnimationLoop((now) => {
    const raw = (now - lastT) / 1000, dt = Math.min(0.08, raw); lastT = now; if (!seen) return;
    if (tip && (tipT += dt) > 7) used();
    if (act) act.update(dt); else moveCam(dt);
    const c = camera.position, out = c.y > 2.95; hide('ceil', !out); hide('front', c.z < 4.6 && !out); hide('left', c.x > -7.1); hide('right', c.x < 7.1);
    col.set(getComputedStyle(document.documentElement).getPropertyValue('--g').trim() || '#140d09'); scene.background.lerp(out ? col : dark, 1 - Math.exp(-dt * 4)); grade.uniforms.v.value = out ? 0 : 1; bloom.strength = out ? 0.06 : 0.14; ma.value = out ? 0.35 : 1;
    if (!act) tick(dt);
    paint(dt); act?.overlay?.();
    n++; if (n > 0 && raw > 0.024) slow++; if (n === 60) { const pr = renderer.getPixelRatio(); if (slow > 40 && pr > 1) { renderer.setPixelRatio(Math.max(1, pr - 0.25)); resize(); } n = slow = 0; } // 重い環境では少しずつ解像度を下げる
  });
  if (LITE) { // 画像を描画側へ渡し終えたら、手もとの元画像と解凍の作業場を手放す
    scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) for (const t of Object.values(m)) if (t?.isTexture && t.image instanceof ImageBitmap) { renderer.initTexture(t); freed.add(t.image); } });
    freed.forEach((b) => b.close()); freed.clear(); renderer.domElement.addEventListener('webglcontextrestored', () => location.reload()); // 元画像がないので、描画が途切れたら読み込み直す
    draco.dispose(); gl.setDRACOLoader(new DRACOLoader().setDecoderPath('./vendor/draco/').setWorkerLimit(1));
  }
  stage.classList.add('ready'); window.__cafe = { state: () => ({ mode, pos: pos.toArray().map((v) => +v.toFixed(2)), yaw: +yaw.toFixed(2), pitch: +pitch.toFixed(2), az: +az.toFixed(2), dist: +dist.toFixed(1), fly: !!fly }), mirror, mcam, ma, floor, place, renderer, scene, camera, set: (v) => { t = v; }, stop: () => { playing = false; label(); } };
}
