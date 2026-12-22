// ぬいキー「モビー」。形は mobby.glb、毛並みはここで一本ずつ生やす。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 太くて短い、先の丸い毛（もこもこしたぬいぐるみ風）
function fur(mesh, count = 7000, len = 0.0022, wide = 0.0009) {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, P = g.attributes.position, N = g.attributes.normal;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), area = []; let sum = 0;
  for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); sum += b.cross(c).length(); area.push(sum); }
  const pos = [], nor = [], col = [], p = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), d = new THREE.Vector3(), base = new THREE.Color(0xe2a830), tip = new THREE.Color(0xeab43e);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0, i = 0; k < count; k++) {
    const want = ((k + rnd()) / count) * sum; while (area[i] < want) i++;
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    a.fromBufferAttribute(P, i * 3); b.fromBufferAttribute(P, i * 3 + 1); c.fromBufferAttribute(P, i * 3 + 2); p.copy(a).addScaledVector(b.sub(a), u).addScaledVector(c.sub(a), v);
    n.fromBufferAttribute(N, i * 3);
    t.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize();
    d.copy(n).multiplyScalar(0.45).addScaledVector(t, (rnd() - 0.5) * 1.4).add(s.set(0, -0.45, 0)).normalize().multiplyScalar(len * (0.75 + rnd() * 0.5));
    s.copy(d).cross(n).normalize().multiplyScalar(wide);
    const q0 = p.clone().add(s), q1 = p.clone().sub(s), q2 = p.clone().add(d).addScaledVector(s, -0.6), q3 = p.clone().add(d).addScaledVector(s, 0.6), q4 = p.clone().addScaledVector(d, 1.3); // 先を丸くする
    const tri = [[q0, base], [q1, base], [q2, tip], [q0, base], [q2, tip], [q3, tip], [q3, tip], [q2, tip], [q4, tip]];
    for (let j = 0; j < 9; j += 3) tri.push(tri[j], tri[j + 2], tri[j + 1]); // 裏からも同じ明るさで見えるように
    for (const [q, cl] of tri) { pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); col.push(cl.r, cl.g, cl.b); }
  }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(h, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: 0x2a1a02 }));
}

// 返り値の原点は、いちばん上の輪（つるすところ）
export async function loadPlush(gl = new GLTFLoader()) {
  const { scene } = await gl.loadAsync('./assets/mobby.glb'), body = [];
  scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isMesh && o.material.name.startsWith('fur')) body.push(o); });
  for (const m of body) { m.material.color.set(0xe0a52c); m.material.emissive = new THREE.Color(0x241602); m.add(fur(m)); }
  scene.position.y = -0.138; const g = new THREE.Group(); g.add(scene); return g;
}
