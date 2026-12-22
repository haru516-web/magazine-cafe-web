// 昔のカメラ風のフィルター。歩いているときの景色にも、撮った写真にも、同じものがかかる。
import * as THREE from 'three';

export const FILTERS = [['', 'そのまま'], ['ccd', 'CCDデジカメ'], ['film', '使い捨てカメラ'], ['mono', '白黒フィルム'], ['video', 'ビデオカメラ'], ['toy', 'トイカメラ'], ['keitai', 'ガラケー']];
const HEAD = `uniform sampler2D tDiffuse;uniform vec2 res;uniform vec4 win;uniform float tm;varying vec2 u;
float hs(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 T(vec2 p){return texture2D(tDiffuse,clamp(p,.001,.999)).rgb;}
// たて n 本の粗さで見た色
// win は写真になる範囲（撮影中は枠の中だけ）。粗さや明るさの中心を、写真の仕上がりにそろえる
vec2 grid(vec2 p,float n){n/=win.w;vec2 g=vec2(floor(n*res.x/res.y),n);return (floor(p*g)+.5)/g;}
vec3 low(vec2 p,float n){vec2 q=grid(p,n);n/=win.w;vec2 d=.25/vec2(n*res.x/res.y,n);return (T(q+d)+T(q-d)+T(q+vec2(d.x,-d.y))+T(q+vec2(-d.x,d.y)))*.25;}
vec3 sat(vec3 c,float s){return mix(vec3(lum(c)),c,s);}
// まわりの明るい所のにじみ
vec3 glow(vec2 p,float r,float th){r*=win.w;vec3 s=vec3(0.);for(int i=0;i<18;i++){float k=float(i)+.5,a=k*2.4,R=sqrt(k/18.)*r;s+=max(T(p+vec2(cos(a)*res.y/res.x,sin(a))*R)-th,0.);}return s/18./(1.-th);}
void main(){vec2 p=u,w=(u-win.xy)/win.zw,cc=(w-.5)*vec2(min(res.x*win.z/res.y/win.w,1.4),1.);float d=length(cc);vec3 c;float t=floor(tm*18.);
`;
const BODY = {
  // 白とびと紫のにじみ、強い光からたてに伸びる線、ざらつき、ききすぎた輪郭
  ccd: `vec2 e=vec2(res.y/res.x,1.)*win.w/820.;c=low(p,820.);vec3 b=(T(p+vec2(e.x,0.))+T(p-vec2(e.x,0.))+T(p+vec2(0.,e.y))+T(p-vec2(0.,e.y)))*.25;c+=(c-b)*1.1;
    float x=grid(p,820.).x,s=0.;for(int i=0;i<28;i++){float y=(float(i)+.5)/28.;s+=smoothstep(.86,.97,lum(T(vec2(x,y))))*(1.-.6*abs(y-p.y));}c+=vec3(.70,.66,1.)*min(s/28.,.5)*.42;
    vec3 g=glow(p,.035,.8);c+=vec3(.55,.30,.95)*lum(g)*.42*(1.-smoothstep(.75,1.,lum(c)));
    c*=1.30+.34*(1.-smoothstep(0.,.60,d))-.40*smoothstep(.35,.9,d);c=sat(c,.90)*vec3(.87,1.01,1.27);c=mix(c,smoothstep(0.,1.,c),.42)+vec3(.010,.020,.046);
    float dk=1.-smoothstep(.05,.75,lum(c));vec2 q=floor(p*vec2(res.x/res.y,1.)*820./win.w);c+=(hs(q+t*7.)-.5)*(.025+.050*dk);c+=(vec3(vn(q*.33+t*3.),vn(q*.33+40.+t*5.),vn(q*.33+90.+t*2.))-.5)*(.03+.085*dk);`,
  film: `c=mix(T(p),low(p,620.),.55);vec3 g=glow(p,.06,.72);c+=vec3(1.,.36,.14)*lum(g)*.42;c=sat(c,.92);
    c=mix(vec3(.075,.085,.060),vec3(1.,.965,.86),pow(clamp(c*1.08,0.,1.),vec3(.90,.94,1.06)));c+=vec3(-.010,.022,-.006)*(1.-lum(c));
    c*=1.10-.62*smoothstep(.28,.88,d);vec2 q=p*vec2(res.x/res.y,1.)*760./win.w;c+=(vn(q+t*17.)+hs(floor(q)+t*3.)*.5-.75)*.135*(1.-.5*lum(c));
    float lk=smoothstep(.30,0.,1.-w.x+.10*sin(w.y*5.+1.))*smoothstep(.1,.7,w.y);c=1.-(1.-c)*(1.-vec3(.95,.36,.08)*lk*.62);`,
  mono: `c=mix(T(p),low(p,900.),.3);float l=dot(c,vec3(.42,.48,.10));l+=lum(glow(p,.045,.74))*.22;l=mix(l,smoothstep(.02,.94,l),.8);l*=1.07-.55*smoothstep(.35,.95,d);vec2 q=p*vec2(res.x/res.y,1.)*820./win.w;l+=(vn(q+t*11.)+hs(floor(q)+t*5.)*.6-.8)*.15*(1.-abs(l-.45));c=vec3(l)*vec3(1.,.985,.955)+.012;`,
  // 色だけ横ににじみ、走査線が見える
  video: `float ln=floor(p.y*480./win.w);p.x+=(hs(vec2(ln,t))-.5)*.0014+.004*smoothstep(.985,1.,sin(p.y*3.+tm*.7))*(hs(vec2(ln,t+2.))-.5);c=low(p,480.);float y=lum(c)+(lum(c)-lum(T(p-vec2(.0022,0.))))*.7;vec3 k=vec3(0.);for(int i=0;i<7;i++)k+=T(p+vec2(-.004+.0021*float(i)+.002,0.));k/=7.;c=y+(k-lum(k))*1.38;
    c=c*vec3(1.02,.99,1.05)*.95+vec3(.045,.040,.062);c*=.90+.10*cos(p.y*480./win.w*6.2832);c+=(hs(vec2(floor(p.x*500.),ln)+t)-.5)*.085;c+=vec3(.6,.5,.9)*lum(glow(p,.03,.8))*.25;c*=1.06-.28*smoothstep(.45,.95,d);`,
  toy: `vec2 v=w-.5;float r2=dot(v,v);p=win.xy+(.5+v*(1.+.34*r2)*.93)*win.zw;c.r=T(p+v*.007*r2*4.).r;c.g=T(p).g;c.b=T(p-v*.007*r2*4.).b;c=mix(c,low(p,560.),smoothstep(.25,.75,d)*.8);c=sat(c,1.12)*vec3(.93,1.06,1.);
    c=vec3(smoothstep(-.04,.92,c.r),smoothstep(-.02,1.,c.g),c.b*.72+.115);c=mix(c,c*vec3(1.08,1.04,.80),lum(c));c*=1.22-1.10*smoothstep(.24,.82,d);c+=(hs(floor(u*res*.5)+t)-.5)*.045;`,
  keitai: `c=low(p,300.);vec2 e=vec2(res.y/res.x,1.)*win.w/300.;c+=(c-(low(p+vec2(e.x,0.),300.)+low(p-vec2(e.x,0.),300.))*.5)*.5;c=sat(c,.78);c=c*vec3(.98,1.05,.96)*1.05+vec3(.055,.065,.070);c*=1.05-.26*smoothstep(.4,.9,d);
    vec2 q=floor(p*vec2(res.x/res.y,1.)*300./win.w);c+=(vec3(hs(q+t),hs(q+7.+t),hs(q+13.+t))-.5)*.07;float dz=mod(q.x+q.y*2.,4.)/4.-.375;c=floor(c*vec3(20.,24.,20.)+.5+dz*.9)/vec3(20.,24.,20.);`,
};
const mats = {};
export function filterMaterial(id) {
  return (mats[id] ??= new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) }, win: { value: new THREE.Vector4(0, 0, 1, 1) }, tm: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HEAD + (BODY[id] ?? 'c=T(p);') + 'gl_FragColor=vec4(clamp(c,0.,1.),1.);}' }));
}

// 日付や REC の焼き込み。live は歩いているときの画面用の文字
const two = (n) => String(n).padStart(2, '0');
export const stampText = (id, hour) => { const d = new Date(), t = `${two(hour)}:${two(d.getMinutes())}`; return id === 'ccd' ? `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}  ${t}` : id === 'film' ? `'${two(d.getFullYear() % 100)} ${d.getMonth() + 1} ${d.getDate()}` : id === 'video' ? `● REC  ${t}` : ''; };
export function drawStamp(g, id, hour, x, y, w, h) {
  const text = stampText(id, hour); if (!text) return; const s = Math.min(w, h) * 0.048; g.save(); g.font = `700 ${s}px "Courier New", Menlo, monospace`; g.textBaseline = 'alphabetic';
  if (id === 'video') { g.textAlign = 'left'; g.shadowColor = '#000a'; g.shadowBlur = s * 0.2; g.fillStyle = '#ff4a3d'; g.fillText('●', x + s, y + s * 1.7); g.fillStyle = '#f4f4f4'; g.fillText(text.slice(1), x + s * 1.6, y + s * 1.7); }
  else { g.textAlign = 'right'; g.shadowColor = '#ff5a00'; g.shadowBlur = s * 0.45; g.fillStyle = id === 'film' ? '#ff8a3a' : '#ffa63d'; g.fillText(text, x + w - s, y + h - s); }
  g.restore();
}
