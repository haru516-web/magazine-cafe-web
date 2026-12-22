// 店の外の通り。形と光は 3d/street.py で作って焼き付け、空・雨・ぬれた路面はその場で描く。
import { asset } from './lite.js';
import { TITLE } from './title.js';
import * as THREE from 'three';
import { drawCover } from './covers.js';
import { pave, paved } from './pave.js';

const K = 5, min = '"Shippori Mincho B1", "Hiragino Mincho ProN", serif', gothic = '"Zen Kaku Gothic New", "Hiragino Sans", sans-serif';
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t; };
const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<7;i++){v+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return v;}
`;
// ガラスの雨粒。p はガラスの上の位置(m)。xy=ゆがみ z=粒の濃さ
const DROPS = `vec3 drops(vec2 p,float t){vec3 o=vec3(0.);
 for(int k=0;k<2;k++){float s=k==0?26.:47.;vec2 q=p*s,i=floor(q),f=fract(q)-.5;float r=h1(i+float(k)*17.),l=fract(r*7.+t*(.03+.04*r));vec2 c=(vec2(h1(i+3.),h1(i+9.))-.5)*.5;float R=.10+.26*r*r,d=length((f-c)*vec2(1.,.85));float a=smoothstep(R,R*.6,d)*step(.45,r)*smoothstep(0.,.1,l)*smoothstep(1.,.8,l);o+=vec3((f-c)/R*a,a);}
 vec2 q=p*vec2(11.,1.6);float c=floor(q.x),r=h1(vec2(c,4.)),y=fract(q.y*.5+t*(.05+.12*r)+r*9.),x=fract(q.x)-.5+.18*sin(p.y*21.+r*30.);float a=step(.55,r)*smoothstep(.07,.02,abs(x))*smoothstep(0.,.04,y)*smoothstep(.6,.04,y);o+=vec3(x*6.*a,0.,a*.7);return o;}
`;

// ダウンロードは、ページを開いたらすぐ始める
export const fetchStreet = (rain) => ({ rain, glb: fetch(asset('street.glb')).then((r) => { if (!r.ok) throw Error('street.glb'); return r.arrayBuffer(); }), light: fetch(asset(`street_${rain ? 'rain' : 'sun'}.webp`)).then((r) => { if (!r.ok) throw Error('street light'); return r.blob(); }).then((b) => createImageBitmap(b, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })) });

export function makeSky(rain) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;${NOISE}
    void main(){vec3 v=normalize(d);float z=max(v.y,0.);vec2 p=v.xz/(z+.16);vec3 c;
    ${rain ? `float a=fbm(p*.9+fbm(p*.7)*.9),b=fbm(p*2.1+a*1.6);c=mix(vec3(.30,.335,.385),vec3(.15,.175,.215),smoothstep(0.,.75,z));c*=.72+.62*mix(a,b,.45);c=mix(c,vec3(.34,.37,.41),exp(-z*9.));`
    : `vec3 s=normalize(vec3(-.66,.62,.80));c=mix(vec3(.24,.42,.74),vec3(.10,.23,.55),smoothstep(.25,.9,z));c=mix(vec3(.60,.68,.80),c,smoothstep(0.,.42,z));c=mix(c,vec3(.95,.74,.54),exp(-z*8.)*.75);
      vec2 w=vec2(fbm(p*.8+3.),fbm(p*.8+11.));float n=fbm(p*.75+w*1.1),n2=fbm(p*.75+w*1.1+s.xz*.16),k=smoothstep(.44,.64,n);float sh=clamp(.62+(n-n2)*4.2,0.,1.);
      vec3 cl=mix(vec3(.50,.52,.62),vec3(1.16,1.0,.84),sh);cl=mix(vec3(1.0,.80,.62),cl,smoothstep(0.,.35,z));c=mix(c,cl,k*.92*smoothstep(.0,.10,z));float u=max(dot(v,s),0.);c+=vec3(1.,.72,.42)*(pow(u,8.)*.25+pow(u,900.)*8.);`}
    gl_FragColor=vec4(c,1.);}` });
  return new THREE.Mesh(new THREE.SphereGeometry(70, 48, 32), m);
}

export async function makeStreet({ files, gl, renderer, issue, name, date, floor, still, inside, small }) {
  const rain = files.rain, [glb, bmp] = await Promise.all([files.glb.then((b) => gl.parseAsync(b, './assets/')), files.light]);
  const lm = new THREE.Texture(bmp); Object.assign(lm, { flipY: false, channel: 1, colorSpace: THREE.SRGBColorSpace, anisotropy: 4, needsUpdate: true });
  const group = new THREE.Group(), leaf = new THREE.Group(), T = { value: 0 }, mats = new Map(), lit = []; leaf.position.set(-0.5, 0, 4.9);

  const curtain = tex(256, 256, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#ffd99a'); l.addColorStop(0.5, '#ffc67c'); l.addColorStop(1, '#d98f4c'); c.fillStyle = l; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x++) { const e = Math.min(x, w - x) / w, v = e < 0.27 ? 0.20 + 0.16 * Math.sin(x * 0.42 + Math.sin(x * 0.11) * 2) : 0; c.fillStyle = `rgba(90,40,12,${v})`; c.fillRect(x, 0, 1, h); } const r = c.createRadialGradient(w / 2, h * 0.3, 4, w / 2, h * 0.3, 90); r.addColorStop(0, '#fff6dcdd'); r.addColorStop(1, '#fff0'); c.fillStyle = r; c.fillRect(0, 0, w, h); });
  // 雨の日の路面：ぬれて暗くなり、くぼみに水がたまって街を映す
  const wet = (s) => { Object.assign(s.uniforms, floor, { tm: T });
    s.fragmentShader = `uniform sampler2D mir;uniform vec2 mres;uniform float tm;
      vec2 ripple(vec2 p){vec2 o=vec2(0.);for(int k=0;k<3;k++){vec2 q=p*(2.6+float(k)*1.3)+float(k)*5.1,i=floor(q),f=fract(q)-.5;float r=h1(i+float(k)*31.),t=fract(tm*(.75+.4*r)+r*13.);vec2 c=(vec2(h1(i+2.),h1(i+8.))-.5)*.5;float d=length(f-c),R=t*.42;o+=normalize(f-c+1e-4)*sin((d-R)*70.)*exp(-pow((d-R)*18.,2.))*(1.-t)*step(.25,r);}return o;}
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      /*PAVE*/float pud=smoothstep(.50,.60,fbm(wp.xz*vec2(.55,.9)+3.)+.055*pvR+.05*pvC-.05*pvH); diffuseColor.rgb*=mix(.58,.34,pud);`)
      .replace('#include <opaque_fragment>', `
      { vec3 vd=normalize(vViewPosition),gn=normalize(vNormal);vec2 q=gl_FragCoord.xy/mres;q.y=1.-q.y;float dist=length(vViewPosition);q+=(normal-gn).xy*mix(.10,.0,pud)+ripple(wp.xz)*${still ? '0.' : '.010'}*mix(.5,1.,pud)/(1.+dist*.12);
      float fr=.05+.95*pow(1.-clamp(dot(gn,vd),0.,1.),mix(3.6,2.6,pud));vec3 rf=vec3(0.);float wt=0.,rad=mix(.05,.006,pud);float lod=mix(3.5,.5,pud);
      for(int b=-4;b<=4;b++){float k=float(b)/4.,w=exp(-2.*k*k);rf+=textureLod(mir,clamp(q+vec2(0.,k*rad*1.8),.002,.998),lod).rgb*w;wt+=w;}
      outgoingLight+=min(rf/wt,vec3(5.))*fr*mix(.62,1.,pud); }
      #include <opaque_fragment>`); };
  // ガラス：雨の日は粒をつける
  const pane = (m, uv = 'wp.xy') => { m.onBeforeCompile = (s) => { s.uniforms.tm = T; s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nwp=transformed;'); s.fragmentShader = `uniform float tm;varying vec3 wp;${NOISE}${DROPS}` + s.fragmentShader.replace('#include <opaque_fragment>', `vec3 dr=drops(${uv},tm)*smoothstep(8.5,1.5,length(vViewPosition))*.8;outgoingLight+=vec3(.55,.62,.70)*dr.z*clamp(.35-dr.y*.6,0.,1.);diffuseColor.a=max(diffuseColor.a,dr.z*.55);
      #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'pane' + uv; };

  function dress(o, g) {
    const nm = o.material.name.split('.')[0], key = o.material.uuid + g; if (mats.has(key)) return mats.get(key); let m = o.material.clone(); for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
    if (g === 'fx') {
      if (nm === 'glass') { m.transparent = true; m.depthWrite = false; m.opacity = 0.13; m.roughness = 0.03; m.color.set(0x9fb0b0); if (rain) pane(m); lit.push(m); }
      else if (nm === 'lace') { m.transparent = false; m.alphaTest = 0.4; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.color.set(0); m.emissive.set(0xffdfb4); m.emissiveMap = m.map; m.emissiveIntensity = 0.62; }
      else if (nm === 'dglass') { m.roughness = 0.04; m.color.set(0x5a6872); m.metalness = 0.55; lit.push(m); if (rain) pane(m); }
      else if (nm === 'lit') m = new THREE.MeshBasicMaterial({ map: curtain, color: new THREE.Color().setScalar(rain ? 1.15 : 0.85) });
      else m = new THREE.MeshBasicMaterial({ color: nm === 'vend' ? new THREE.Color(0.85, 0.95, 1).multiplyScalar(rain ? 1.05 : 0.95) : new THREE.Color(1, 0.72, 0.4).multiplyScalar(rain ? 5 : 3) });
    } else {
      m.side = THREE.DoubleSide; m.lightMap = lm; m.lightMapIntensity = K * Math.PI; if (m.map && m.alphaTest === 0 && m.transparent) { m.transparent = false; m.alphaTest = 0.4; m.alphaToCoverage = true; } lit.push(m); const road = g === 'S_ground' && paved(nm), ground = g === 'S_ground' && rain;
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #ifdef USE_LIGHTMAP
          irradiance = lightMapIrradiance; radiance *= ${ground ? '0.' : 'mix(clamp(dot(lightMapIrradiance, vec3(.3, .55, .15)) * 1.1 + .08, 0., 1.), .75, metalnessFactor)'};
        #endif`); if (ground) wet(s); if (road) pave(s, nm, NOISE, THREE.ShaderChunk.lights_fragment_maps, asphalt); }; m.customProgramCacheKey = () => (ground ? 'wet' : 'street') + (road ? nm : '');
      if (rain && !ground && m.roughness > 0.3) m.roughness *= 0.8;
    }
    m.name = nm; mats.set(key, m); return m;
  }
  const top = (o) => { while (o.parent && o.parent !== glb.scene) o = o.parent; return o.name; }, meshes = []; glb.scene.updateMatrixWorld(true); glb.scene.traverse((o) => { if (o.isMesh) meshes.push([o, top(o)]); });
  const asphalt = meshes.find(([o]) => o.material.name?.startsWith('asphalt'))[0].material; if (asphalt.map) asphalt.map.anisotropy = 8;
  for (const [o, n] of meshes) {
    o.geometry.applyMatrix4(o.matrixWorld); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
    if (/^q_/.test(n)) {
      const map = n === 'q_sign' ? tex(2688, 160, (c, w, h) => { c.fillStyle = '#f2d79a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 140px ${TITLE}`; const L = [...name], k = 250; L.forEach((q, i) => c.fillText(q, w / 2 + (i - (L.length - 1) / 2) * k, h / 2 + 4)); })
        : n === 'q_plate' ? tex(340, 170, (c, w, h) => { c.fillStyle = '#f3e6cb'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a3222f'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#a3222f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 82px ${min}`; c.fillText('営業中', w / 2, h / 2 + 5); })
        : tex(600, 860, (c, w, h) => { c.fillStyle = '#1b2420'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${0.012 * ((i * 7) % 3)})`; c.fillRect((i * 97) % w, (i * 211) % h, 90, 3); } c.fillStyle = '#f6ecd4'; c.textAlign = 'center'; c.font = `700 46px ${gothic}`; c.fillText('ただいまの号', w / 2, 82); c.save(); c.translate(110, 116); drawCover(c, 380, 537, issue, { date }); c.restore(); c.font = `800 52px ${min}`; c.fillText('いらっしゃいませ', w / 2, 750); });
      o.material = new THREE.MeshBasicMaterial({ map, transparent: n === 'q_sign', color: new THREE.Color(1, rain ? 0.9 : 0.93, rain ? 0.76 : 0.84).multiplyScalar(n === 'q_sign' ? (rain ? 0.95 : 0.8) : rain ? 0.42 : 0.62) });
    } else o.material = dress(o, n.startsWith('fx') ? 'fx' : n);
    if (o.material.name === 'glass') o.renderOrder = 3;
    if (/door|plate/.test(n)) { o.geometry.translate(0.5, 0, -4.9); leaf.add(o); } else group.add(o);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.25, 0.1), new THREE.MeshBasicMaterial()); door.position.set(0.5, 1.12, 0); door.visible = false; leaf.add(door);
  const sky = makeSky(rain); sky.renderOrder = -1;
  // 空は一度だけ描いて貼りつける。同じ景色を、ガラスや金物への映り込みに使う
  const tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  { const s = new THREE.Scene(), rt = new THREE.WebGLCubeRenderTarget(small ? 768 : 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(1, 100, rt); s.add(sky); cc.update(renderer, s);
    sky.material.dispose(); sky.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { q: { value: rt.texture } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform samplerCube q;varying vec3 d;void main(){gl_FragColor=vec4(textureCube(q,d).rgb,1.);}' }); }
  { const s = new THREE.Scene(), rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true }), cc = new THREE.CubeCamera(0.2, 100, rt); s.add(sky, group); cc.position.set(0, 2.2, 10.5); cc.update(renderer, s); const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(rt.texture).texture; for (const m of lit) { m.envMap = env; m.envMapIntensity = m.name === 'glass' ? 0.8 : 1; m.needsUpdate = true; } pm.dispose(); rt.dispose(); }
  renderer.toneMapping = tone; group.add(sky);

  // 降る雨。見ている人のまわりだけに降らせ、店の中と日よけの下には降らせない
  let fall = null;
  if (rain && !still) {
    const n = small ? 3200 : 6000, geo = new THREE.InstancedBufferGeometry(), seed = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) seed[i] = Math.random(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); geo.instanceCount = n;
    fall = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tm: T }, vertexShader: `attribute vec4 seed;uniform float tm;varying float a;varying vec2 u;void main(){vec3 B=vec3(18.,9.,18.),c=cameraPosition;float sp=7.5+2.5*seed.w;vec3 p=seed.xyz*B;p.y-=tm*sp;p.x+=tm*.5;p=mod(p-c+B*.5,B)+c-B*.5;float len=.16+.16*seed.w;vec3 ax=normalize(vec3(-.065,1.,0.)),sd=normalize(cross(ax,p-c));float d=length(p-c),w=.0010+.0006*d;vec3 q=p+ax*len*position.y+sd*w*position.x;u=vec2(position.x,position.y);
      a=smoothstep(.6,1.8,d)*smoothstep(9.,5.,d)*.22;if(p.z<5.05||p.y<0.||(p.z<5.95&&p.y<2.7&&abs(p.x)>.9))a=0.;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fragmentShader: 'varying float a;varying vec2 u;void main(){if(a<.004)discard;gl_FragColor=vec4(vec3(.62,.68,.76),a*(1.-u.x*u.x)*smoothstep(0.,.25,u.y)*smoothstep(1.,.6,u.y));}' })); fall.frustumCulled = false; fall.renderOrder = 5; group.add(fall);
  }
  // 店内の窓も、雨の日は外が暗く、粒が流れる
  if (rain) {
    const view = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tm: T }, vertexShader: 'varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}', fragmentShader: `uniform float tm;varying vec3 wp;${NOISE}${DROPS}
      vec3 town(vec2 p){float y=p.y;vec3 c=mix(vec3(.10,.115,.14),vec3(.36,.42,.50),smoothstep(1.2,2.6,y+.25*vn(vec2(p.x*1.3,1.))));for(int i=0;i<3;i++){float k=float(i);vec2 q=p*vec2(1.1,1.4)+k*4.7,j=floor(q),f=fract(q)-.5;float r=h1(j+k);vec3 h=r>.8?vec3(1.,.28,.16):r>.65?vec3(.5,.8,1.):vec3(1.,.66,.30);c+=h*step(.52,r)*smoothstep(.15,.10,length(f-(vec2(h1(j+5.),h1(j+6.))-.5)*.5))*.42;}return c;}
      void main(){vec2 p=vec2(wp.x+wp.z,wp.y);vec3 d=drops(p,tm);vec3 c=town(p+d.xy*.35);c+=vec3(.5,.58,.66)*d.z*clamp(.12-d.y*.35,0.,.5);gl_FragColor=vec4(c,1.);}` });
    inside.traverse((o) => { if (!o.isMesh) return; if (o.material.name?.split('.')[0] === 'outside') o.material = view; else if (o.material.lightMap && !o.material.userData.dim) { o.material.userData.dim = true; o.material.lightMapIntensity *= 0.86; } });
  }
  return { group, leaf, door, rain, update(dt, p) { if (!still) T.value = (T.value + dt) % 3600; sky.position.set(p.x, 0, p.z); } };
}
