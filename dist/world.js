import {floorBreaks} from './floor-breaks.js'
import {loadProps} from './props.js'
import {ambience} from './atmosphere.js'
import * as T from './three.module.min.js'
const $=s=>document.getElementById(s), touch=navigator.maxTouchPoints>0, V=T.Vector3, pi=Math.PI
const scene=new T.Scene(),rig=new T.Group(),cam=new T.PerspectiveCamera(69,1,.045,65)
scene.add(rig);rig.add(cam)
let renderer
function message(t){$('notice').hidden=false;$('notice').textContent=t;clearTimeout(message.id);message.id=setTimeout(()=>$('notice').hidden=true,5300)}
import {software} from "./software.js"
const surface=document.createElement("canvas"), gl=surface.getContext("webgl2",{antialias:true,xrCompatible:true});renderer=gl?new T.WebGLRenderer({canvas:surface,context:gl}):software(surface)
const view=renderer.domElement;document.body.prepend(view);renderer.xr.enabled=true
scene.background=new T.Color(0xe7f3c8)
let seed=728
function rand(){return (seed=seed*16807%2147483647)/2147483647}
const tex=(n,ext="jpg")=>{let t=new T.TextureLoader().load('./'+n+'.'+ext);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
const canvas=document.createElement('canvas');canvas.width=768;canvas.height=2048
const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,768,2048);ctx.scale(64,2048/40);ctx.translate(6,28)
let ao=new T.CanvasTexture(canvas);ao.flipY=false
const blocks=[]
function shadow(x,z,w,d,str=.67){ctx.save();ctx.translate(x,z);ctx.scale(w*.8+.23,d*.8+.23);let g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(0,0,0,'+str+')');g.addColorStop(.48,'rgba(0,0,0,'+str*.76+')');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()}
function block(x,z,w,d){blocks.push([x,z,w/2,d/2]);shadow(x,z,w,d)}
const sunTex=new T.TextureLoader().load('./sun.png')
sunTex.minFilter=T.LinearFilter;sunTex.generateMipmaps=false
const field=texField()
function texField(){
 const texture=new T.TextureLoader().load('./bounce.png',()=>U.ready.value=1)
 texture.flipY=false;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
 return texture
}
const lightAtlas=new T.TextureLoader().load('./lighting.png')
lightAtlas.flipY=false;lightAtlas.generateMipmaps=false;lightAtlas.minFilter=T.LinearFilter
const U={fixtureMap:{value:tex("props/fixtures")},curtainWind:{value:1},propMap:{value:tex("props/ward")},atlas:{value:lightAtlas},solar:{value:new V(0,1,0)},skyTint:{value:new V(1,1,1)},lamps:{value:.2},sprayMap:{value:tex("spray","png")},field:{value:field},ready:{value:0},reflection:{value:null},mirrorPass:{value:0},projectMirror:{value:new T.Matrix4()},depthMap:{value:sunTex},plaster:{value:tex('plaster')},tile:{value:tex('tile')},timber:{value:tex('wood')},quality:{value:2},clock:{value:0},oak:{value:tex('oak')},lime:{value:tex('lime')},stone:{value:tex('floor')},grove:{value:tex('grove')},ao:{value:ao},beam:{value:new V()},power:{value:0},gain:{value:1}}
const material=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:`
attribute float breeze;uniform float clock,curtainWind;attribute vec3 tint;attribute float kind;
varying vec3 p,n,c;varying vec2 st;varying float k;
void main(){p=position;
n=normal;
if(breeze>20.){
 vec2 pivot=vec2(.65,breeze-40.);
 float a=clock*.77,cs=cos(a),sn=sin(a);
 mat2 turn=mat2(cs,-sn,sn,cs);
 p.xz=pivot+turn*(p.xz-pivot);n.xz=turn*n.xz;
}else if(breeze!=0.){
 float phase=clock*.69-p.z*.59-p.x*.42;
 float wind=sin(phase)+.29*sin(phase*1.64+1.3);
 if(breeze<0.){
  float hem=-breeze;
  bool west=p.z> -20.;
  float wave=phase-1.6*hem;
  float billow=hem*curtainWind*(.083+.070*sin(wave)+.018*sin(wave*1.8));
  vec2 drift=vec2(billow,hem*hem*curtainWind*.034*wind);
  p.xz+=west?drift:drift.yx;
  p.y+=hem*hem*curtainWind*.019*(1.+sin(wave));
  n.y+=hem*curtainWind*.045*cos(wave);
 }else{
  float flutter=sin(phase*2.05+p.y*2.1+p.x-p.z);
  p.xz+=breeze*vec2(.051*wind+.012*flutter,.034*wind+.009*flutter);
  p.y+=breeze*.008*flutter;
 }
}
c=tint;st=uv;k=kind;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
`,fragmentShader:`
uniform sampler2D fixtureMap,propMap,field,reflection;uniform float ready,mirrorPass;uniform mat4 projectMirror;
vec2 sliceAt(vec2 xz,float layer){
 return textureLod(field,(vec2(mod(layer,8.),floor(layer/8.))+clamp(xz,vec2(.005,.0014),vec2(.995,.9986)))/vec2(8.,6.),0.).rg;
}
vec2 bounce(vec3 P){
 float h=clamp(P.y*10.-.5,0.,46.999);
 vec2 st=(P.xz+vec2(5.,26.25))/vec2(10.,37.);
 return mix(sliceAt(st,floor(h)),sliceAt(st,floor(h)+1.),fract(h));
}
uniform sampler2D sprayMap;uniform sampler2D depthMap,plaster,tile,timber;uniform float clock,quality;uniform sampler2D oak,lime,stone,grove,ao;
uniform sampler2D atlas;uniform vec3 solar,skyTint;uniform float lamps;
vec4 lightSlice(vec2 uv,float slice){
 vec2 coord=(vec2(mod(slice,5.),floor(slice/5.))+clamp(uv,vec2(.0125,.00338),vec2(.9875,.99662)))/vec2(5.,8.);
 return vec4(texture2D(atlas,coord).rgb,texture2D(atlas,coord+vec2(0.,.5)).r);
}
vec4 bakedLight(vec3 P){
 float h=clamp(P.y*4.-.5,0.,19.);
 vec2 uv=(P.xz+vec2(5.,26.25))/vec2(10.,37.);
 return mix(lightSlice(uv,floor(h)),lightSlice(uv,ceil(h)),fract(h));
}
uniform vec3 beam;uniform float gain,power;
varying vec3 p,n,c;varying vec2 st;varying float k;
float grid(float a,float b){return smoothstep(.012,.047,abs(fract(a/b+.5)-.5)*b);}
float visibleSun(vec3 P){
 float X=P.x+5.,Z=P.z+.47*X,H=P.y+.55*X;
 vec2 uv=vec2(Z/22.+.5,H/4.4);
 if(abs(Z)>11.||H<0.||H>=4.4)return 0.;
 return smoothstep(X-.09,X-.017,texture2D(depthMap,uv).r*12.);
}
void main(){
if(k>7.5&&k<12.5){
 vec3 eye=p-cameraPosition;
 float distanceOut=max(-5.-p.x,-26.-p.z);
 float shade=texture2D(lime,p.xz*.111).r;
 float canopy=texture2D(lime,(p.xz+p.y*vec2(.6,-.36))*.059).g;
 float sunPatch=smoothstep(.44,.735,canopy);
 float light=.54+max(dot(normalize(n),normalize(vec3(-.55,.7,.4))),0.)*.47;
 vec3 color=c*light;
 if(k<8.5)color*=texture2D(oak,vec2(p.y*.24,(p.x+p.z)*.96)).rgb*2.7;
 else if(k<9.5){
  float path=1.-smoothstep(.76,1.,abs(distanceOut-4.1-.62*sin(dot(p.xz,vec2(.63))))) ;
  color=mix(c,vec3(.81,.75,.55),path)*(.54+shade*.93)*texture2D(stone,p.xz*.07).rgb*1.99;
 }else if(k<10.5){
  vec4 leaf=texture2D(sprayMap,st);
  if(leaf.a<.42)discard;
  color=c*leaf.rgb*(.80+fract(st.y*2.)*.26+shade*.29);
 }else if(k<11.5)color*=texture2D(lime,(abs(n.y)>.6?p.xz:vec2(p.x+p.z,p.y))*.72).rgb*1.9;
 else color=texture2D(grove,st).rgb;
 color*=mix(.64,1.13,sunPatch)*(.79+.21*smoothstep(-.42,.76,p.y));
 float mist=1.-exp(-.054*max(distanceOut,0.));
 color=mix(color,vec3(.89,.96,.78),mist);
 // Project grime onto the window plane without blocking parallax.
 if(cameraPosition.x> -5.&&eye.x<-.001&&p.x< -5.){
  vec3 hit=cameraPosition+eye*((-5.-cameraPosition.x)/eye.x);
  if(abs(hit.z)<10.5){
   float dirt=texture2D(lime,hit.zy*.53).r;
   color=mix(color,vec3(.83,.89,.66),.31*(1.-dirt));
  }
 }
 gl_FragColor=vec4(color*skyTint*(mirrorPass<-.5?1.:gain),1.);
 return;
}
if(mirrorPass<-.5&&p.y<.017)discard;
vec3 v=p-cameraPosition;float dist=length(v);
vec3 N=normalize(n),V=-normalize(v);
bool floorFace=abs(N.y)>.7;
vec2 u=floorFace?p.xz:vec2(abs(N.x)>.7?p.z:p.x,p.y);
vec3 al=c,detail=vec3(.5,.5,.8);
if(k<.5){
 al*=texture2D(lime,u*.31).rgb*1.61;
 if(quality>.5)detail=texture2D(plaster,u*.31).rgb;
}else if(k<1.5){
 al*=texture2D(oak,u*.65).rgb*2.;
 if(quality>.5)detail=texture2D(timber,u*.65).rgb;
}else if(k<2.5){
 al*=texture2D(stone,u*.19).rgb*1.9;
 if(quality>.5)detail=texture2D(tile,u*.19).rgb;
}
if(k<.5&&p.y>.015&&p.y<.026&&p.x>.68&&p.z> -10.){
 vec2 rug=vec2(p.x-2.62,mod(p.z+3.,6.)-3.);
 vec2 diamond=abs(fract(rug*vec2(2.9,2.3))-.5);
 float thread=1.-smoothstep(.018,.045,abs(diamond.x+diamond.y-.35));
 al=mix(al,vec3(.56,.39,.18),thread*.68);
}
vec2 slope=(detail.rg-.5)*.68;
N=normalize(N+(floorFace?vec3(slope.x,0.,slope.y):abs(N.x)>.7?vec3(0.,slope.y,slope.x):vec3(slope,0.)));
float x=p.x+5.;
vec3 L=normalize(vec3(-1.,.55,.47));
float room=smoothstep(-11.,-10.,p.z);
vec4 baked=bakedLight(p+normalize(n)*.105);
float sun=dot(baked.rgb,solar);
if(room>.1)sun+=solar.y*(visibleSun(p)-baked.g);
sun=max(0.,sun);
float contact=texture2D(ao,(p.xz+vec2(6.,28.))/vec2(12.,40.)).r;
float edge=smoothstep(0.,.6,p.y)*smoothstep(0.,.65,4.6-p.y);
vec3 illumination=vec3(.15,.22,.255)+.067*N.y;
illumination+=room*(vec3(.125,.122,.035)+vec3(.63,.72,.42)*exp(-.43*x)+vec3(1.58,1.55,.86)*sun*max(dot(N,L),0.));
float ward=1.-smoothstep(-20.,-19.,p.z);
illumination+=ward*(vec3(.13,.18,.145)+vec3(.53,.66,.37)*exp(-.44*(26.+p.z))+vec3(1.05,1.12,.72)*sun*max(.18,dot(N,normalize(vec3(.15,.62,-1.)))));
illumination*=mix(.68,1.,edge);
if(p.y<.15)illumination*=contact*(.52+.48*smoothstep(0.,.6,5.-abs(p.x)));
vec2 b=bounce(p+normalize(n)*.098);
if(ready>.5){
 float cavity=smoothstep(.06,.86,b.r);
 illumination*=.31+.72*cavity;
 illumination+=vec3(.54,.62,.47)*b.g*(.45+.55*max(dot(N,L),0.));
}
float pendant=length(vec3(p.x-.65,p.y-3.18,mod(p.z+.55,6.)-3.));
illumination*=skyTint;
illumination+=vec3(1.22,.77,.40)*baked.a*lamps;
illumination+=vec3(1.,.91,.7)*power*(.4*smoothstep(.76,.98,dot(-V,beam))+smoothstep(.935,.99,dot(-V,beam)))*1.7/(1.+dist*dist*.047);
vec3 col=al*illumination;
if(k>2.5&&k<3.5)col+=skyTint*c*.38*pow(max(0.,dot(reflect(-V,N),L)),18.);

if(quality>.5&&k<3.5){
 float rough=clamp(detail.b,.22,.98);
 float fres=.05+.95*pow(1.-clamp(dot(N,V),0.,1.),5.);
 float spec=pow(max(0.,dot(N,normalize(L+V))),2./pow(rough,4.));
 col+=skyTint*room*sun*spec*vec3(.94,.9,.57)*(.17+fres);
 if(k>1.5&&k<2.5&&p.y<.05){
 vec3 R=reflect(-V,N);
 vec3 hit=p+R*x/max(.1,-R.x);
 float glass=smoothstep(.35,.5,hit.y)*(1.-smoothstep(3.7,4.,hit.y))*(1.-smoothstep(1.,1.25,abs(mod(hit.z+1.5,3.)-1.5)));
 if(mirrorPass>.5){
 vec4 clip=projectMirror*vec4(p,1.);
 vec2 uv=clip.xy/clip.w*.5+.5;
 vec2 warp=slope*.026+vec2(.002)*sin(p.xz*31.);
 float wet=smoothstep(.23,.58,1.-rough)*smoothstep(.1,.32,dist);
 vec3 reflected=texture2D(reflection,uv+warp).rgb;
 col=mix(col,reflected,wet*(.135+fres*.55));
}else col+=skyTint*vec3(.73,.83,.49)*room*glass*(1.-rough)*(.17+fres)*smoothstep(.13,.4,-R.x);
 }}
if(k>3.5)col=c*skyTint;
if(k>3.5&&k<4.5)col=c*(.19*skyTint+vec3(.92,.83,.67)*lamps);
if(k>3.5&&k<4.5&&p.y>3.)col*=1.27;
if(k>2.5&&k<3.5&&p.y>2.95&&pendant<.55)col*=.43;
if(k>3.5&&k<4.5&&p.y>2.7&&p.z< -10.5)col*=.9+.07*sin(clock*1.35+p.z);

if(k>5.5&&k<6.5)col=texture2D(grove,st).rgb*illumination*c*1.48;
if(k>6.5&&k<7.5){
 float linen=.88+.16*texture2D(lime,st*vec2(.42,2.)).g;
 float fold=.85+.15*cos(st.x*18.84956);
 col=c*linen*fold*(skyTint*(vec3(.49,.49,.39)+.14*abs(dot(N,V)))+.52*illumination);
}
if(k>12.5&&k<13.5)col=texture2D(propMap,st).rgb*(.10*skyTint+illumination);
if(k>13.5){
 vec3 paint=texture2D(fixtureMap,st).rgb;
 float shade=c.r*smoothstep(.32,.68,paint.g);
 col=paint*(.10*skyTint+illumination+shade*lamps*vec3(.92,.75,.51));
}
float fog=1.-exp(-(.021+.044*exp(-max(p.y,0.)*2.4)+ward*.021)*dist);

vec3 fogTint=mix(vec3(.13,.23,.26),vec3(.32,.41,.345),room)*skyTint;
fogTint+=ward*vec3(.045,.026,.012)*lamps;
col=mix(col,fogTint,fog);
if(quality>1.5&&(room>.1||ward>.5)&&mirrorPass>-.5){
 int steps=ward>.5?(quality>2.5?6:3):(quality>2.5?22:7);
 float haze=0.;
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 for(int i=0;i<22;i++){if(i>=steps)break;
 vec3 P=cameraPosition-V*min(dist,12.)*(float(i)+jitter)/float(steps);
 if(room>.1)haze+=visibleSun(P)*exp(-.32*(P.x+5.));
 else if(P.z< -19.)haze+=dot(bakedLight(P).rgb,solar)*exp(-.37*(26.+P.z));}
 col+=skyTint*(room>.1?solar.y:.48)*vec3(.94,1.,.56)*min(dist,12.)*haze*.069/float(steps);
}
col=mix(col,vec3(dot(col,vec3(.25,.65,.1))),.095);
// Cool shadow lift and a gentle shoulder for the bright exterior.
col=pow(max(col,vec3(0.)),vec3(1.16,1.13,1.09))*vec3(.97,1.,.97)+vec3(.009,.018,.027);
col=mix(col,.86+.14*(1.-exp(-4.15*(col-.76))),step(vec3(.76),col));
gl_FragColor=vec4(col*(mirrorPass<-.5?1.:gain),1.);
}`})
const moving=[]
const props=await loadProps(),animatedProps=[]
function prop(name,x,y,z,w,h,d,angle=0){
 const {vertices:v,indices,kind}=props[name],cs=Math.cos(angle),sn=Math.sin(angle)
 const start=data.kind.length
 for(const index of indices){
  const j=index*9,px=v[j]*w/30000,pz=v[j+2]*d/30000
  data.position.push(x+cs*px+sn*pz,y+v[j+1]*h/30000,z-sn*px+cs*pz)
  data.normal.push((cs*v[j+3]+sn*v[j+5])/30000,v[j+4]/30000,(-sn*v[j+3]+cs*v[j+5])/30000)
  const height=v[j+1]/30000
  const shade=name==='pendant'?(height>.08&&height<.49):name==='lamp'?(height>.73&&height<.985):false
  data.uv.push(v[j+6]/30000,v[j+7]/30000);data.tint.push(kind===13?1:Number(shade),1,1);data.kind.push(kind)
 }
 if(['fan','fern','curtain'].includes(name))animatedProps.push({name,start,indices,v,z})
}
function curtain(west,center,side){
 const w=west?.53:.66
 if(west)prop('curtain',-4.59,.39,center+side*(1.32-w/2),w,3.74,.14,pi/2)
 else prop('curtain',center+side*w/2,.80,-25.61,w,2.79,.14)
}
let data={position:[],normal:[],uv:[],tint:[],kind:[]}
function emit(g,color,k=0){
 let a=g.attributes,C=new T.Color(color).convertLinearToSRGB()
 for(let i=0;i<(g.index?.count||a.position.count);i++){
 let j=g.index?g.index.getX(i):i
 for(let key of ['position','normal','uv']){let t=a[key];data[key].push(t.getX(j),t.getY(j));if(key!='uv')data[key].push(t.getZ(j))}
 data.tint.push(C.r,C.g,C.b);data.kind.push(k)}
 g.dispose()
}
const wood=0x986d49,dark=0x503728,gold=0xc49954,wall=0xa9aa87,iron=0x343e37
function box(x,y,z,w,h,d,c=wood,k=1,ry=0,rz=0,rx=0){emit(new T.BoxGeometry(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z),c,k)}
function soft(x,y,z,w,h,d,c,k=0,ry=0){
 const r=Math.min(.063,w*.22,h*.31,d*.31),g=new T.BoxGeometry(w,h,d,5,5,5)
 const P=g.attributes.position,N=g.attributes.normal,v=new V(),q=new V(),limit=new V(w/2-r,h/2-r,d/2-r),lo=limit.clone().negate()
 for(let i=0;i<P.count;i++){
 v.fromBufferAttribute(P,i)
 for(let a of ['x','y','z']){let l=limit[a]+r,t=v[a]/l;v[a]=Math.sign(t)*(Math.abs(t)>.9?l:Math.abs(t)>.4?l-r*.55:l-r)}
 q.copy(v).clamp(lo,limit);v.sub(q).normalize();N.setXYZ(i,v.x,v.y,v.z);q.addScaledVector(v,r);P.setXYZ(i,q.x,q.y,q.z)}
 emit(g.rotateY(ry).translate(x,y,z),c,k)
}
function rod(a,b,r,c,k=3,t=r,s=10){let A=new V(...a),B=new V(...b),D=B.clone().sub(A);emit(new T.CylinderGeometry(t,r,D.length(),s).applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),D.normalize())).translate(...A.lerp(B,.5).toArray()),c,k)}
function ball(x,y,z,w,h,d,c,k=0){emit(new T.SphereGeometry(1,12,8).scale(w,h,d).translate(x,y,z),c,k)}
function panel(x,y,z,w,h,a=0){emit(new T.PlaneGeometry(w,h).rotateY(a).translate(x,y,z),0xffffff,5)}
function loungeFloor(){
 function surface(rings,height,color,kind){
  const loops=rings.map(ring=>ring.map(([x,z])=>new T.Vector2(x,z)))
  const faces=T.ShapeUtils.triangulateShape(loops[0],loops.slice(1))
  const points=loops.flat(),geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(p=>[p.x,height,p.y]),3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap(p=>[p.x,p.y]),2))
  geo.setIndex(faces.flatMap(([a,b,c])=>[c,b,a]));geo.computeVertexNormals();emit(geo,color,kind)
 }
 for(const rings of floorBreaks.slab)surface(rings,0,0xb4ac91,2)
 for(const rings of floorBreaks.soil){
  surface(rings,-.045,0x705139,0)
  for(const ring of rings)for(let i=0;i<ring.length;i++){
   const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length],geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute([x,0,z,u,0,v,u,-.046,v,x,-.046,z],3))
   geo.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2))
   geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();emit(geo,i%3===0?0x978975:0x776852,0)
   if(i%11===0&&Math.hypot(u-x,v-z)>.11){
    emit(new T.TetrahedronGeometry(1).scale(.06,.022,.037).rotateY(i*2.1).translate(x,.006,z),0xa39780)
   }
  }
 }
}
function base(z,w,d,H){
if(z===0)loungeFloor();else box(0,-.1,z,w,.2,d,0xb4ac91,2)
box(0,H+.1,z,w,.2,d,wall,0)
for(let i of [-1,1]){let x=i*w/2
if(w==10&&i<0)continue
box(x+i*.1,H/2,z,.2,H,d,wall,0)
box(x,.54,z,.09,1.08,d,0x615d45)
for(let y of [.1,1,1.09,H-.18,H-.07])box(x,y,z,.18,.09,d,dark)
for(let a=z-d/2;a<z+d/2;a+=.83)box(x,.54,a,.14,.89,.045,wood)
}}
base(0,10,21,4.6);base(-14.75,3.6,8.5,3);base(-22.5,8,7,3.65)
for(let [z,w,H] of [[-10.5,10,4.6],[-19,8,3.65],[10.5,10,4.6]]){
for(let i of [-1,1]){
box(i*(w/4+.55),H/2,z,w/2-1.1,H,.23,wall,0)
box(i*1.11,1.3,z,.18,2.6,.39,dark)
}
box(0,(H+2.48)/2,z,2.2,H-2.48,.23,wall,0);box(0,2.54,z,2.6,.2,.42,dark)
if(z>0)box(0,1.25,z,2.1,2.5,.13,wood)
}

for(let z=-9;z<=9;z+=3){
for(let y of [.18,4.34])box(-5,y,z,.38,y<1?.36:.57,3,wall,0)
for(let j of [-1,1])box(-5,2.2,z+j*1.36,.39,4.4,.3,wall,0)
prop('window',-4.97,.32,z,2.72,3.79,.35,pi/2)
for(let side of [-1,1])curtain(true,z,side)
}
for(let x of [-2.68,0,2.68])prop('window',x,.72,-26,2.69,2.83,.26)
for(let y of [.36,3.53])box(0,y,-26,8,y<1?.72:.28,.28,wall,0)
const glowTex=document.createElement('canvas');glowTex.width=glowTex.height=128
let gc=glowTex.getContext('2d'),grad=gc.createRadialGradient(64,64,0,64,64,64)
for(let [i,c] of [[0,'#fff'],[.2,'#ffffff77'],[.55,'#ffffff1c'],[1,'#fff0']])grad.addColorStop(i,c)
gc.fillStyle=grad;gc.fillRect(0,0,128,128)
let glowMap=new T.CanvasTexture(glowTex)
const halos=[]
function glow(x,y,z,s,color,opacity){let g=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,opacity,blending:T.AdditiveBlending,depthWrite:false}));g.scale.setScalar(s);g.position.set(x,y,z);scene.add(g);halos.push({sprite:g,opacity,windowGlow:x< -4})}
for(let z=-7.5;z<=7.5;z+=3){
box(0,4.42,z,10,.36,.42,wall,0)
for(let x of [-2.22,4.73]){
block(x,z,.53,.53)
prop('pillar',x,0,z,.86,4.51,.86)
}
if(z==-4.5||z==1.5||z==7.5){
 const X=.65,Z=z+.95
 prop('pendant',X,2.92,Z,.82,1.68,.82)
 glow(X,3.17,Z,2.55,0xffc078,.42)
}else{
prop('fan',.65,3.52,z+.95,1.99,1.08,1.75)
}

}
for(let z of [-9,-3,3,9]){
 prop('radiator',-4.68,0,z,1.16,.71,.32,pi/2);block(-4.68,z,.32,1.16)
}
for(let x of [-2.22,4.73,-4.65])box(x,4.44,0,.46,.34,21,wall,0)
function seat(x,z,w,a,c){
let b=(u,y,v,W,H,D,C,K=1)=>(K===0?soft:box)(x+Math.cos(a)*u+Math.sin(a)*v,y,z-Math.sin(a)*u+Math.cos(a)*v,W,H,D,C,K,a)
block(x,z,Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*.85,Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*.85)
if(w<1.5){prop('chair',x,0,z,w,1.13,.88,a);return}
for(let i of [-1,1]){
for(let j of [-1,1])b(i*(w/2-.09),.21,j*.33,.094,.42,.094,dark)
b(i*(w/2-.055),.51,0,.11,.48,.85,wood);b(i*(w/2-.055),.77,0,.14,.055,.89,dark)}
b(0,.3,0,w,.15,.86,dark);b(0,.66,-.38,w,.93,.12,wood)
let count=Math.round(w/.78),d=(w-.23)/count
for(let j=0;j<count;j++){
let u=(j-(count-1)/2)*d
b(u,.46,.03,d-.014,.19,.72,c,0);b(u,.81,-.264,d-.014,.55,.165,c,0)
for(let t of [-.18,.18])b(u+t,.83,-.18,.032,.032,.016,gold,3)
}}
function table(x,z,w,d){
block(x,z,w,d)
for(let i of [-1,1])for(let j of [-1,1])rod([x+i*(w/2-.09),0,z+j*(d/2-.09)],[x+i*(w/2-.09),.56,z+j*(d/2-.09)],.034,dark,1,.055)
box(x,.55,z,w,.095,d,wood);box(x,.21,z,w-.08,.05,d-.08,dark)
for(let i=0;i<4;i++)box(x+rand()*.35-.2,.606+i*.024,z+rand()*.15,.24,.023,.32,i%2?0xb6a581:0x6d3727,0,rand())
}
function plant(x,z,h){
block(x,z,.43,.43)
 prop('fern',x,0,z,h*1.03,h,h*.88)

}
for(let z of [-6,0,6]){
seat(3.9,z,2.45,-pi/2,0x59705d);seat(2.31,z-1.82,1.04,.28+z*.084,0x9b613f);seat(2.31,z+1.82,1.04,2.88+z*.044,0x9b613f)
table(2.33,z,1.14,1.83)
box(2.62,.01,z,3.84,.02,4.98,0x803f2e,0)
for(let i=0;i<5;i++){let w=3.73-i*.12,d=4.87-i*.12
for(let s of [-1,1]){
box(2.62+s*w/2,.022,z,.029,.004,d,0xc19961,0);box(2.62,.022,z+s*d/2,w,.004,.029,0xc19961,0)}}
let x=4.02,q=z+1.69
prop('lamp',x,0,q,.68,1.85,.68);glow(x-.23,1.56,q,2,0xffb347,.58)
// Recessed picture and four non-overlapping rails with a separate inner lip.
box(4.956,2.36,z,.035,1.78,2.48,dark,1)
for(const sign of [-1,1]){
 box(4.897,2.36+sign*.837,z,.126,.116,2.48,dark,1)
 box(4.897,2.36,z+sign*1.177,.126,1.558,.126,dark,1)
 box(4.817,2.36+sign*.790,z,.027,.024,2.25,gold,3)
 box(4.817,2.36,z+sign*1.116,.027,1.556,.022,gold,3)
}
emit(new T.PlaneGeometry(2.21,1.55).rotateY(-pi/2).translate(4.925,2.36,z),0x8b805e,6)
plant(-4.06,z-1.38,1.51);seat(-3.67,z+.57,1.02,1.84,0x806a44)
glow(-4.32,2.56,z,5,0xeaffaa,.29)
}
for(let z=-18;z<-10;z+=2){
for(let i of [-1,1]){
rod([i*1.5,2.76,z-1],[i*1.5,2.76,z+1],.075,iron)
box(i*1.69,1.9,z,.08,1.25,1.52,dark);box(i*1.64,1.9,z,.04,1.11,1.35,0x263837,3)
for(let j of [-1,0,1])box(i*1.6,1.9,z+j*.43,.045,1.16,.035,iron)
}
box(0,2.91,z,3.6,.17,.16,iron)
if(z%4==0){box(0,2.79,z,1.15,.08,.19,0xffe6b3,4);glow(0,2.7,z,1.8,0xffebbc,.36)}
}
for(let [x,z] of [[-2.79,-22]]){
let w=Math.abs(x)>2?1.48:.84
block(x,z,w,2.18)
prop('bed',x,0,z,1.12,1.10,2.18)
 prop('trolley',x+1.14,0,z+.68,.66,.86,.48);block(x+1.14,z+.68,.66,.48)
}
table(0,-24.84,1.56,.75);seat(.25,-23.7,1,2.9,0x666443);plant(3,-25,1.66);plant(-3,-25,1.22)
// Matching brass floor lamps beside the bed and along the east wall.
for(const [x,z] of [[-3.32,-23.73],[3.22,-20.40]]){
 prop('lamp',x,0,z,.58,1.65,.58);block(x,z,.56,.56)
 glow(x,1.44,z,1.82,0xffba79,.48)
}
// Salvaged upright piano on the east wall
block(3.41,-22.55,.97,2.05)
box(3.59,.75,-22.55,.53,1.5,1.96,dark)
for(let y of [.1,.78,1.46,1.53])box(3.54,y,-22.55,.63,.055,2.05,wood)
for(let j of [-1,1]){
 box(3.22,.82,-22.55+j*.945,.61,.17,.088,dark)
 rod([3.05,.07,-22.55+j*.945],[3.05,.78,-22.55+j*.945],.047,wood,1,.07)
 box(3.32,.06,-22.55+j*.945,.85,.106,.13,dark)
 box(3.3,1.15,-22.55+j*.46,.055,.45,.77,wood)
 box(3.26,1.15,-22.55+j*.46,.05,.38,.7,dark)
 box(3.18,.073,-22.55+j*.067,.23,.04,.05,gold,3)
}
box(3.15,.744,-22.55,.46,.06,1.83,dark)
for(let j=0;j<52;j++){
 let z=-23.41+j*.0338
 box(3.13,.79,z,.36,.033,.031,0xe9dcb7,3)
 if(![2,6].includes(j%7))box(3.21,.821,z+.017,.21,.033,.02,0x221e19,3)
}
block(2.08,-22.48,.52,.88);soft(2.08,.52,-22.48,.52,.13,.88,0x553628)
for(let j of [-1,1])for(let i of [-1,1])box(2.08+j*.19,.24,-22.48+i*.36,.07,.49,.07,dark)
// Corridor pipework and old luggage
for(let j of [-1,1]){
 for(let y of [.68,.78])rod([j*1.55,y,-18.92],[j*1.55,y,-10.6],.029,0x74513b)
 for(let z=-18.4;z<-11;z+=1.2)box(j*1.606,.73,z,.12,.19,.044,iron,3)
 let z=j<0?-13:-16.85
 block(j*1.14,z,.61,1.04)
 for(let a=0;a<(j<0?2:1);a++){
 let y=.18+.34*a;soft(j*1.14,y,z,.59,.33,1.03,a?0x59624e:0x774b36)
 for(let i of [-1,1])box(j*1.14,y,z+i*.33,.603,.34,.046,dark)
 box(j*.83,y,z,.04,.046,.225,gold,3)
 }}
// Fallen plaster, letters and splintered laths
for(let j=0;j<29;j++){
 let x=rand()*7-3.5,z=rand()*18-9
 if(j<9){z=-11.5-rand()*6.8;x=rand()*2.4-1.2}
 if(j>24){z=-20-rand()*4;x=rand()*3-1.5}
 for(let i=0;i<14;i++){
 let X=x+rand()*.95-.47,Z=z+rand()*.88-.44,l=.014+rand()**4*.12
 emit(new T.DodecahedronGeometry(1).scale(l,l*.19,l*.72).rotateY(rand()*6).translate(X,.014,Z),i%3?0x9f9b83:0x5c604c,0)
 shadow(X,Z,l,l,.38)}
 if(j%3==0)box(x,.035,z,.046,.04,.85,wood,1,rand()*3)
 if(j%2==0){let a=rand()*5
 box(x,.042,z,.198,.005,.28,0xd0b98c,0,a)
 for(let i=0;i<9;i++){let r=i*.015-.09;box(x+r*Math.sin(a),.045,z+r*Math.cos(a),.14-rand()*.04,.001,.003,0x524c41,3,a)}}
}
for(let z of [-6.75,2.24,8.4]){
 box(-.7,4.597,z,1.87,.014,1.45,0x262725,3)
 for(let i=0;i<6;i++)box(-1.48+i*.31,4.547,z,.057,.1,1.46,dark)
 for(let i=0;i<3;i++)box(-1.3+i*.43,4.36,z,.34,.035,1.28,wall,0,0,.17*i,.35+i*.2)
}
for(let i=0;i<640;i++){
let x=-4.74+rand()**2*4.6,z=rand()*20-10
box(x,.022,z,.035+rand()*.065,.009,.034,rand()<.5?0x948339:0x504726,0,rand()*6,rand()*.35)
}
const vineStart=data.kind.length
for(let i=0;i<95;i++){
let z=rand()*20-10,h=rand()*2.25
let prev=[-4.53,4.25,z]
for(let j=0;j<h;j+=.09){
 let a=[-4.53+.07*Math.sin(5*j),4.25-j,z+.11*Math.sin(6*j)]
 if(j>0)rod(prev,a,.006,0x4d5224,3,.006,3)
 let side=Math.cos(j*35)>0?1:-1
 emit(new T.OctahedronGeometry(1).scale(.022,.096,.055).rotateX(-side*.74).rotateY(rand()-.5).translate(a[0],a[1]-.044,a[2]+side*.048),rand()<.5?0x485721:0x77862c)
 prev=a
}
}
moving.push([vineStart,data.kind.length,2])
for(let x of [-3.67,-1.23,1.23,3.67]){
 box(x,1.83,-25.93,.21,3.66,.25,wall,0)
 curtain(false,x,Math.sign(x))
}
box(0,.731,-25.88,8,.085,.42,wood)
// Botanical clusters, new shoots and dry stalks growing through the tiles.
const botanicalStart=data.kind.length
for(let g=0;g<42;g++){
 const X=g<34?-4.39+rand()*.8:-2.18+rand()*.4,Z=g<34?rand()*19.9-9.95:1.5+3*(g%3)+rand()*.5
 shadow(X,Z,.52,.42,.55)
 for(let i=0;i<13;i++){
  let a=rand()*6.28,h=.125+rand()**2*.61,w=.014+rand()*.03,r=.07+rand()*.36
  let points=[],faces=[]
  for(let j=0;j<=4;j++){
   let t=j/4,d=r*(.18+t*t),y=-.045+(h+.059)*(1.72*t-t*t),f=w*(.04+Math.sin(t*pi))
   for(let sign of [-1,1])points.push(X+d*Math.cos(a)+sign*f*Math.sin(a),y,Z+d*Math.sin(a)-sign*f*Math.cos(a))
   if(j){let k=j*2;faces.push(k-2,k,k-1,k-1,k,k+1)}
  }
  let leaf=new T.BufferGeometry()
  leaf.setAttribute('position',new T.Float32BufferAttribute(points,3));leaf.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(20),2));leaf.setIndex(faces);leaf.computeVertexNormals()
  emit(leaf,[0x7b982d,0x61762c,0x96a339,0x3a5926,0xa69c52][i%5],0)
 }
}
// The clock face points toward the sun lounge.
prop('clock',0,2.81,-10.24,1.12,1.12,.25)
// A shared mesh with progressively longer draw ranges. All presets retain both gardens.
const interiorCount=data.kind.length,ends=[],trees=[]
function gardenPoint(ward,u,y,d){return ward?[u,y,-26-d]:[-5-d,y,u]}
// Canopy cards share one alpha-cutout atlas. Each alternate tile is mirrored.
function spray(ward,u,y,d,size,angle=rand()*pi,tilt=rand()*.8-.4,shrub=false){
 const pos=gardenPoint(ward,u,y,d)
 size=Math.min(size,Math.max(.28,(d-.19)*1.45))
 const geo=new T.PlaneGeometry(size,size*(shrub?.83:.86))
 const uv=geo.attributes.uv, col=rand()<.5?0:1,row=shrub?0:1
 for(let i=0;i<uv.count;i++)uv.setXY(i,(col+.015+.97*uv.getX(i))*.5,(row+.015+.97*uv.getY(i))*.5)
 emit(geo.rotateZ(shrub?0:(rand()-.5)*.45).rotateX(tilt).rotateY(angle).translate(...pos),
 [0xf4edcc,0xbac996,0xe1e5b7,0xcbd6aa][Math.floor(rand()*4)],10)
}
function tree(ward,u,d,h,r){
 const pt=(a,b,c)=>gardenPoint(ward,a,b,c),drift=rand()*.92-.46
 const near=d<3.5,mid=d<7,segments=near?5:mid?4:3
 const nodes=[]
 for(let j=0;j<=segments;j++){
  const t=j/segments
  nodes.push(pt(u+drift*t+.18*Math.sin(t*pi*2),-.55+(h+.55)*t,d+.27*Math.sin(t*pi)))
  if(j){
   const radius=r*Math.pow(1-(j-1)/segments,1.12)
   rod(nodes[j-1],nodes[j],radius,0x79705a,8,Math.max(.016,r*Math.pow(1-t,1.12)),near?7:5)
  }
 }
 if(near)for(let i=0;i<5;i++){
  const a=i*2*pi/5+rand()*.4
  rod(pt(u,-.41,d),pt(u+Math.cos(a)*r*2.6,-.42,d+Math.sin(a)*r*2.6),r*.35,0x786d50,8,.018,5)
 }
 const crown=near?6:mid?5:3
 for(let i=0;i<crown;i++){
  const a=i*2.399+rand()*.55,t=.39+i/crown*.43
  const reach=h*(.19+.10*rand())*(1-t*.48)
  const dx=Math.cos(a)*reach,dz=Math.sin(a)*reach
  const y=h*(t+.16),x=u+dx,depth=Math.max(.45,d+dz)
  const base=nodes[Math.min(segments-1,Math.floor(t*segments))]
  const elbow=pt(u+dx*.54,h*t,Math.max(.45,d+dz*.55))
  rod(base,elbow,r*.29,0x766b54,8,r*.17,5)
  rod(elbow,pt(x,y,depth),r*.17,0x766b54,8,.014,4)
  if(near)rod(elbow,pt(x+Math.cos(a+.75)*.32,y+.34,depth+.24),r*.11,0x776b56,8,.01,4)
  const size=h*(near?.40:mid?.47:.56)
  spray(ward,x,y+.27,depth,size,a+.7, -.18+rand()*.6)
  if(near||mid)spray(ward,x+.15,y+.24,depth+.12,size*.82,a+2.1,.20+rand()*.50)
 }
 spray(ward,u+drift*.25,h*.92,d,h*.44,ward?0:pi/2,-.14)
 if(mid)spray(ward,u+drift*.12,h*.90,d+.16,h*.39,ward?pi/2:0,.36)
 trees.push([ward,u,d,h])
}
function bush(ward,u,d,height){
 // Two intersecting angled cards cost four triangles and keep a stable silhouette.
 const a=(ward?0:pi/2)+(rand()-.5)*.85,y=-.43+height*.42
 spray(ward,u,y,d,height*1.25,a,0,true)
 spray(ward,u,y,d,height*1.13,a+pi/2,.12,true)
}
for(let ward of [false,true]){
 const span=ward?13:21
 for(let i=-span;i<=span;i+=3.25)tree(ward,i+rand(),9+rand()*6,5+rand()*6,.19+rand()*.31)
 for(let i=-span;i<=span;i+=4.8)tree(ward,i+rand()*2,3.8+rand()*2.3,4.7+rand()*4,.18+rand()*.17)
 for(let i of (ward?[-3.17,1.8,5.2]:[-10.5,-7.35,-2.1,1.45,5.32,9.98]))tree(ward,i,1.63+rand()*.91,4.1+rand()*2,.135+rand()*.13)
 for(let j=0;j<24;j++){
  let u=(rand()-.5)*(ward?14:29),d=.96+rand()*2.35
  bush(ward,u,d,.66+rand()*.98)
 }
 // Mossy stone garden wall with intermittent capped piers
 for(let i=-4;i<=4;i++){
  let place=(off,y,w,h,b,c)=>box(...gardenPoint(ward,i*3+off,y,7.45),w,h,b,c,11,ward?0:pi/2)
  place(0,.12,3,.98,.37,0xb0ab82)
  place(0,.64,3,.12,.49,0xd6cd9f)
  place(1.5,.32,.54,1.55,.56,0xa39d7d)
  place(1.5,1.14,.69,.14,.69,0xd4ccaa)
 }
}
// Continuous lawn and the misty forest edge
box(-7,-.55,-14,62,.24,60,0x819440,9)
for(let i=0;i<12;i++){
 let a=i*pi/6
 emit(new T.PlaneGeometry(17.2,24).rotateY(a).translate(-29*Math.sin(a),6,-11-29*Math.cos(a)),0xffffff,12)
}
ends.push(data.kind.length)
for(let level=1;level<=3;level++){
 for(let [ward,u,d,h] of trees){
  for(let j=0;j<(d<7?3:1);j++){
   let a=rand()*pi*2,dist=rand()*1.75
   spray(ward,u+Math.sin(a)*dist,h*(.57+rand()*.42),d+Math.cos(a)*dist*.57,h*(.16+rand()*.16))
  }
 }
 for(let ward of [false,true]){
  for(let i=0;i<34;i++){
   let u=(rand()-.5)*(ward?18:32),d=1+rand()*9
   if(i%2===0)bush(ward,u,d,.65+rand()*.9);else spray(ward,u,.12+rand()*.21,d,.85+rand()*1.14,undefined,undefined,true)
   if(i%3==0){
    let p=gardenPoint(ward,u,-.33,d)
    emit(new T.DodecahedronGeometry(1).scale(.32+rand()*.43,.15+rand()*.4,.38).rotateY(rand()*pi).translate(...p),0x96947b,11)
   }
  }
 }
 ends.push(data.kind.length)
}

data.breeze=new Float32Array(data.kind.length)
moving.push([botanicalStart,botanicalStart+42*13*24,3])
for(let [start,end,type] of moving)for(let i=start;i<end;i++){
 const y=data.position[3*i+1]
 data.breeze[i]=type<0?type:type===1?Math.max(0,y-.415)*.79:
 type===2?Math.max(0,4.24-y)*.63:Math.max(0,y-.015)*1.32
}
for(const {name,start,indices,v,z} of animatedProps){
 for(let i=0;i<indices.length;i++){
  const weight=v[indices[i]*9+8]/30000
  data.breeze[start+i]=name==='fan'?(weight?40+z:0):(name==='fern'?weight:-weight)
 }
}
for(let i=interiorCount;i<data.kind.length;i++)if(data.kind[i]===10)data.breeze[i]=((data.uv[2*i+1]*2)%1)*.85
const geo=new T.BufferGeometry()
for(let [name,array] of Object.entries(data))geo.setAttribute(name,new T.Float32BufferAttribute(array,name=='uv'?2:name=='kind'||name=='breeze'?1:3))
data=null;scene.add(new T.Mesh(geo,material))
const motes=new T.BufferGeometry(),dust=[]
for(let i=0;i<1600;i++){
 const a=rand(),b=rand(),c=rand()
 if(i%4===0)dust.push(a*7-3.5,b*3.3,-25.6+c*6.2)
 else dust.push(a*9-4.5,b*4,c*20-10)
}
motes.setAttribute('position',new T.Float32BufferAttribute(dust,3))
const specks=new T.Points(motes,new T.PointsMaterial({size:.027,color:0xffefbb,transparent:true,opacity:.76,map:glowMap,depthWrite:false}));scene.add(specks)
// One reduced-resolution mirrored view for wet tiles on higher desktop presets.
const mirrored=new T.PerspectiveCamera(),flip=new T.Matrix4().makeScale(1,-1,1)
const pool=new T.WebGLRenderTarget(1,1)
mirrored.matrixAutoUpdate=false
function drawWorld(){
 const q=U.quality.value
 U.mirrorPass.value=0
 if(gl&&!vr&&q>=2&&!touch){
  cam.updateWorldMatrix(true,false)
  mirrored.matrix.multiplyMatrices(flip,cam.matrixWorld)
  mirrored.projectionMatrix.copy(cam.projectionMatrix)
  mirrored.updateMatrixWorld(true)
  U.projectMirror.value.multiplyMatrices(mirrored.projectionMatrix,mirrored.matrixWorldInverse)
  const w=Math.min(q===3?1024:544,innerWidth)
  pool.setSize(w,Math.max(1,Math.round(w/cam.aspect)))
  U.mirrorPass.value=-1;U.reflection.value=null
  renderer.setRenderTarget(pool);renderer.render(scene,mirrored);renderer.setRenderTarget(null)
  U.mirrorPass.value=1;U.reflection.value=pool.texture
 }
 renderer.render(scene,cam)
}
// Trim optional leaf and rock clusters after sustained frame pressure.
let detail=0,elapsed=0,frames=0,priorTime=0
function budgetExterior(time){
 if(!gl)return
 const delta=time-priorTime
 priorTime=time
 if(delta<=0||delta>150||document.hidden){elapsed=frames=0;return}
 elapsed+=delta;frames++
 if(elapsed<2400)return
 const fps=1000*frames/elapsed
 if(fps<(vr?67:48)&&detail>0)detail--
 else if(fps>(vr?71:57)&&detail<U.quality.value)detail++
 geo.setDrawRange(0,ends[detail])
 elapsed=frames=0
}
let yaw=0,pitch=0,vr=false
function reset(){rig.position.set(-.26,0,8.72);yaw=.009;pitch=-.092;orient()}
function orient(){rig.rotation.y=yaw;cam.rotation.set(pitch,0,0);cam.position.set(0,1.61,0)}
reset()
function resize(){
 if(vr)return
 let q=$('quality').selectedIndex;U.quality.value=q;detail=gl?q:0;geo.setDrawRange(0,ends[detail]);renderer.setPixelRatio(Math.min(devicePixelRatio*(q==3?1.38:q==1?.92:1),[.72,1.13,1.65,2.25][q]));renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 specks.visible=q>0;renderer.xr.setFramebufferScaleFactor([.65,.82,1,1.22][q])
}
$('quality').selectedIndex=/OculusBrowser/.test(navigator.userAgent)?2:touch?1:2;resize();onresize=resize;$('quality').onchange=resize
const atmosphere=ambience(),tod=$('tod'),ambient=$('ambient'),curtainWind=$('curtainWind')
for(const el of [tod,ambient,curtainWind]){
 try{const saved=localStorage.getItem('stillwater.'+el.id);if(saved!==null&&Number.isFinite(+saved))el.value=saved}catch{}
}
function setAtmosphere(){
 U.curtainWind.value=+curtainWind.value
 $('windLabel').textContent=['Still','Gentle','Stronger'][+curtainWind.value]
 curtainWind.setAttribute('aria-valuetext',$('windLabel').textContent)
 const h=+tod.value
 const smooth=(a,b,n)=>T.MathUtils.smoothstep(n,a,b)
 const day=smooth(4.5,8,h)*(1-smooth(17,20.5,h))
 const noon=smooth(7,12,h)*(1-smooth(15,19,h))
 const warm=day*(1-noon)
 const middle=smooth(8,13,h)*(1-smooth(15,18.5,h))
 U.solar.value.set(h<13?(1-middle)*day:0,middle*day,h>=13?(1-middle)*day:0)
 U.skyTint.value.set(.105+.895*day+.10*warm,.16+.84*day-.22*warm,.29+.71*day-.43*warm)
 U.lamps.value=.13+1.28*(1-smooth(.12,.93,day))
 scene.background.setRGB(.90*U.skyTint.value.x,.95*U.skyTint.value.y,.76*U.skyTint.value.z,T.SRGBColorSpace)
 for(const halo of halos)halo.sprite.material.opacity=halo.opacity*(halo.windowGlow?day:U.lamps.value)
 specks.material.opacity=.27+.49*day
 const clock=String(Math.floor(h)).padStart(2,'0')+(h%1?':30':':00')
 $('hourLabel').textContent=clock;tod.setAttribute('aria-valuetext',clock)
 $('ambientLabel').textContent=ambient.value+'%'
 atmosphere.set(+ambient.value,day)
}
for(const el of [tod,ambient,curtainWind])el.oninput=()=>{
 setAtmosphere();try{localStorage.setItem('stillwater.'+el.id,el.value)}catch{}
 if(el===ambient)atmosphere.unlock()
}
setAtmosphere()
const song=$('music'),volume=$('volume'),state=$('playstate')
let fileURL='',pausedByUser=false,context,gainNode,waiting=false,held=0,repeatAt=0
try{volume.value=localStorage.getItem('stillwater.music')??35}catch{}
function applyMusic(){
 const v=Number(volume.value)
 $('level').textContent=v+'%'
 volume.setAttribute('aria-valuetext',v+' percent')
 if(gainNode)gainNode.gain.setTargetAtTime(v/100,context.currentTime,.015)
 else song.volume=v/100
 song.muted=v===0
 if(!v&&fileURL){song.pause();state.textContent='Muted'}
}
function startMusic(){
 if(!fileURL||pausedByUser||song.muted||waiting||song.error)return
 if(!context&&window.AudioContext){
  try{
   context=new AudioContext()
   const g=context.createGain()
   g.gain.value=Number(volume.value)/100
   g.connect(context.destination)
   context.createMediaElementSource(song).connect(g)
   gainNode=g
   song.volume=1
  }catch{}
 }
 if(gainNode&&context.state!=='running')context.resume().catch(()=>{})
 if(!song.paused)return
 const current=fileURL
 waiting=true
 song.play().catch(()=>{
  if(fileURL===current&&!song.muted&&!pausedByUser){
   pausedByUser=true
   state.textContent=song.error?'Unsupported audio. Choose another file.':'Press Play to start'
   $('toggle').textContent='Play'
  }
 }).finally(()=>{if(fileURL===current)waiting=false})
}
song.onplaying=()=>{state.textContent='Playing';$('toggle').textContent='Pause'}
song.onpause=()=>{
 if(!fileURL||song.error||!song.paused)return
 state.textContent=song.muted?'Muted':'Paused'
 $('toggle').textContent='Play'
}
song.onerror=()=>{
 if(!fileURL)return
 state.textContent='Unsupported audio. Choose another file.'
 $('toggle').hidden=true
}
function removeTrack(){
 const old=fileURL
 fileURL=''
 waiting=false
 pausedByUser=false
 song.pause()
 song.removeAttribute('src')
 song.load()
 if(old)URL.revokeObjectURL(old)
 $('fileTitle').textContent='Play music from this device'
 $('toggle').hidden=$('eject').hidden=true
 $('choose').textContent='Choose music'
 state.textContent='No file selected'
}
$('choose').onclick=()=>$('localFile').click()
$('localFile').onchange=e=>{
 const file=e.target.files[0]
 if(!file)return
 removeTrack()
 fileURL=URL.createObjectURL(file)
 song.src=fileURL
 $('fileTitle').textContent=file.name
 $('choose').textContent='Change music'
 $('toggle').textContent='Play'
 $('toggle').hidden=$('eject').hidden=false
 state.textContent=song.muted?'Muted':'Loading…'
 e.target.value=''
 startMusic()
}
$('eject').onclick=removeTrack
$('toggle').onclick=()=>{
 if(!song.paused){pausedByUser=true;song.pause();return}
 pausedByUser=false
 if(+volume.value===0){volume.value=35;volume.oninput()}
 else startMusic()
}
applyMusic()
volume.oninput=()=>{
 applyMusic()
 try{localStorage.setItem('stillwater.music',volume.value)}catch{}
 startMusic()
}
window.addEventListener('click',e=>{if(!e.target.closest('#sound'))startMusic()})
function adjustMusic(direction,time){
 if(direction&&(direction!==held||time>=repeatAt)){
  volume.value=Number(volume.value)+direction*5
  volume.oninput()
  repeatAt=time+(held===direction?160:450)
  if(!vr)message('Music · '+volume.value+'%')
 }
 held=direction
}
let keys={},sx=0,sy=0,look,joy,last=0,latch=false,wasA=false,wasB=false
const stick=$('stick'),panelUI=$('panel'),tips=$('tips')
const help=document.createElement('p')
help.textContent='Quest hands · Left thumb + index pinch and move your hand to walk. Right thumb + index pinch and slide sideways to turn. Right thumb + middle pinch toggles the flashlight. Release to stop. Raise the back of your left hand and hold your right index finger near MENU. Raise your right wrist and slide your left index around the clock dial to change the time of day. Enable hand tracking on your headset.'
panelUI.insertBefore(help,$('home'))
function hide(){tips.style.opacity=0}
function flash(){U.power.value=1-U.power.value;$('torch').classList.toggle('on',!!U.power.value)}
$('torch').onclick=flash
$('settings').onclick=()=>{clear();panelUI.showModal()}
$('close').onclick=()=>panelUI.close()
$('home').onclick=()=>{reset();panelUI.close()}
$('light').oninput=e=>U.gain.value=+e.target.value
$('full').hidden=!document.fullscreenEnabled
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
onkeydown=e=>{if(panelUI.open)return;keys[e.code]=1;if(!e.repeat&&e.code=='KeyF')flash()}
onkeyup=e=>keys[e.code]=0
function clear(){keys={};sx=sy=0;look=joy=null;stick.firstChild.style.transform='none'}
onblur=clear
if(touch){stick.hidden=false;tips.textContent='Joystick to move · Swipe to look'}
view.onpointerdown=e=>{if(look)return;look={id:e.pointerId,x:e.clientX,y:e.clientY};view.setPointerCapture(e.pointerId);hide()}
view.onpointermove=e=>{
 if(look?.id!==e.pointerId||vr)return
 const f=e.pointerType=='touch'?.005:.0034
 yaw-=(e.clientX-look.x)*f;pitch=T.MathUtils.clamp(pitch-(e.clientY-look.y)*f,-1.5,1.5);look.x=e.clientX;look.y=e.clientY
}
view.onlostpointercapture=e=>{if(e.pointerId==look?.id)look=null}
stick.onpointerdown=e=>{joy=e.pointerId;stick.setPointerCapture(joy);stick.onpointermove(e);hide()}
stick.onpointermove=e=>{if(joy!==e.pointerId)return
 let r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,l=Math.max(40,Math.hypot(x,y));sx=x/l;sy=y/l;stick.firstChild.style.transform='translate('+40*sx+'px,'+40*sy+'px)'}
stick.onlostpointercapture=()=>{joy=null;sx=sy=0;stick.firstChild.style.transform='none'}
if(gl)renderer.xr.addEventListener('sessionend',()=>{handControls.clear();vr=false;orient();resize();clear()})
$('vr').onclick=async()=>{
 if(!gl||!navigator.xr)return message('Open this link directly in Meta Quest Browser with WebXR and WebGL enabled.')
 try{
 let session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking']})
 clear();vr=true;cam.position.set(0,0,0);cam.rotation.set(0,0,0)
 try{await renderer.xr.setSession(session)}catch(e){await session.end();throw e}
 }catch(e){vr=false;orient();message('VR could not start. Check headset permissions and open the link in Quest Browser.')}
}
function free(x,z){
 if(z>10.08||z< -25.65||Math.abs(x)>(z> -10.5?4.4:z> -19?1.35:3.62))return false
 if((Math.abs(z+10.5)<.43||Math.abs(z+19)<.43)&&Math.abs(x)>.76)return false
 return !blocks.some(([a,b,w,d])=>Math.abs(x-a)<w+.21&&Math.abs(z-b)<d+.21)
}
const axis=a=>Math.abs(a)>.16?(Math.abs(a)-.16)/.84*Math.sign(a):0
function inputs(pads,sources){
 let x=0,z=0,r=0,t=0,vol=0,A=false,B=false
 for(let p of pads)if(p&&p.mapping!=='xr-standard'){
 vol+=Number(!!p.buttons[3]?.pressed)-Number(!!p.buttons[2]?.pressed);x+=axis(p.axes[0]);z+=axis(p.axes[1]);r+=axis(p.axes[2]);t+=axis(p.axes[3]);A||=p.buttons[0]?.pressed;B||=p.buttons[1]?.pressed}
 for(let s of sources){if(s.hand)continue;let g=s.gamepad;if(!g)continue
 let a=g.axes,i=a.length>=4?2:0
 if(s.handedness=='left'){vol+=Number(!!g.buttons[5]?.pressed)-Number(!!g.buttons[4]?.pressed);x+=axis(a[i]);z+=axis(a[i+1])}
 if(s.handedness=='right'){r+=axis(a[i]);A||=g.buttons[4]?.pressed;B||=g.buttons[5]?.pressed}}
 return {x,z,r,t,A,B,vol}
}
// WebXR hands: movement uses a pinch-held, head-relative virtual joystick.
// A separate middle-finger pinch on the right hand toggles the flashlight.
const handControls=(()=>{
 const jointNames=['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip']
 for(const finger of ['index','middle','ring','pinky'])for(const part of ['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip'])jointNames.push(finger+'-finger-'+part)
 const ends=[4,9,14,19,24],edges=[]
 for(let i=1;i<25;i++)edges.push([i===1||i===5||i===10||i===15||i===20?0:i-1,i])
 const states={}
 const skinMat=new T.MeshStandardMaterial({color:0xb98c6e,roughness:.89,metalness:0})
 const cuffMat=new T.MeshStandardMaterial({color:0x47574a,roughness:.96})
 const hemi=new T.HemisphereLight(0xe6efc9,0x49493e,1.65),key=new T.DirectionalLight(0xffe9c6,2.05)
 key.position.set(-4,7,4);scene.add(hemi,key)
 const sphereGeo=new T.SphereGeometry(1,12,8),shaftGeo=new T.CylinderGeometry(1,1,1,10,1)
 const temp=new T.Object3D(),basis=new T.Matrix4(),up=new V(0,1,0),dir=new V(),cross=new V(),normal=new V(),along=new V()
 const fingerEdges=edges.filter(([a,b])=>a!==0||b===1)
 function stamp(mesh,i,pos,scale,q){
  temp.position.copy(pos);temp.scale.copy(scale);temp.quaternion.copy(q);temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix)
 }
 const identity=new T.Quaternion(),segmentQ=new T.Quaternion(),size=new V(),center=new V()
 function model(s,name){
  const j=s.joints
  // Use the tracked knuckle spacing and wrist-to-knuckle length to fit a broad palm.
  along.copy(j[11]).sub(j[0]);const length=Math.max(.052,along.length());along.normalize()
  cross.copy(j[6]).sub(j[21]);const width=Math.max(.052,cross.length());cross.addScaledVector(along,-cross.dot(along)).normalize()
  normal.crossVectors(cross,along).normalize()
  if(name==='right')normal.negate()
  // A right-handed local basis for the palm ellipsoid.
  dir.crossVectors(along,normal).normalize()
  basis.makeBasis(dir,along,normal);s.palm.quaternion.setFromRotationMatrix(basis)
  s.palm.position.copy(j[0]).lerp(j[11],.54);s.palm.scale.set(width*.68,length*.65,.018)
  s.cuff.position.copy(j[0]).addScaledVector(along,-.018)
  s.cuff.quaternion.copy(s.palm.quaternion);s.cuff.scale.set(width*.46,.023,.018)
  s.dorsal.copy(normal);s.longitudinal.copy(along)
  for(let i=1;i<25;i++){
   const r=s.radii[i];stamp(s.fingers,i-1,j[i],size.setScalar(r),identity)
  }
  for(let i=0;i<fingerEdges.length;i++){
   const [a,b]=fingerEdges[i];dir.copy(j[b]).sub(j[a]);const len=Math.max(.001,dir.length())
   segmentQ.setFromUnitVectors(up,dir.normalize())
   const radius=Math.min(s.radii[a],s.radii[b])*.99
   center.copy(j[a]).lerp(j[b],.5)
   stamp(s.segments,i,center,size.set(radius,len+.004,radius),segmentQ)
  }
  s.fingers.instanceMatrix.needsUpdate=s.segments.instanceMatrix.needsUpdate=true
 }
 for(const name of ['left','right']){
  const group=new T.Group()
  const fingers=new T.InstancedMesh(sphereGeo,skinMat,24),segments=new T.InstancedMesh(shaftGeo,skinMat,fingerEdges.length)
  fingers.frustumCulled=segments.frustumCulled=false
  const palm=new T.Mesh(sphereGeo,skinMat),cuff=new T.Mesh(sphereGeo,cuffMat)
  group.add(palm,cuff,fingers,segments);group.visible=false;rig.add(group)
  const ring=new T.Mesh(new T.TorusGeometry(.022,.0028,5,22),new T.MeshBasicMaterial({color:0xfff0b6,depthTest:false}))
  ring.visible=false;ring.renderOrder=9;group.add(ring)
  states[name]={group,fingers,segments,palm,cuff,ring,joints:jointNames.map(()=>new V()),radii:new Float32Array(25),dorsal:new V(),longitudinal:new V(),anchor:new V(),center:new V(),right:new V(),forward:new V(),pinch:false,middle:false,armed:false}
 }
 // A floating wrist button can be activated before the hands overlap and obscure tracking.
 const watchCanvas=document.createElement('canvas');watchCanvas.width=256;watchCanvas.height=128
 const wc=watchCanvas.getContext('2d')
 const watchMap=new T.CanvasTexture(watchCanvas);watchMap.colorSpace=T.SRGBColorSpace
 const watch=new T.Mesh(new T.PlaneGeometry(.108,.054),new T.MeshBasicMaterial({map:watchMap,side:T.DoubleSide}))
 watch.visible=false;rig.add(watch)
 let watchProgress=-1
 function paintWatch(progress,opened){
  const step=Math.round(progress*12)
  const signature=step+(opened?20:0)
  if(watchProgress===signature)return
  watchProgress=signature
  wc.fillStyle=progress?'#42604c':'#14261e';wc.fillRect(0,0,256,128)
  wc.strokeStyle=progress?'#f6e6be':'#ead5a3';wc.lineWidth=8;wc.strokeRect(5,5,246,118)
  wc.textAlign='center';wc.fillStyle='#f6e6be';wc.font='bold 43px system-ui';wc.fillText(opened?'CLOSE':'MENU',128,57)
  wc.font='22px system-ui';wc.fillText('Hold finger near',128,91)
  wc.fillRect(12,108,232*step/12,8);watchMap.needsUpdate=true
 }
 paintWatch(0,false)
 const dialCanvas=document.createElement('canvas');dialCanvas.width=dialCanvas.height=384
 const dc=dialCanvas.getContext('2d'),dialMap=new T.CanvasTexture(dialCanvas);dialMap.colorSpace=T.SRGBColorSpace
 const dial=new T.Mesh(new T.PlaneGeometry(.137,.137),new T.MeshBasicMaterial({map:dialMap,transparent:true,side:T.DoubleSide,depthWrite:false}))
 dial.visible=false;rig.add(dial)
 let dialSignature='',dialSince=null,dialEngaged=false
 function drawDial(hovered){
  const h=+tod.value,signature=h+'|'+hovered+'|'+dialEngaged
  if(signature===dialSignature)return
  dialSignature=signature
  dc.clearRect(0,0,384,384);dc.fillStyle='#14261e';dc.beginPath();dc.arc(192,192,185,0,2*pi);dc.fill()
  dc.lineWidth=hovered?8:4;dc.strokeStyle=hovered?'#ffdb86':'#94ad93';dc.stroke()
  for(let i=0;i<24;i++){
   const a=i*pi/12,outer=170,inner=i%6===0?146:158
   dc.strokeStyle=i%6===0?'#f4e2bc':'#91a894';dc.lineWidth=i%6===0?5:2
   dc.beginPath();dc.moveTo(192+Math.sin(a)*inner,192-Math.cos(a)*inner);dc.lineTo(192+Math.sin(a)*outer,192-Math.cos(a)*outer);dc.stroke()
  }
  dc.textAlign='center';dc.font='bold 25px system-ui';dc.fillStyle='#e5d8b4'
  dc.fillText('00',192,48);dc.fillText('06',332,200);dc.fillText('12',192,350);dc.fillText('18',52,200)
  const angle=h*pi/12
  dc.strokeStyle='#ffd477';dc.lineWidth=6;dc.beginPath()
  dc.moveTo(192+Math.sin(angle)*109,192-Math.cos(angle)*109);dc.lineTo(192+Math.sin(angle)*176,192-Math.cos(angle)*176);dc.stroke()
  dc.font='23px system-ui';dc.fillStyle='#adbea8';dc.fillText('TIME OF DAY',192,168)
  dc.font='bold 48px system-ui';dc.fillStyle='#fff0d2';dc.fillText($('hourLabel').textContent,192,219)
  dc.font='20px system-ui';dc.fillText('Slide outer ring',192,249)
  dialMap.needsUpdate=true
 }
 function checkDial(pose,time){
  const l=states.left,r=states.right
  dial.visible=r.group.visible&&!menuOpen
  if(dial.visible){
   dial.position.copy(r.joints[0]).addScaledVector(r.longitudinal,.008).addScaledVector(r.dorsal,.075)
   rel.set(pose.position.x,pose.position.y,pose.position.z).sub(dial.position).normalize()
   dial.visible=rel.dot(r.dorsal)>-.10&&r.dorsal.y>-.48
   watchZ.copy(r.dorsal).lerp(rel,.42).normalize()
   watchX.crossVectors(r.longitudinal,watchZ).normalize();watchY.crossVectors(watchZ,watchX).normalize()
   dial.quaternion.setFromRotationMatrix(basis.makeBasis(watchX,watchY,watchZ))
  }
  let near=false,ring=false
  if(dial.visible&&l.group.visible&&l.joints[4].distanceTo(l.joints[9])>.030){
   localTip.copy(l.joints[9]).sub(dial.position).applyQuaternion(inv.copy(dial.quaternion).invert())
   const radius=Math.hypot(localTip.x,localTip.y)
   near=radius<.088&&localTip.z>-.035&&localTip.z<.065
   ring=near&&radius>.036
  }
  if(ring){
   if(dialSince===null)dialSince=time
   if(time-dialSince>=160||dialEngaged){
    dialEngaged=true
    const angle=(Math.atan2(localTip.x,localTip.y)+2*pi)%(2*pi)
    const h=(Math.round(angle*48/(2*pi))%48)/2
    if(+tod.value!==h){tod.value=h;tod.oninput()}
   }
  }else{dialSince=null;dialEngaged=false}
  if(dial.visible)drawDial(near)
  return near
 }
 const menuCanvas=document.createElement('canvas');menuCanvas.width=1024;menuCanvas.height=768
 const mc=menuCanvas.getContext('2d'),menuMap=new T.CanvasTexture(menuCanvas);menuMap.colorSpace=T.SRGBColorSpace
 const menu=new T.Mesh(new T.PlaneGeometry(.59,.4425),new T.MeshBasicMaterial({map:menuMap,side:T.DoubleSide}))
 menu.visible=false;rig.add(menu)
 const marker=new T.Mesh(new T.SphereGeometry(.007,8,6),new T.MeshBasicMaterial({color:0xffd376,depthTest:false}))
 marker.visible=false;marker.renderOrder=12;rig.add(marker)
 let environmentPage=false,menuOpen=false,watchSince=null,watchLocked=false,contact=null,contactAt=0,contactLocked=false,menuSignature=''
 const localTip=new V(),rel=new V(),watchX=new V(),watchY=new V(),watchZ=new V(),inv=new T.Quaternion(),menuQ=new T.Quaternion()
 const buttons=[]
 function pressRect(id,x,y,w,h,label,action){
  buttons.push({id,x,y,w,h,action})
  mc.fillStyle=contact?.id===id?'#a6bfa0':'#364b40';mc.fillRect(x,y,w,h)
  mc.strokeStyle='#7d987c';mc.lineWidth=2;mc.strokeRect(x,y,w,h)
  mc.fillStyle=contact?.id===id?'#13231b':'#f2e6c5';mc.textAlign='center';mc.font='bold 27px system-ui';mc.fillText(label,x+w/2,y+h/2+9)
 }
 function drawMenu(){
  const labels=['Low','Medium','High','Ultra']
  const signature=[environmentPage,tod.value,ambient.value,curtainWind.value,contact?.id,$('quality').selectedIndex,$('light').value,$('speed').value,$('turn').selectedIndex,volume.value,song.paused,!!fileURL,U.power.value].join('|')
  if(signature===menuSignature)return
  menuSignature=signature;buttons.length=0
  mc.fillStyle='#13251f';mc.fillRect(0,0,1024,768);mc.strokeStyle='#abc6a5';mc.lineWidth=6;mc.strokeRect(8,8,1008,752)
  mc.textAlign='left';mc.fillStyle='#f3e5c2';mc.font='bold 43px Georgia';mc.fillText('Stillwater · Settings',40,65)
  pressRect('close',861,24,123,56,'Close',closeMenu)
  function label(t,y){mc.fillStyle='#d8e7ce';mc.textAlign='left';mc.font='30px system-ui';mc.fillText(t,40,y+38)}
  function val(t,y){mc.fillStyle='#f2dfb8';mc.textAlign='center';mc.font='bold 29px system-ui';mc.fillText(t,720,y+37)}
  function adjust(name,y,change){pressRect(name+'-',550,y,82,55,'−',()=>change(-1));pressRect(name+'+',808,y,82,55,'+',()=>change(1))}
  pressRect('page',335,591,354,62,environmentPage?'General settings':'Environment',()=>{environmentPage=!environmentPage})
  if(environmentPage){
   label('Time of day',150);val($('hourLabel').textContent,150)
   adjust('time',150,d=>{tod.value=(+tod.value+d+24)%24;tod.oninput()})
   label('Curtain wind',360);val($('windLabel').textContent,360)
   adjust('wind',360,d=>{curtainWind.value=T.MathUtils.clamp(+curtainWind.value+d,0,2);curtainWind.oninput()})
   label('Ambience volume',255);val(ambient.value+'%',255)
   adjust('ambient',255,d=>{ambient.value=T.MathUtils.clamp(+ambient.value+d*5,0,100);ambient.oninput()})
  }else{
  label('Graphics',115);val(labels[$('quality').selectedIndex],115)
  adjust('graphics',115,d=>{let q=T.MathUtils.clamp($('quality').selectedIndex+d,0,3);$('quality').selectedIndex=q;U.quality.value=q;detail=q;geo.setDrawRange(0,ends[q]);specks.visible=q>0})
  label('Brightness',192);val(Math.round(+$('light').value*100)+'%',192)
  adjust('brightness',192,d=>{$('light').value=T.MathUtils.clamp(+$('light').value+d*.1,.6,2);$('light').oninput({target:$('light')})})
  label('Walk speed',269);val((+$('speed').value).toFixed(1),269)
  adjust('speed',269,d=>{$('speed').value=T.MathUtils.clamp(+$('speed').value+d*.2,.6,3)})
  label('Turning',346)
  pressRect('turn',550,346,340,55,$('turn').selectedIndex?'Smooth':'Snap 30°',()=>{$('turn').selectedIndex=1-$('turn').selectedIndex;latch=false})
  label('Music volume',423);val(volume.value+'%',423)
  adjust('volume',423,d=>{volume.value=T.MathUtils.clamp(+volume.value+d*5,0,100);volume.oninput()})
  label('Flashlight',500);pressRect('light',550,500,340,55,U.power.value?'On':'Off',flash)
  pressRect('audio',40,591,280,62,!fileURL?'No music loaded':song.paused?'Play music':'Pause music',()=>{if(fileURL)$('toggle').onclick()})
  }
  pressRect('exit',704,591,280,62,'Exit VR',()=>{renderer.xr.getSession()?.end()})
  mc.fillStyle='#9db4a6';mc.textAlign='left';mc.font='24px system-ui';mc.fillText('Touch with your right index finger. Load music outside VR.',40,716)
  menuMap.needsUpdate=true
 }
 function suppress(){for(const s of Object.values(states)){s.pinch=s.middle=s.armed=false;s.ring.visible=false}}
 function closeMenu(){menuOpen=false;menu.visible=false;marker.visible=false;contact=null;contactLocked=true;suppress();menuSignature=''}
 function openMenu(pose){
  menuOpen=true;menu.visible=true;contact=null;contactLocked=true;menuSignature='';suppress()
  menu.position.set(0,-.18,-.49).applyQuaternion(orientation).add(new V(pose.position.x,pose.position.y,pose.position.z))
  menu.quaternion.copy(orientation);drawMenu()
 }
 function checkMenu(pose,time){
  const l=states.left,r=states.right
  watch.visible=l.group.visible
  if(watch.visible){
   watch.position.copy(l.joints[0]).addScaledVector(l.longitudinal,.008).addScaledVector(l.dorsal,.062)
   rel.set(pose.position.x,pose.position.y,pose.position.z).sub(watch.position).normalize()
   // Permit a gently angled wrist, while leaving palm-up/system gestures alone.
   watch.visible=rel.dot(l.dorsal)>-.10 && l.dorsal.y>-.48
   watchZ.copy(l.dorsal).lerp(rel,.42).normalize()
   watchX.crossVectors(l.longitudinal,watchZ).normalize()
   watchY.crossVectors(watchZ,watchX).normalize()
   watch.quaternion.setFromRotationMatrix(basis.makeBasis(watchX,watchY,watchZ))
  }
  const rightReady=r.group.visible&&r.joints[4].distanceTo(r.joints[9])>.030&&r.joints[4].distanceTo(r.joints[14])>.028
  let near=false
  if(watch.visible&&rightReady){
   localTip.copy(r.joints[9]).sub(watch.position).applyQuaternion(inv.copy(watch.quaternion).invert())
   near=Math.abs(localTip.x)<.068&&Math.abs(localTip.y)<.043&&localTip.z>-.035&&localTip.z<.062
  }
  if(near){
   if(watchSince===null)watchSince=time
   if(!watchLocked&&time-watchSince>=180){watchLocked=true;menuOpen?closeMenu():openMenu(pose)}
   paintWatch(watchLocked?1:Math.min(1,(time-watchSince)/180),menuOpen)
  }else{
   watchSince=null
   // A brief tracking dropout during hand overlap must not re-arm the toggle.
   if(watchLocked&&l.group.visible&&r.group.visible&&r.joints[9].distanceTo(watch.position)>.115)watchLocked=false
   paintWatch(0,menuOpen)
  }
  if(!menuOpen)return near
  let hovered=null;marker.visible=false
  if(rightReady){
   localTip.copy(r.joints[9]).sub(menu.position).applyQuaternion(inv.copy(menu.quaternion).invert())
   let px=(localTip.x/.59+.5)*1024,py=(.5-localTip.y/.4425)*768
   if(px>=0&&px<=1024&&py>=0&&py<=768&&Math.abs(localTip.z)<.12){
    marker.visible=true;marker.position.copy(r.joints[9])
    if(localTip.z>-.035&&localTip.z<.048)hovered=buttons.find(b=>px>=b.x-6&&px<=b.x+b.w+6&&py>=b.y-6&&py<=b.y+b.h+6)||null
   }
  }
  if(!hovered){contact=null;contactLocked=false}
  else if(contact?.id!==hovered.id){contact=hovered;contactAt=time}
  else if(!contactLocked&&time-contactAt>=125){contactLocked=true;hovered.action()}
  if(menuOpen)drawMenu()
  return true
 }
 const guideCanvas=document.createElement('canvas');guideCanvas.width=1024;guideCanvas.height=400
 const g=guideCanvas.getContext('2d')
 g.fillStyle='#13251f';g.fillRect(0,0,1024,400)
 g.strokeStyle='#91cbb4';g.lineWidth=5;g.strokeRect(8,8,1008,384)
 g.font='bold 39px system-ui';g.fillStyle='#f9edcb';g.fillText('Hand tracking',42,64)
 g.font='30px system-ui';g.fillStyle='#d9f3e4'
 g.fillText('Left: pinch thumb + index, move hand to walk',42,132)
 g.fillText('Right: pinch thumb + index, slide sideways to turn',42,192)
 g.fillText('Right: pinch thumb + middle for flashlight',42,252)
 g.font='27px system-ui';g.fillStyle='#e8cf95';g.fillText('Left wrist: MENU  |  Right wrist: time dial',42,330)
 g.font='23px system-ui';g.fillText('Use opposite index finger to hover or slide.',42,370)
 const guideMap=new T.CanvasTexture(guideCanvas);guideMap.colorSpace=T.SRGBColorSpace
 const guide=new T.Mesh(new T.PlaneGeometry(.81,.316),new T.MeshBasicMaterial({map:guideMap,transparent:true,opacity:.93,depthTest:false}))
 guide.renderOrder=10;guide.visible=false;rig.add(guide)
 let firstSeen=null
 const viewerForward=new V(),orientation=new T.Quaternion(),worldHead=new V()
 const clamp=v=>Math.max(-1,Math.min(1,v))
 const dead=(v,zone,range)=>Math.abs(v)<=zone?0:clamp((Math.abs(v)-zone)/(range-zone))*Math.sign(v)
 function drop(s){s.group.visible=false;s.ring.visible=false;s.pinch=s.middle=s.armed=false}
 function clear(){Object.values(states).forEach(drop);guide.visible=watch.visible=dial.visible=false;dialSince=null;dialEngaged=false;closeMenu();watchSince=null;watchLocked=false;firstSeen=null}
 function poll(frame,ref,sources,time){
  let x=0,z=0,r=0,flashlight=false
  const viewer=frame&&ref&&frame.session?.visibilityState!=='visible-blurred'&&frame.session?.visibilityState!=='hidden'&&frame.getViewerPose(ref)
  if(!viewer||typeof frame.getJointPose!=='function'){clear();return {x,z,r,flashlight,viewer:null}}
  const pose=viewer.transform
  orientation.set(pose.orientation.x,pose.orientation.y,pose.orientation.z,pose.orientation.w)
  viewerForward.set(0,0,-1).applyQuaternion(orientation);viewerForward.y=0
  if(viewerForward.lengthSq()<.001)viewerForward.set(0,0,-1)
  viewerForward.normalize()
  let found=false
  for(const [name,s] of Object.entries(states)){
   const input=Array.from(sources).find(i=>i.handedness===name&&i.hand)
   if(!input){drop(s);continue}
   let valid=true
   for(let j=0;j<25;j++){
    const joint=input.hand.get(jointNames[j]),p=joint&&frame.getJointPose(joint,ref)
    if(!p){valid=false;break}
    const v=p.transform.position
    if(!Number.isFinite(v.x+v.y+v.z)){valid=false;break}
    s.joints[j].set(v.x,v.y,v.z)
    s.radii[j]=T.MathUtils.clamp((p.radius|| (ends.includes(j)?.009:.012))*1.12,.0075,.016)
   }
   if(!valid){drop(s);continue}
   found=true;s.group.visible=true;model(s,name)
   const thumb=s.joints[4],index=s.joints[9],middle=s.joints[14]
   const indexGap=thumb.distanceTo(index),middleGap=thumb.distanceTo(middle)
   // When the palm is facing the viewer, leave pinch gestures to Quest.
   rel.set(pose.position.x,pose.position.y,pose.position.z).sub(s.joints[0]).normalize()
   if(rel.dot(s.dorsal)<-.66){s.pinch=s.middle=s.armed=false;s.ring.visible=false;continue}
   // Require an open hand after tracking loss or controller-to-hand switching.
   if(!s.armed&&indexGap>.04&&middleGap>.04)s.armed=true
   const pinch=s.armed && indexGap<(s.pinch?.038:.024) && (s.pinch||indexGap<middleGap)
   const mid=s.armed && name==='right'&&!pinch && middleGap<(s.middle?.038:.024)&&middleGap<indexGap
   if(mid&&!s.middle)flashlight=true
   s.middle=mid
   s.center.copy(thumb).add(index).multiplyScalar(.5)
   if(pinch&&!s.pinch){
    s.anchor.copy(s.center);s.forward.copy(viewerForward);s.right.set(-viewerForward.z,0,viewerForward.x)
   }
   s.pinch=pinch
   s.ring.visible=pinch||mid
   s.ring.position.copy(mid?middle:s.center);s.ring.quaternion.copy(orientation)
   if(pinch){
    const delta=s.center.clone().sub(s.anchor)
    if(name==='left'){
     // Convert the displacement from the anchored basis to current head-relative axes.
     const dx=dead(delta.dot(s.right),.026,.14),dz=dead(delta.dot(s.forward),.026,.14)
     const vx=s.right.x*dx+s.forward.x*dz,vz=s.right.z*dx+s.forward.z*dz
     x=clamp(-viewerForward.z*vx+viewerForward.x*vz)
     z=clamp(-viewerForward.x*vx-viewerForward.z*vz)
    }else r=dead(delta.dot(s.right),.025,.105)
   }
  }
  const dialBlocked=checkDial(pose,time)
  const blocked=checkMenu(pose,time)||dialBlocked
  if(menuOpen)dial.visible=false
  if(blocked){x=z=r=0;flashlight=false;suppress()}
  if(found&&firstSeen===null)firstSeen=time
  guide.visible=found&&!menuOpen&&time-firstSeen<13500
  if(guide.visible){
   guide.position.set(0,-.23,-1.18).applyQuaternion(orientation).add(new V(pose.position.x,pose.position.y,pose.position.z))
   guide.quaternion.copy(orientation)
  }
  worldHead.set(pose.position.x,pose.position.y,pose.position.z)
  return {x,z,r,flashlight,viewer:worldHead,forward:viewerForward,menuOpen:menuOpen||blocked}
 }
 return {poll,clear}
})()

const head=new V(),after=new V()
renderer.setAnimationLoop((time,frame)=>{
 let dt=Math.min(.08,(time-last)/1000);last=time
 if(!panelUI.open){
 const sources=vr?renderer.xr.getSession().inputSources:[]
 let {x,z,r,t,A,B,vol}=inputs(navigator.getGamepads?.()||[],sources)
 const hand=vr?handControls.poll(frame,renderer.xr.getReferenceSpace(),sources,time):null
 if(hand){x+=hand.x;z+=hand.z;r+=hand.r;if(hand.flashlight)flash()}
 if(hand?.menuOpen){x=z=r=t=vol=0;A=B=false;latch=false}
 r=T.MathUtils.clamp(r,-1,1)

 adjustMusic(Math.sign(vol),time)
 if((x||z||A||B||r||t)&&song.paused&&!song.muted&&!waiting&&navigator.userActivation?.hasBeenActive)startMusic()
 if(A&&!wasA)flash()
 if(B&&!wasB){let g=U.gain.value;U.gain.value=g<1.24?1.25:g<1.5?1.55:1;$('light').value=U.gain.value}
 wasA=A;wasB=B
 x+=sx+~~keys.KeyD-~~keys.KeyA;z+=sy+~~keys.KeyS-~~keys.KeyW;r+=~~keys.ArrowRight-~~keys.ArrowLeft;t+=~~keys.ArrowDown-~~keys.ArrowUp
 if(hand?.menuOpen){x=z=r=t=0}
 if(x||z||r||t)hide()
 if(vr){
 if(hand?.viewer){rig.updateWorldMatrix(true,false);head.copy(hand.viewer).applyMatrix4(rig.matrixWorld)}else cam.getWorldPosition(head)
 if(!$('turn').selectedIndex){if(Math.abs(r)>.63&&!latch){yaw-=Math.sign(r)*pi/6;latch=true}if(Math.abs(r)<.25)latch=false}
 else yaw-=r*dt*1.48
 rig.rotation.y=yaw;if(hand?.viewer){rig.updateWorldMatrix(true,false);after.copy(hand.viewer).applyMatrix4(rig.matrixWorld)}else cam.getWorldPosition(after);rig.position.add(head.sub(after))
 }else{yaw-=r*dt*2.25;pitch=T.MathUtils.clamp(pitch-t*1.75*dt,-1.5,1.5);orient()}
 if(hand?.viewer){
  rig.updateWorldMatrix(true,false)
  head.copy(hand.viewer).applyMatrix4(rig.matrixWorld)
  // The viewer orientation comes from the current XR frame, including pitch.
  const o=frame.getViewerPose(renderer.xr.getReferenceSpace()).transform.orientation
  U.beam.value.set(0,0,-1).applyQuaternion(new T.Quaternion(o.x,o.y,o.z,o.w)).transformDirection(rig.matrixWorld)
 }else{cam.getWorldDirection(U.beam.value);cam.getWorldPosition(head)}
 let angle=Math.atan2(-U.beam.value.x,-U.beam.value.z),s=Math.sin(angle),c=Math.cos(angle),d=dt*+$('speed').value/Math.max(1,Math.hypot(x,z))
 let dx=(x*c+z*s)*d,dz=(z*c-x*s)*d
 if(free(head.x+dx,head.z)){rig.position.x+=dx;head.x+=dx}
 if(free(head.x,head.z+dz))rig.position.z+=dz
 let zone=head.z< -19?'Garden ward':head.z< -10.5?'West passage':'Sun lounge'
 if($('zone').textContent!==zone)$('zone').textContent=zone
 }
 U.clock.value=time*.001;specks.geometry.setDrawRange(0,[0,350,900,1600][U.quality.value]);specks.position.y=Math.sin(time*.00032)*.16
 if(gl&&specks.visible){
  const points=motes.attributes.position
  for(let i=0;i<specks.geometry.drawRange.count;i++){
   const a=time*.00041+i*7.31
   points.setXYZ(i,dust[i*3]+.17*Math.sin(a),dust[i*3+1]+.2*Math.sin(a*.54),dust[i*3+2]+.23*Math.cos(a*.81))
  }
  points.needsUpdate=true
 }
 budgetExterior(time)
 drawWorld()
})
