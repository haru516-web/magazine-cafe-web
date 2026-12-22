// 自分の席に置く物。どれも原点が机の上の面、+Z が座っている人の側。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadPlush } from './plush.js';
import { std, LEATHER, BRUSH, boundsOf } from './mats.js';

export { std };
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); return q; };
export const lathe = (pts, m, seg = 48) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), m);
export const tube = (pts, r, m, seg = 32) => mesh(tubeGeo(pts, r, seg), m);
// 両はしを丸くとじた管
export function tubeGeo(pts, r, seg = 32, sides = 12) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), t = new THREE.TubeGeometry(c, seg + 6, r, sides), P = t.attributes.position, f = c.computeFrenetFrames(seg, false), o = new THREE.Vector3(), v = new THREE.Vector3(), e = Math.min(0.3, r / c.getLength());
  const put = (i, at, k) => { c.getPointAt(Math.min(1, Math.max(0, at)), o); const a = Math.min(seg, Math.max(0, Math.round(at * seg))); for (let j = 0; j <= sides; j++) { const w = (j / sides) * Math.PI * 2; v.copy(o).addScaledVector(f.normals[a], -Math.cos(w) * r * k).addScaledVector(f.binormals[a], Math.sin(w) * r * k); P.setXYZ(i * (sides + 1) + j, v.x, v.y, v.z); } };
  [[0, 0.02], [0.12, 0.48], [0.45, 0.84], [1, 1]].forEach(([d, k], i) => { put(i, d * e, k); put(seg + 6 - i, 1 - d * e, k); }); for (let i = 4; i <= seg + 2; i++) put(i, e + ((i - 3) / seg) * (1 - 2 * e), 1);
  t.computeVertexNormals(); return t;
}
export const soft = (w, h, d, r, m, x = 0, y = 0, z = 0) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z);
export const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const puffTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, '#fffa'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
export const puff = () => new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));

// 前の版の保存と共有リンクを読むため
export const LAPTOPS = { silver: '#c9cbce', black: '#26272a', white: '#f1efea', pink: '#eba3b4', blue: '#4d74ad', green: '#5d8064', red: '#a92f38' };

// 机にふれる所の影。大きさは置く物に合わせる
const shadeTex = canvasTex(128, 128, (g) => { g.filter = 'blur(10px)'; g.fillStyle = '#000'; g.beginPath(); g.roundRect(22, 22, 84, 84, 16); g.fill(); });
const roundTex = canvasTex(256, 256, (g) => { const l = g.createRadialGradient(128, 128, 0, 128, 128, 128); l.addColorStop(0, '#000'); l.addColorStop(0.6, '#000d'); l.addColorStop(0.7, '#0008'); l.addColorStop(0.83, '#0003'); l.addColorStop(1, '#0000'); g.clearRect(0, 0, 256, 256); g.fillStyle = l; g.fillRect(0, 0, 256, 256); });
export function contact(obj, round) {
  const b = boundsOf(obj); const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
  const q = mesh(new THREE.PlaneGeometry(w * 1.42, d * 1.42), new THREE.MeshBasicMaterial({ map: round ? roundTex : shadeTex, transparent: true, opacity: round ? 0.8 : 0.7, depthWrite: false }), (b.min.x + b.max.x) / 2, 0.0008, (b.min.z + b.max.z) / 2 + 0.004); q.rotation.x = -Math.PI / 2; q.userData.shade = 1; q.renderOrder = -1; return q;
}
// 紙のランチョンマット
export function makeMat(l, draw) {
  const t = canvasTex(1260, 870, (g, w, h) => { const c = l.c, pale = new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace).l > 0.55; g.fillStyle = c; g.fillRect(0, 0, w, h);
    if (l.p) { const q = document.createElement('canvas'); q.width = q.height = 218; draw(q.getContext('2d'), 218, l.p - 1, c); for (let x = 0; x < w; x += 218) for (let y = 0; y < h; y += 218) g.drawImage(q, x, y); g.strokeStyle = pale ? '#0003' : '#fff6'; g.lineWidth = 10; g.strokeRect(16, 16, w - 32, h - 32); return; }
    g.strokeStyle = g.fillStyle = pale ? '#7a2230' : '#f7efdc'; g.lineWidth = 5; g.strokeRect(34, 34, w - 68, h - 68); g.lineWidth = 2; g.strokeRect(48, 48, w - 96, h - 96); g.textAlign = 'center'; g.font = '800 58px "Shippori Mincho B1","Hiragino Mincho ProN",serif'; g.fillText('一時間に、一冊。', w / 2, h - 150); g.font = '700 28px "Zen Kaku Gothic New","Hiragino Sans",sans-serif'; g.fillText('雑誌は毎正時に刷り上がります', w / 2, h - 96); });
  const q = mesh(new THREE.PlaneGeometry(0.42, 0.29), std(0xffffff, 0.95, 0, { map: t }), 0, 0.0005, 0.1); q.rotation.x = -Math.PI / 2; return q;
}

// お盆。木の板に、真ちゅうの縁
export function makeTray(w = 0.46, d = 0.34) {
  const g = new THREE.Group(), r = 0.05, x = w / 2, z = d / 2, p = []; for (const [cx, cz, a] of [[x - r, z - r, 0], [-x + r, z - r, 1], [-x + r, -z + r, 2], [x - r, -z + r, 3]]) for (let k = 0; k <= 8; k++) { const q = ((a + k / 8) * Math.PI) / 2; p.push(new THREE.Vector3(cx + Math.cos(q) * r, 0.012, cz + Math.sin(q) * r)); }
  const shape = new THREE.Shape(p.map((v) => new THREE.Vector2(v.x, v.z))), base = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false }), std(0x5a2a18, 0.35)); base.rotation.x = Math.PI / 2; base.position.y = 0.008;
  g.add(base, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), 160, 0.006, 10, true), std(0xc79a45, 0.3, 0.85))); return g;
}
const keys = canvasTex(1024, 400, (g, w, h) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2d30'; const rows = [14, 14, 13, 12]; rows.forEach((n, r) => { const kw = (w - 20) / n; for (let i = 0; i < n; i++) { g.beginPath(); g.roundRect(12 + i * kw, 12 + r * 76, kw - 8, 66, 8); g.fill(); } }); const b = [70, 70, 70, 90, 380, 90, 70, 70, 70]; let x = 12; for (const k of b) { g.beginPath(); g.roundRect(x, 316, k - 6, 66, 8); g.fill(); x += k + 2.5; } });
const SKY = [['#f5a9b8', '#7c3a52'], ['#9fd4e8', '#1f5c94'], ['#2b3566', '#0b0e22'], ['#a9c98a', '#2f5a3c'], ['#fbdde4', '#e58aa4'], ['#eeddb8', '#b58a55']], screens = [];
const screenTex = (n) => (screens[n] ??= canvasTex(1024, 640, (g, w, h) => {
  const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, SKY[n][0]); l.addColorStop(1, SKY[n][1]); g.fillStyle = l; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fbf9f3'; g.fillRect(90, 60, 844, 580); g.fillStyle = '#e9e4da'; g.fillRect(90, 60, 844, 44); ['#e0655c', '#e6b84c', '#67ad62'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(116 + i * 26, 82, 8, 0, 7); g.fill(); });
  g.fillStyle = '#1b1712'; g.font = '800 46px "Shippori Mincho B1","Hiragino Mincho ProN",serif'; g.fillText('今日、となりの席で聞いた話', 150, 196); g.fillStyle = '#6b6258'; for (let i = 0; i < 9; i++) { g.globalAlpha = 0.5; g.fillRect(150, 246 + i * 40, i % 4 === 3 ? 380 : 700 - ((i * 37) % 70), 12); } }));
export function makeLaptop(c, screen = 0, shut = false) {
  const g = new THREE.Group(), shell = std(c, 0.38, new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace).l > 0.75 && c !== LAPTOPS.silver ? 0.05 : 0.6, { g: BRUSH }), dark = std(0x0d0d0f, 0.25), W = 0.292, D = 0.204;
  g.add(soft(W, 0.011, D, 0.005, shell, 0, 0.0075, 0)); const kb = mesh(new THREE.PlaneGeometry(0.262, 0.098), std(0xffffff, 0.7, 0, { map: keys }), 0, 0.01325, -0.036); kb.rotation.x = -Math.PI / 2; const pad = mesh(new THREE.PlaneGeometry(0.108, 0.066), std(new THREE.Color(c).multiplyScalar(0.86), 0.3, 0.3), 0, 0.01325, 0.058); pad.rotation.x = -Math.PI / 2; g.add(kb, pad);
  const lid = new THREE.Group(); lid.position.set(0, 0.0138, -D / 2 + 0.004); let at = +shut, was = null; const turn = () => { const e = at * at * (3 - 2 * at); lid.rotation.x = -0.34 + (Math.PI / 2 + 0.34) * e; }; turn(); g.userData.swing = () => { at = +!shut; turn(); }; g.userData.tick = (t) => { const d = was === null ? 0 : Math.min(0.05, Math.max(0, t - was)); was = t; if (at !== +shut) { at = shut ? Math.min(1, at + d * 2.2) : Math.max(0, at - d * 1.8); turn(); } }; lid.add(soft(W, 0.196, 0.006, 0.0028, shell, 0, 0.099, -0.003), mesh(new THREE.PlaneGeometry(W - 0.008, 0.188), dark, 0, 0.099, 0.0003), mesh(new THREE.PlaneGeometry(W - 0.022, 0.17), new THREE.MeshBasicMaterial({ map: screenTex(screen), color: 0xc4beb4 }), 0, 0.1, 0.0006)); g.add(lid);
  return g;
}

// タバコ。原点は指で持つ所、+Z が火の側
export function cigarette() {
  const q = new THREE.Group(), part = (len, z, color) => { const m = mesh(new THREE.CylinderGeometry(0.004, 0.004, len, 16), std(color, 0.85), 0, 0, z); m.rotation.x = Math.PI / 2; q.add(m); return m; };
  part(0.024, -0.012, 0xc9853f); part(0.056, 0.028, 0xf4f1ea); const fire = part(0.005, 0.0585, 0x4a3a31); fire.material.emissive.set(0xff4a10); fire.material.emissiveIntensity = 0.5; q.userData.fire = fire.material; return q;
}
const PACKS = [0x8b1f2c, 0x2f6b45, 0x2d4f8c, 0x1d1d20, 0xc79a45];
export function makeAshtray({ s, c }) {
  const g = new THREE.Group(), glass = std(c, 0.12, 0.2); g.add(lathe([[0, 0.002], [0.046, 0], [0.056, 0.006], [0.058, 0.026], [0.05, 0.027], [0.043, 0.01], [0, 0.007]], glass));
  const ash = mesh(new THREE.CircleGeometry(0.024, 20), std(0x77726c, 1), 0.006, 0.0085, 0.004); ash.rotation.x = -Math.PI / 2; g.add(ash);
  const box = soft(0.055, 0.021, 0.086, 0.002, std(s === 3 ? 0x2a2a2e : 0xf2efe8, 0.5), 0.092, 0.0105, 0.004), band = soft(0.0554, 0.0214, 0.03, 0.002, std(s === 3 ? 0xc79a45 : PACKS[s], 0.5), 0.092, 0.0105, -0.024); box.rotation.y = band.rotation.y = -0.0; g.add(box, band); return g;
}
// ノートとペン。open=ひらいて置く
export function makeNote(open, l, cloth) {
  const g = new THREE.Group(), cover = cloth(l, 0.62, 1, 1, { g: l.s === 1 ? undefined : LEATHER }), pagesM = std(0xf3eee0, 0.9), W = 0.125, H = 0.176;
  if (open) {
    g.add(soft(W * 2 + 0.008, 0.004, H + 0.006, 0.0018, cover, 0, 0.002, 0));
    const paper = canvasTex(1024, 720, (c, w, h) => { c.fillStyle = '#f7f2e4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a9bccb'; c.lineWidth = 1.5; for (let y = 90; y < h - 20; y += 38) { c.beginPath(); c.moveTo(30, y); c.lineTo(w - 30, y); c.stroke(); } const l = c.createLinearGradient(w / 2 - 50, 0, w / 2 + 50, 0); l.addColorStop(0, '#0000'); l.addColorStop(0.5, '#0004'); l.addColorStop(1, '#0000'); c.fillStyle = l; c.fillRect(w / 2 - 50, 0, 100, h); c.fillStyle = '#28324a'; c.font = '700 30px "Zen Kaku Gothic New","Hiragino Sans",sans-serif'; ['気になったこと', '・雨の音は、なぜ眠くなる？', '・消しゴムの前はパン', '・となりの人が読んでいた本', '', '次の号で調べてほしい', '・喫茶店の時計が進んでいる理由'].forEach((q, i) => c.fillText(q, 46, 82 + i * 38)); });
    for (const s of [-1, 1]) { const geo = new THREE.PlaneGeometry(W, H, 14, 1), P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) { const u = P.getX(i) / W + 0.5, d = s < 0 ? 1 - u : u; P.setZ(i, 0.0045 + 0.0055 * Math.sin(Math.min(1, d * 1.15) * Math.PI) ** 0.7 * (1 - d * 0.5)); U.setX(i, s < 0 ? u / 2 : 0.5 + u / 2); } geo.computeVertexNormals(); const q = mesh(geo, std(0xffffff, 0.9, 0, { map: paper }), (s * W) / 2, 0.0003, 0); q.rotation.x = -Math.PI / 2; g.add(q, soft(W - 0.001, 0.004, H, 0.0015, pagesM, (s * W) / 2, 0.004, 0)); }
  } else if (l.s === 1) { // リングノート
    g.add(soft(W, 0.0022, H, 0.001, cover, 0, 0.0012, 0), soft(W - 0.004, 0.0075, H - 0.003, 0.001, pagesM, 0.001, 0.0058, 0), soft(W, 0.0022, H, 0.001, cover, 0, 0.0105, 0)); const wire = std(0xb9bcc0, 0.25, 0.9); for (let i = 0; i < 17; i++) { const t = mesh(new THREE.TorusGeometry(0.0068, 0.0009, 8, 24), wire, -W / 2 + 0.002, 0.0066, -H / 2 + 0.013 + i * 0.0094); g.add(t); }
  } else if (l.s === 2) { g.add(soft(W + 0.006, 0.0165, H + 0.006, 0.005, cover, 0, 0.0083, 0), soft(W - 0.002, 0.0095, H + 0.0068, 0.001, pagesM, 0.005, 0.0083, 0), soft(0.034, 0.0185, 0.026, 0.003, std(new THREE.Color(l.c).multiplyScalar(0.7), 0.6), W / 2 - 0.011, 0.0092, 0), mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.002, 24), std(0xd2a94e, 0.25, 0.9), W / 2 - 0.02, 0.0188, 0));
  } else g.add(soft(W, 0.0115, H, 0.003, cover, 0, 0.0058, 0), soft(W - 0.004, 0.0085, H - 0.003, 0.001, pagesM, 0.0035, 0.0058, 0), soft(0.0035, 0.0124, H + 0.0006, 0.001, std(0xc9a24a, 0.6), 0.045, 0.006, 0));
  const pen = new THREE.Group(), body = std(0x14161c, 0.25), gold = std(0xd2a94e, 0.25, 0.9), rod = (r1, r2, len, y, m) => pen.add(mesh(new THREE.CylinderGeometry(r1, r2, len, 24), m, 0, y, 0)); rod(0.0042, 0.0046, 0.075, 0.018, body); rod(0.0047, 0.0047, 0.004, -0.0215, gold); rod(0.0045, 0.0036, 0.036, -0.0415, body); rod(0.0034, 0.0006, 0.011, -0.065, gold); rod(0.0036, 0.0042, 0.004, 0.0575, gold); pen.add(soft(0.0022, 0.036, 0.0014, 0.0006, gold, 0, 0.036, 0.0056));
  pen.rotation.set(Math.PI / 2, 0, open ? 0.6 : 0.16, 'YXZ'); pen.rotation.order = 'YXZ'; pen.rotation.set(-Math.PI / 2, open ? -0.6 : 0.14, 0); pen.position.set(open ? 0.07 : -0.012, open ? 0.0145 : l.s === 2 ? 0.0215 : 0.0165, open ? 0.035 : 0); g.add(pen); return g;
}
export async function makeMobby(gl) { const p = await loadPlush(gl), b = new THREE.Box3().setFromObject(p), g = new THREE.Group(); p.position.y -= b.min.y; p.rotation.y = 0.35; g.add(p); return g; }
// 毛の色を変える。根もとは少し濃く
export function tintMobby(g, c) {
  const tip = new THREE.Color(c), base = tip.clone().multiplyScalar(0.93); g.traverse((m) => { if (!m.isMesh) return; const C = m.geometry.attributes.color; if (m.material.vertexColors && C) { m.userData.base ??= Uint8Array.from({ length: C.count }, (_, i) => +(C.getY(i) < 0.42)); m.userData.base.forEach((b, i) => { const q = b ? base : tip; C.setXYZ(i, q.r, q.g, q.b); }); C.needsUpdate = true; m.material.emissive.copy(tip).multiplyScalar(0.03); } else if (m.material.name.startsWith('fur')) { m.material.color.copy(tip); m.material.emissive.copy(tip).multiplyScalar(0.02); } });
}

// ひらいて置いた雑誌。見開きの左右の誌面（テクスチャ）を渡す
const clamp01 = (v) => Math.min(1, Math.max(0, v));
export function makeSpread(leftTex, rightTex) {
  const g = new THREE.Group(), W = 0.178, H = 0.252, edge = new THREE.MeshBasicMaterial({ color: 0x9d978c });
  g.add(mesh(new THREE.BoxGeometry(W * 2 + 0.002, 0.003, H + 0.002), edge, 0, 0.0017, 0));
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(W, H, 18, 1), P = geo.attributes.position, n = P.count, C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = P.getX(i) / W + 0.5, d = s < 0 ? 1 - u : u; P.setZ(i, 0.0036 + 0.011 * Math.sin(Math.PI * clamp01(d) ** 0.55) * (1 - d * 0.55)); const v = 0.62 + 0.38 * Math.min(1, d * 5) - 0.05 * d; C.fill(v, i * 3, i * 3 + 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const q = mesh(geo, new THREE.MeshBasicMaterial({ map: s < 0 ? leftTex : rightTex, color: 0xb3ab9e, vertexColors: true }), (s * W) / 2, 0, 0); q.rotation.x = -Math.PI / 2; g.add(q);
  }
  return g;
}
