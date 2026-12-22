// 質感。革のしぼ、布の織り目、生地の気泡などを、物の形に沿って計算で描く。グラスの水滴と、飲みものの湯気も。
import * as THREE from 'three';

const NOISE = `float gh(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
vec3 gh3(vec3 p){return vec3(gh(p),gh(p+17.3),gh(p+41.7));}
float gn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gf(vec3 p){return gn(p)*.55+gn(p*2.1+3.)*.29+gn(p*4.3+9.)*.16;}`;
// k: 0=こまかなむら 1=革のしぼ 2=織り目 3=生地の気泡 4=ヘアライン
const KIND = ['gf(p)', 'gv(p)', 'gw(p)', 'gp(p)', 'gf(p*vec3(.06,1.,1.))'];
const EXTRA = ['', `float gv(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),r=g+gh3(i+g)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return smoothstep(0.,.42,sqrt(b)-sqrt(a))*.85+gn(p*3.)*.15;}`,
  'float gw(vec3 p){vec3 s=sin(p*6.2832);return .5+.17*(s.x*s.z+s.x*s.y+s.y*s.z)+.13*(abs(sin(p.x*3.1416+p.z*3.1416))-.5)+(gn(p*.35)-.5)*.2;}', 'float gp(vec3 p){float a=gn(p),b=gn(p*2.7+5.);return 1.-smoothstep(.56,.8,a)*.75-smoothstep(.6,.85,b)*.35+gn(p*5.)*.12;}', ''];
export function grain(m, { k = 0, f = 600, a = 0.00004, t = 0.08, r = 0.1 } = {}) {
  const u = { gF: { value: f }, gA: { value: a }, gT: { value: t }, gR: { value: r } }, was = m.onBeforeCompile; m.userData.grain = 'g' + k; m.customProgramCacheKey = () => m.userData.grain + (m.userData.lit ? 'lit' : '');
  m.onBeforeCompile = (q, w) => {
    was?.call(m, q, w); Object.assign(q.uniforms, u); q.vertexShader = 'varying vec3 vObj;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    q.fragmentShader = `varying vec3 vObj;uniform float gF,gA,gT,gR;float gH;\n${NOISE}\n${EXTRA[k]}\nfloat gg(vec3 p){return ${KIND[k]};}\n` + q.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n gH=gg(vObj*gF);{float big=gf(vObj*gF*.09+4.);diffuseColor.rgb*=1.+gT*((gH-.5)*1.3+(big-.5)*1.1);}')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+gR*(.5-gH),.04,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 {vec3 px=dFdx(vObj),py=dFdy(vObj);float w=max(length(px),length(py))*gF,fade=1.-smoothstep(.35,1.1,w);if(fade>.01){vec2 dH=vec2(gg((vObj+px)*gF)-gH,gg((vObj+py)*gF)-gH)*gA*fade;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1)*faceDirection;vec3 gr=sign(det)*(dH.x*r1+dH.y*r2);normal=normalize(abs(det)*normal-gr);}}`);
  }; return m;
}
// 色とつやから、それらしい質感を選ぶ。more.g で細かく決められる
export function std(color, rough = 0.6, metal = 0, more = {}) {
  const { g, ...rest } = more, clear = rest.transparent, base = { color, roughness: rough, metalness: metal, ...rest };
  if (clear) return new THREE.MeshStandardMaterial(base);
  if (metal > 0.5) return grain(new THREE.MeshStandardMaterial(base), { k: 0, f: 900, a: 0.000012, t: 0.05, r: 0.16, ...g });
  if (rough < 0.4) return grain(new THREE.MeshPhysicalMaterial({ clearcoat: 0.9, clearcoatRoughness: 0.07, ...base, roughness: Math.max(0.25, rough) }), { k: 0, f: 160, a: 0.00004, t: 0.05, r: 0.1, ...g });
  if (rough < 0.7) return grain(new THREE.MeshPhysicalMaterial({ clearcoat: 0.22, clearcoatRoughness: 0.35, ...base }), { k: 0, f: 750, a: 0.00006, t: 0.1, ...g });
  return grain(new THREE.MeshStandardMaterial(base), { k: 0, f: 900, a: 0.00012, t: 0.16, ...g });
}
export const LEATHER = { k: 1, f: 850, a: 0.00016, t: 0.16, r: 0.25 }, WEAVE = { k: 2, f: 900, a: 0.00013, t: 0.22, r: 0 }, CRUMB = { k: 3, f: 520, a: 0.0005, t: 0.3, r: 0 }, BAKED = { k: 0, f: 260, a: 0.0003, t: 0.55, r: 0.2 }, BRUSH = { k: 4, f: 2600, a: 0.00001, t: 0.05, r: 0.2 }, SPONGE = { k: 3, f: 900, a: 0.0004, t: 0.6, r: 0 };

/* ---- ガラス：映りこみだけを足す面と、ふちの濃さの面を重ねる ---- */
const edgeM = (tint = 0xe8f0ea, k = 0.5) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(tint) }, k: { value: k } }, vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;uniform float k;varying vec3 n,v;void main(){float e=pow(1.-abs(dot(normalize(n),normalize(v))),2.6);vec3 q=c*(.16+.42*e);gl_FragColor=vec4(q,(.035+e*.75)*k);}' });
export function glassy(q, { tint, k = 0.6, order = 3, rough = 0.03 } = {}) {
  const shine = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: rough, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), a = q.clone(), b = q.clone(), g = new THREE.Group(); a.material = shine; b.material = edgeM(tint, k); a.renderOrder = order + 1; b.renderOrder = order; g.add(b, a); return g;
}

/* ---- つめたいグラスの、水滴・曇り・つたうしずく ---- */
export function dew(geo, tint) {
  const u = { tm: { value: 0 }, lv: { value: 120 }, seed: { value: Math.random() * 50 }, c: { value: new THREE.Color(tint) } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 o,n,v,tx,ty;void main(){o=position;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;tx=normalMatrix*normalize(vec3(-position.z,0.,position.x));ty=normalMatrix*vec3(0.,1.,0.);gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform float tm,lv,seed;uniform vec3 c;varying vec3 o,n,v,tx,ty;${NOISE}
vec2 best;float hit;float fw;
void lay(vec2 p,float s,float den,float k){vec2 g=p/s,i=floor(g);float w=1.-smoothstep(.12,.5,fw/s);if(w<.02)return;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 j=i+vec2(x,y);vec3 h=gh3(vec3(mod(j.x,208./s),j.y,k+seed));if(h.x>den)continue;vec2 f=g-j-.5-(h.yz-.5)*.7;float r=.16+.3*fract(h.x*37.);f/=r;f.y*=.9-.12*step(f.y,0.);f.x*=1.+.12*sin(f.y*3.+h.y*6.);float d=dot(f,f);if(d<1.&&w>hit){hit=w;best=f;}}}
void main(){vec2 p=vec2((atan(o.z,o.x)/6.28319+.5)*208.,o.y*1000.);fw=max(length(dFdx(o)),length(dFdy(o)))*1000.;best=vec2(0.);hit=0.;float wet=smoothstep(lv+7.,lv-3.,p.y),clear=0.;
 lay(p,1.,.5*wet,1.);lay(p,2.,.42*wet,4.);lay(p,4.,.24*wet,2.);lay(p,8.,.10*wet,3.);
 // つたって落ちるしずく。止まっては動く
 float cw=16.,cx=floor(p.x/cw);for(int q=-1;q<=1;q++){float id=mod(cx+float(q),13.);vec3 h=gh3(vec3(id,3.,seed));float T=tm/(26.+46.*h.x)+h.y,cy=floor(T),f=fract(T);h=gh3(vec3(id,cy,seed+9.));f=clamp(f+.03*sin(f*44.)+.012*sin(f*97.),0.,1.);float top=min(lv-2.,126.),y0=mix(top,7.,f),x0=(cx+float(q)+.5)*cw+(h.x-.5)*8.;
  float dx=p.x-x0-sin(p.y*.21+h.y*9.)*1.1,dy=p.y-y0;float tr=step(0.,dy)*step(p.y,top)*smoothstep(1.5,.9,abs(dx))*smoothstep(75.,20.,dy);clear=max(clear,tr);if(tr>.4&&fract(dy*.23+h.z)>.25)hit*=.12;
  float r=1.5+h.z*.8;vec2 e=vec2(dx/r,dy/(r*(dy>0.?2.1:1.15)));float d=dot(e,e);if(d<1.){hit=1.;best=e;}
  vec2 b=vec2(dx*1.4,(fract(dy/7.+h.x)-.5)*7.);if(tr>.5&&length(b)<.62+.3*h.x){hit=1.;best=b/.95;}}
 vec3 N=normalize(n),V=normalize(v);float face=abs(dot(N,V)),fog=wet*(1.-clear)*(.12+.18*gf(vec3(p*.22,seed))+.1*gn(vec3(p*3.,1.)));
 vec3 col=mix(c,vec3(.62,.6,.56),.62)*.55;float al=fog*(.55+.6*(1.-face));
 if(hit>.02){float d=min(1.,dot(best,best));vec3 q=normalize(N*(sqrt(1.-d)+.25)+normalize(tx)*best.x*.95+normalize(ty)*best.y*.95),R=reflect(-V,q);float lo=smoothstep(.75,-.85,best.y);
  vec3 in0=mix(c*.42+.012,c*1.35+vec3(.17,.16,.14),lo*lo);in0*=1.-.34*smoothstep(.6,1.,d);float sp=pow(max(dot(R,normalize(vec3(-.35,.75,.55))),0.),70.)*1.5+pow(max(dot(R,normalize(vec3(.6,.35,.7))),0.),40.)*.35;in0+=vec3(1.,.93,.8)*sp+vec3(.9,.85,.75)*.10*pow(1.-max(dot(q,V),0.),3.);
  col=mix(col,in0,hit);al=mix(al,(.34+.42*lo*lo+.22*smoothstep(.5,.95,d))*smoothstep(1.,.84,d)+sp,hit);}
 gl_FragColor=vec4(col,clamp(al,0.,1.));}` });
  const q = new THREE.Mesh(geo, m); q.renderOrder = 6; q.userData.fx = 1; q.raycast = () => {}; q.userData.u = u; return q;
}
// 台に落ちた水玉。ふくらんだ粒が光を集める
const beadM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n,v,o;void main(){mat4 m=modelViewMatrix;\n#ifdef USE_INSTANCING\nm=m*instanceMatrix;\n#endif\nvec4 p=m*vec4(position,1.);n=normalize(mat3(m)*normal);v=-p.xyz;o=position;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v,o;void main(){vec3 N=normalize(n),V=normalize(v),R=reflect(-V,N);float e=pow(1.-max(dot(N,V),0.),2.),s=pow(max(dot(R,normalize(vec3(-.35,.75,.55))),0.),80.)*1.6;vec3 c=vec3(.30,.27,.23)*e+vec3(1.,.93,.8)*s;c+=vec3(.16,.12,.09)*smoothstep(.2,-1.,dot(N,vec3(-.3,.6,.4)));gl_FragColor=vec4(c,clamp(.12+e*.5+s,0.,1.));}' });
export function beads(list) { const geo = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), q = new THREE.InstancedMesh(geo, beadM(), list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, r, h = 0.5], i) => { o.position.set(x, y, z); o.scale.set(r, r * h, r * (0.85 + ((i * 7) % 5) * 0.07)); o.rotation.y = i * 1.7; o.updateMatrix(); q.setMatrixAt(i, o.matrix); }); q.renderOrder = 7; q.userData.fx = 1; q.raycast = () => {}; return q; }
export function wetRing(r0, r1) { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72, 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { r: { value: new THREE.Vector2(r0, r1) } }, vertexShader: 'varying vec3 o;void main(){o=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 o;uniform vec2 r;${NOISE}void main(){float k=(length(o.xy)-r.x)/(r.y-r.x),a=atan(o.y,o.x),e=.62+.5*(gf(vec3(cos(a)*3.,sin(a)*3.,2.))-.5)*2.;gl_FragColor=vec4(vec3(.012,.010,.008),.5*smoothstep(e,e-.3,k));}` })); q.rotation.x = -Math.PI / 2; q.userData.fx = 1; q.raycast = () => {}; return q; }

/* ---- 湯気。ほどけながら立ちのぼる ---- */
export function steam(w = 0.13, h = 0.25, amt = 1) {
  const u = { tm: { value: 0 }, amt: { value: amt }, seed: { value: Math.random() * 40 } }, geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, side: THREE.DoubleSide, vertexShader: 'varying vec2 q;void main(){q=vec2(uv.x*2.-1.,uv.y);vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);vec3 up=normalize(mix(normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),vec3(0.,1.,0.),.35));p.xyz+=vec3(1.,0.,0.)*position.x+up*position.y;gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform float tm,amt,seed;varying vec2 q;${NOISE}
float wisp(vec2 p,float s){float y=p.y,t=tm;vec3 a=vec3(p.x*1.5,y*2.3-t*.34,t*.05+s);vec2 w=vec2(gf(a),gf(a+vec3(5.2,1.3,2.)))-.5;float x=p.x+w.x*2.1*pow(y,.75)+sin(y*5.2-t*.9+s)*.13*y;float n=gn(vec3(x*3.4+w.y*2.4,y*2.7-t*.46,s+t*.07));float rd=pow(1.-abs(2.*n-1.),4.);float fine=pow(1.-abs(2.*gn(vec3(x*8.+w.x*5.,y*4.6-t*.6,s+9.))-1.),5.);return exp(-x*x*(11.-7.5*y))*(rd*.9+fine*.45+.035);}
void main(){float y=q.y,d=wisp(q,seed)+.7*wisp(vec2(q.x*1.12+.12,y),seed+13.);d*=smoothstep(0.,.16,y)*pow(1.-y,1.35)*smoothstep(1.,.72,abs(q.x));d*=.72+.5*gn(vec3(tm*.35,seed,0.));gl_FragColor=vec4(vec3(.62,.585,.53),clamp(d*.5*amt,0.,.5));}` });
  const q = new THREE.Mesh(geo, m); q.frustumCulled = false; q.renderOrder = 9; q.userData.fx = 1; q.userData.u = u; q.raycast = () => {}; return q;
}
// 見える大きさ。水滴や湯気は数えない
export function boundsOf(obj) { const b = new THREE.Box3(), one = new THREE.Box3(); obj.updateMatrixWorld(true); obj.traverse((m) => { if (m.isMesh && !m.userData.shade && !m.userData.fx) { if (m.isInstancedMesh) { m.computeBoundingBox(); one.copy(m.boundingBox); } else { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); one.copy(m.geometry.boundingBox); } b.union(one.applyMatrix4(m.matrixWorld)); } }); return b; }
