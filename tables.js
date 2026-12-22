// 天板の手入れ。形と木目は店のテーブルのまま、焼きついたカップなどの影だけを消す。
import * as THREE from 'three';

const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), G = 40;
const basis = (x, z) => [1, x, z, x * x, x * z, z * z, x ** 3, x * x * z, x * z * z, z ** 3, x ** 4, x * x * z * z, z ** 4];
function solve(A, b) { // 小さな連立方程式（b は RGB の3列）
  const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = 0; r < n; r++) { if (r === i) continue; const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; for (let c = 0; c < 3; c++) b[r][c] -= f * b[i][c]; } }
  return b.map((r, i) => r.map((v) => v / A[i][i]));
}
// 天板に落ちている光をなめらかな面であらわす。影で暗い所は当てはめから外していく
function fit(S) {
  let use = S, w = null;
  for (let k = 0; k < 9; k++) {
    const A = Array.from({ length: 13 }, (_, i) => Array.from({ length: 13 }, (_, j) => (i === j ? use.length * 2e-4 : 0))), b = Array.from({ length: 13 }, () => [0, 0, 0]);
    for (const s of use) { const q = s.q; for (let i = 0; i < 13; i++) { for (let j = 0; j < 13; j++) A[i][j] += q[i] * q[j]; for (let c = 0; c < 3; c++) b[i][c] += q[i] * s.c[c]; } }
    w = solve(A, b); const at = (q, c) => q.reduce((v, x, i) => v + x * w[i][c], 0), next = S.filter((s) => s.c[1] > at(s.q, 1) * 0.94); if (next.length < S.length * 0.2) break; use = next;
  }
  return w;
}
// list: [{x, z, y, rx, rz}] y は天板の高さ、rx・rz は探す範囲
export function cleanTops(root, list) {
  root.updateMatrixWorld(true); const meshes = [], v = new THREE.Vector3(), made = []; root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.geometry.index && o.material.lightMap && o.geometry.attributes.uv1 && !/vase/.test([].concat(o.material)[0].name)) meshes.push(o); });
  for (const t of list) {
    const S = [], subs = [];
    for (const m of meshes) {
      const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, L = g.attributes.uv1, I = g.index, W = m.matrixWorld, ok = new Uint8Array(P.count);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(W); if (Math.abs(v.y - t.y) < 0.007 && Math.abs(v.x - t.x) < t.rx && Math.abs(v.z - t.z) < t.rz) ok[i] = 1; }
      const take = [], keep = []; for (let k = 0; k < I.count; k += 3) { const a = I.getX(k), b = I.getX(k + 1), c = I.getX(k + 2); let up = false; if (ok[a] && ok[b] && ok[c]) up = [a, b, c].every((i) => v.fromBufferAttribute(N, i).transformDirection(W).y > 0.8); (up ? take : keep).push(a, b, c); }
      if (!take.length) continue; const n = take.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), lu = new Float32Array(n * 2);
      take.forEach((i, k) => { v.fromBufferAttribute(P, i).applyMatrix4(W).toArray(pos, k * 3); v.fromBufferAttribute(N, i).transformDirection(W).toArray(nor, k * 3); uv.set([U.getX(i), U.getY(i)], k * 2); lu.set([L.getX(i), L.getY(i)], k * 2); });
      const cols = ['color', 'color_1'].filter((k) => g.attributes[k]).map((k) => { const A = g.attributes[k], z = A.itemSize, d = new Float32Array(n * z); take.forEach((i, j) => { for (let c = 0; c < z; c++) d[j * z + c] = A.getComponent(i, c); }); return [k, d, z]; }); // 頂点の色も写す
      subs.push({ m, pos, nor, uv, lu, n, cols }); m.geometry = g.clone(); m.geometry.setIndex(keep);
    }
    if (!subs.length) continue;
    let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const s of subs) for (let k = 0; k < s.n; k++) { const x = s.pos[k * 3], z = s.pos[k * 3 + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const nx = (x) => ((x - x0) / (x1 - x0)) * 2 - 1, nz = (z) => ((z - z0) / (z1 - z0)) * 2 - 1, cell = new Map();
    for (const s of subs) {
      const im = s.m.material.lightMap.image, iw = im.width, ih = im.height; let a = 1, b = 0, c = 1, d = 0; for (let k = 0; k < s.n; k++) { a = Math.min(a, s.lu[k * 2]); b = Math.max(b, s.lu[k * 2]); c = Math.min(c, s.lu[k * 2 + 1]); d = Math.max(d, s.lu[k * 2 + 1]); }
      const X = Math.floor(a * iw), Y = Math.floor(c * ih), w = Math.max(1, Math.ceil(b * iw) - X), h = Math.max(1, Math.ceil(d * ih) - Y), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, X, Y, w, h, 0, 0, w, h); const D = cx.getImageData(0, 0, w, h).data;
      for (let k = 0; k < s.n; k += 3) { const p = (j, o) => s.pos[(k + j) * 3 + o], l = (j, o) => s.lu[(k + j) * 2 + o], area = Math.abs((p(1, 0) - p(0, 0)) * (p(2, 2) - p(0, 2)) - (p(2, 0) - p(0, 0)) * (p(1, 2) - p(0, 2))) / 2, q = Math.min(60, Math.max(1, Math.ceil(Math.sqrt(area) / 0.012)));
        for (let i = 0; i < q; i++) for (let j = 0; j < q - i; j++) { const e = (i + 0.33) / q, f = (j + 0.33) / q, r = 1 - e - f, mix = (fn, o) => fn(0, o) * r + fn(1, o) * e + fn(2, o) * f, x = nx(mix(p, 0)), z = nz(mix(p, 2)), px = Math.min(w - 1, Math.max(0, Math.floor(mix(l, 0) * iw - X))), py = Math.min(h - 1, Math.max(0, Math.floor(mix(l, 1) * ih - Y))), o = (py * w + px) * 4, id = Math.floor((x + 1) * 24) * 100 + Math.floor((z + 1) * 24), C = cell.get(id) ?? cell.set(id, { x: 0, z: 0, c: [0, 0, 0], n: 0 }).get(id); C.x += x; C.z += z; C.n++; for (let u = 0; u < 3; u++) C.c[u] += lin(D[o + u]); } }
    }
    for (const C of cell.values()) S.push({ q: basis(C.x / C.n, C.z / C.n), c: C.c.map((u) => u / C.n) });
    const w = fit(S), top = S.map((s) => s.c[1]).sort((a, b) => a - b).at(-1) * 1.05, data = new Uint16Array(G * G * 4);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const q = basis(((i + 0.5) / G) * 2 - 1, ((j + 0.5) / G) * 2 - 1); let c = [0, 1, 2].map((u) => Math.max(0.004, q.reduce((a, x, k) => a + x * w[k][u], 0))); if (c[1] > top) c = c.map((u) => (u * top) / c[1]); data.set([...c, 1].map((u) => THREE.DataUtils.toHalfFloat(u)), (j * G + i) * 4); }
    const tx = new THREE.DataTexture(data, G, G, THREE.RGBAFormat, THREE.HalfFloatType); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.channel = 1; tx.needsUpdate = true;
    for (const s of subs) { const g = new THREE.BufferGeometry(), l = new Float32Array(s.n * 2); for (let k = 0; k < s.n; k++) l.set([(nx(s.pos[k * 3]) + 1) / 2, (nz(s.pos[k * 3 + 2]) + 1) / 2], k * 2);
      for (const [k, a, n] of [['position', s.pos, 3], ['normal', s.nor, 3], ['uv', s.uv, 2], ['uv1', l, 2], ...s.cols]) g.setAttribute(k, new THREE.BufferAttribute(a, n)); const mt = s.m.material.clone(); mt.onBeforeCompile = s.m.material.onBeforeCompile; mt.customProgramCacheKey = s.m.material.customProgramCacheKey; mt.lightMap = tx; mt.vertexColors = !!g.attributes.color; const o = new THREE.Mesh(g, mt); o.name = 'tabletop'; root.add(o); made.push({ x: t.x, z: t.z, tris: s.n / 3, mat: mt.name, size: [x1 - x0, z1 - z0].map((u) => +u.toFixed(3)) }); }
  }
  return made;
}
