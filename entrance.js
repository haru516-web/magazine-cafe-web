// 店内の道順と、空いている席のしるし。
import * as THREE from 'three';

const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// 歩けない所 [x1, x2, z1, z2]
const WALLS = [[-7.3, -4.9, -5, 2.15], [-4.2, -0.85, -1.85, 0.95], [0.85, 4.25, -1.85, 0.95], [1.2, 7.3, -5, -2.65], [3.3, 5.1, -2.6, -1.65], [5.72, 7.3, -5, 2.45], [-7.3, -2.25, 2.15, 5], [1.65, 3.55, 2, 3], [4.05, 5.95, 2.75, 3.75], [-5, 1.2, -5, -3.65], [1.2, 2.05, -2.7, -2.12]];
const G = 0.2, NX = 71, NZ = 40, wx = (i) => -7 + i * G, wz = (k) => -3.6 + k * G;
export const blocked = (x, z) => x < -7 || x > 7 || z < -3.6 || z > 4.2 || WALLS.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08); for (let i = 1; i < n; i++) if (blocked(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
const cell = ([x, z]) => { let best = 0, d = 1e9; for (let i = 0; i < NX * NZ; i++) { const X = wx(i % NX), Z = wz((i / NX) | 0), q = (X - x) ** 2 + (Z - z) ** 2; if (q < d && !blocked(X, Z)) { d = q; best = i; } } return best; };
// 机をよけて歩く道。押した所に立てないときは、いちばん近い所まで
export function route(from, to) {
  if (!blocked(...to) && clear(from, to)) return [to];
  const s = cell(from), e = cell(to), prev = new Int32Array(NX * NZ).fill(-1), queue = [s]; prev[s] = s;
  for (let n = 0; n < queue.length && prev[e] < 0; n++) { const c = queue[n], x = c % NX, z = (c / NX) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const i = x + a, k = z + b, q = k * NX + i; if (i < 0 || k < 0 || i >= NX || k >= NZ || prev[q] >= 0 || blocked(wx(i), wz(k)) || (a && b && (blocked(wx(i), wz(z)) || blocked(wx(x), wz(k))))) continue; prev[q] = c; queue.push(q); } }
  if (prev[e] < 0) return [];
  const pts = []; for (let c = e; c !== s; c = prev[c]) pts.unshift([wx(c % NX), wz((c / NX) | 0)]); if (!blocked(...to)) pts.push(to);
  const out = []; let p = from; for (let i = 0; i < pts.length; ) { let j = pts.length - 1; while (j > i && !clear(p, pts[j])) j--; out.push((p = pts[j])); i = j + 1; } return out;
}

// 空いている席のしるし。椅子の上に、やわらかい光を立てる
export function makeMarks(seats) {
  const g = new THREE.Group(), glow = tex(8, 128, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#ffd98a00'); l.addColorStop(1, '#ffd98aff'); c.fillStyle = l; c.fillRect(0, 0, w, h); });
  const marks = Object.entries(seats).map(([name, s]) => {
    const m = new THREE.Group(), mat = () => new THREE.MeshBasicMaterial({ color: 0xffd28a, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.185, 48), mat()), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 40, 1, true), Object.assign(mat(), { map: glow })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.53; beam.position.y = 0.745;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.15, 0.75), new THREE.MeshBasicMaterial()); box.position.y = 0.68; box.visible = false; box.userData.seat = name;
    m.add(ring, beam, box); m.position.set(s.eye[0], 0, s.eye[2]); g.add(m); return { name, box, ring, beam };
  });
  return { group: g, marks, update(t, hot) { marks.forEach((m, i) => { const on = m.name === hot, v = 0.5 + 0.5 * Math.sin(t * 2.4 + i); m.ring.material.opacity = on ? 0.95 : 0.4 + 0.3 * v; m.beam.material.opacity = on ? 0.45 : 0; m.ring.scale.setScalar(on ? 1.2 : 1); }); } };
}
