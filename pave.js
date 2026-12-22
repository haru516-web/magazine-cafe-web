// 路面の質感。アスファルトの石の粒、ひび、補修の跡、わだち、かすれた白線を、位置から計算で描く。
// 向きは x が道の流れ、z が道のはば（歩道のふちが 6.02）。1=1m。
const GLSL = `
vec4 stones(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=i+g,r=g+.12+.76*vec2(h1(c),h1(c+31.7))-f;float d=dot(r,r);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}a=sqrt(a);b=sqrt(b);return vec4(b-a,a,h1(id+7.1),h1(id+19.3));}
// 石のもり上がり。大小ふたつの粒を重ねる
float relief(vec2 p,float fa,float fb){float h=0.;if(fb>.01){vec4 s=stones(p/.0135);h+=fb*smoothstep(.02,.34,s.x)*(.55+.45*s.w);}if(fa>.01){vec4 s=stones(p/.0075+4.);h=max(h,fa*.7*smoothstep(.02,.4,s.x)*s.w);}return h;}
float box(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float rough1(vec2 p){return (vn(p*9.)+.5*vn(p*31.)+.25*vn(p*90.)-.87);}
`;
const COLOR = `
vec2 P=wp.xz;float px=sqrt(max(length(dFdx(P)),length(dFdy(P)))*min(length(dFdx(P))+1e-5,length(dFdy(P))+1e-5));px=max(px,max(length(dFdx(P)),length(dFdy(P)))*.45);
float fa=1.-smoothstep(.0025,.009,px),fb=1.-smoothstep(.007,.024,px);float pvH=0.,pvR=0.,pvC=0.;
#if PAVE < 2
  pvH=relief(P,fa,fb);float hs=relief(P+vec2(-.0025,.003),fa,fb);vec4 st=stones(P/.0135),s2=stones(P/.0075+4.);
  float rut=0.;for(int k=0;k<4;k++){float z=8.05+float(k)*1.62;rut+=exp(-pow((P.y-z+.12*vn(P*vec2(.25,.1)))/.30,2.));}pvR=min(rut,1.);
#endif
#if PAVE < 2
  #if PAVE == 1
  vec3 paint=diffuseColor.rgb;diffuseColor.rgb=texture2D(aMap,P/1.6).rgb*aCol;
  #endif
  { float big=fbm(P*vec2(.45,.8)),mid=fbm(P*vec2(1.6,3.8)+9.),str=fbm(P*vec2(.5,14.)+2.);float k=1.;vec3 tint=vec3(1.);
    // 粒：灰色を中心に、白っぽい石と茶色い石がまじる
    float tone=mix(.62,1.55,st.z*st.z)+(st.w>.94?.9:0.);vec3 sc=mix(vec3(1.),st.w<.22?vec3(1.12,.98,.84):vec3(.95,1.,1.05),.8);
    vec3 agg=mix(vec3(.50),sc*tone,smoothstep(.03,.30,st.x));agg=mix(agg,vec3(.6+1.1*s2.z),fa*.4*step(st.x,.12));
    tint*=mix(vec3(1.),agg,fb*.72);k*=1.+clamp((hs-pvH)*1.05,-.42,.65)*(1.-.35*pvR);
    k*=.80+.42*big;k*=.88+.26*mid;k*=.93+.14*str;k*=1.-.16*pvR;
    // 遠くても残る、細かいざらつき
    k*=.90+.20*vn(P*47.)*1.;k*=.95+.10*h1(floor(P*260.))*fb;
    // オイルのしみ
    float oil=smoothstep(.60,.78,vn(P*vec2(1.7,2.6)+40.)+.25*vn(P*13.))*exp(-pow((P.y-8.9)/.5,2.));k*=1.-.42*oil;
    // 補修の跡。新しい舗装は黒く、きわを黒い材でふさいである
    float e=.012*rough1(P),b1=box(P,vec2(3.7,9.35),vec2(2.5,.66))+e,b2=box(P,vec2(-1.9,8.3),vec2(.56,.56))+e,b3=box(P,vec2(-6.9,11.),vec2(.42,5.1))+e,b4=box(P,vec2(9.6,7.6),vec2(1.1,.5))+e;
    float bb=min(min(b1,b2),min(b3,b4)),in1=smoothstep(.004,-.004,bb);tint=mix(tint,mix(vec3(dot(tint,vec3(.33))),vec3(.86),.35)*vec3(.94,.97,1.03),in1);k*=mix(1.,.70+.10*vn(P*5.),in1);
    float seam=smoothstep(.013+px*.6,.005,abs(bb+.004))*(.55+.45*vn(P*4.+3.));k*=1.-.62*seam;
    // ひび。大きな割れと、わだちの細かい亀甲
    vec2 w=P+.10*vec2(vn(P*3.1),vn(P*3.1+9.))+.03*vec2(vn(P*14.),vn(P*14.+5.)),w2=P+.025*vec2(vn(P*17.),vn(P*17.+4.));vec4 c1=stones(w/1.45+2.3),c2=stones(w2/.17+11.);
    float wd=.0016+.0042*vn(P*2.3+7.),m1=smoothstep(.40,.56,fbm(P*.42+21.))*(1.-in1),m2=smoothstep(.56,.70,fbm(P*vec2(.45,.6)+63.)+.10*pvR)*(1.-in1);
    float cr=m1*smoothstep(wd+px*.8,wd*.35,c1.x*.72)*min(1.,wd*2.6/px),cr2=m2*smoothstep(.0014+px*.8,.0006,c2.x*.085)*min(1.,.004/px);pvC=max(cr,cr2*.8);
    k*=1.+.16*m1*smoothstep(.02,.006,c1.x*.72)*(1.-cr);k*=1.-.80*pvC;
    // 歩道のきわにたまった砂ぼこり
    float dust=exp(-(P.y-6.02)*5.5)*smoothstep(.25,.75,fbm(P*vec2(1.4,5.)))+.16*smoothstep(.5,.8,fbm(P*1.1+30.));
    diffuseColor.rgb*=tint*k*1.10;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.255,.195)*(.7+.6*vn(P*70.)),clamp(dust*.5,0.,.55)*(1.-.4*pvC)); }
  #if PAVE == 1
  { // 白線は、石の頭と割れ目からはげていく
    float wear=fbm(P*vec2(2.2,7.))*.75+.30*vn(P*vec2(21.,34.))+.22*pvH*fb+.10*smoothstep(.45,.6,fbm(P*.42+21.));float ed=min(abs(P.y-6.48),abs(6.62-P.y));if(P.y>10.)ed=min(abs(P.y-13.26),abs(13.4-P.y));wear+=.22*smoothstep(.016,0.,ed)*vn(P*60.);
    float gone=smoothstep(.70,.76,wear);
    float dirt=fbm(P*vec2(1.3,5.)+12.);paint*=mix(vec3(1.),vec3(.62,.58,.52),dirt*.85+.35*smoothstep(.55,.70,wear));paint*=1.+clamp((hs-pvH)*.55,-.25,.25);paint*=(.9+.2*vn(P*140.)*fb+.1*(1.-fb))*(1.-.7*pvC);diffuseColor.rgb=mix(paint,diffuseColor.rgb,gone); }
  #endif
#else
  { float g=vn(P*380.)*fa+.5*(1.-fa),pit=smoothstep(.80,.92,vn(P*120.))*fb,big=fbm(P*vec2(.9,2.2)+5.),run=fbm(P*vec2(6.,.8)+17.);
    diffuseColor.rgb*=(.86+.28*g)*(1.-.42*pit)*(.80+.40*big)*(.92+.16*run);
    vec2 q=P*1.35,i=floor(q);float r=h1(i+3.);vec2 c=vec2(h1(i+5.),h1(i+6.))*.7+.15;float gum=step(.70,r)*smoothstep(.028,.020,length(fract(q)-c+.006*vec2(vn(P*40.),vn(P*40.+7.))));diffuseColor.rgb*=1.-.40*gum;
    float curb=smoothstep(.05,.0,abs(P.y-5.62));diffuseColor.rgb*=1.-.30*curb*(.4+vn(P*9.));
    #if PAVE == 2
      if(P.y>5.62){float u=fract(P.x/.6+.5),j=min(u,1.-u)*.6;diffuseColor.rgb*=1.-.55*smoothstep(.007+px,.002,j);float chip=smoothstep(.62,.72,vn(P*vec2(11.,16.)))*smoothstep(.06,.0,6.02-P.y);diffuseColor.rgb*=1.-.35*chip;}
    #endif
  }
#endif
`;
const KIND = { asphalt: 0, line: 1, conc: 2, step: 3 };
export const paved = (name) => name in KIND;
export function pave(s, name, noise, chunk, asphalt) {
  s.uniforms.aMap = { value: asphalt.map }; s.uniforms.aCol = { value: asphalt.color };
  s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = `#define PAVE ${KIND[name]}\nvarying vec3 wp;uniform sampler2D aMap;uniform vec3 aCol;${noise}${GLSL}` + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR)
    // 白線のまわりは焼いた光が黒くにじんでいるので、すぐ外の光を使う
    .replace('#include <lights_fragment_maps>', `
    #ifdef USE_LIGHTMAP
      vec2 lmUv=vLightMapUv;
      #if PAVE == 0
        for(int k=0;k<2;k++){float d=wp.z-(k==0?6.55:13.33);if(abs(d)<.16){mat2 A=mat2(dFdx(vLightMapUv),dFdy(vLightMapUv))*inverse(mat2(dFdx(wp.xz),dFdy(wp.xz)));lmUv+=A*vec2(0.,sign(d)*.17-d);}}
      #endif
    #endif
` + chunk.replaceAll('vLightMapUv', 'lmUv'))
    // 石の粒のぶんだけ、面をでこぼこにする
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    #if PAVE < 2
      {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1)*faceDirection,A=.0016*fb;vec3 gr=sign(det)*(dFdx(pvH)*A*r1+dFdy(pvH)*A*r2);normal=normalize(abs(det)*normal-gr);}
    #endif`);
}
