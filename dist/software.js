// Low resolution rasterizer for browsers where WebGL is disabled.
import {Matrix4} from './three.module.min.js'
export function software(domElement){
 const ctx=domElement.getContext('2d',{alpha:false}),matrix=new Matrix4(),cache=new Map()
 let w,h,img,depth,ratio,last=''
 function pixels(t){
 let a=t.image;if(!a?.width||!a.height)return null
 if(!cache.has(t)){let b=document.createElement('canvas');b.width=b.height=512;let c=b.getContext('2d');c.drawImage(a,0,0,512,512);cache.set(t,c.getImageData(0,0,512,512).data)}
 return cache.get(t)
 }
 // Update only wind-affected vertices and cap idle redraws on the software path.
 let bakedPixels;
 let animated,indices,tick=-1
 let previousWind=-1
 function wind(geo,time,strength=1){
  const {position,uv,breeze}=geo.attributes
  if(!animated){
   animated=position.array.slice();indices=[]
   for(let i=0;i<geo.drawRange.count;i++)if(breeze.array[i])indices.push(i)
  }
  if(tick===time&&previousWind===strength)return animated
  previousWind=strength
  tick=time
  for(const i of indices){
   const k=3*i,x=position.array[k],y=position.array[k+1],z=position.array[k+2],b=breeze.array[i]
   const phase=time*.69-z*.59-x*.42,w=Math.sin(phase)+.29*Math.sin(phase*1.64+1.3)
   if(b>20){
    const pivot=b-40,dx=x-.65,dz=z-pivot,a=time*.77
    animated[k]=.65+Math.cos(a)*dx+Math.sin(a)*dz
    animated[k+2]=pivot-Math.sin(a)*dx+Math.cos(a)*dz
   }else if(b<0){
    const hem=-b,wave=phase-1.6*hem,west=z> -20
    const billow=hem*strength*(.083+.070*Math.sin(wave)+.018*Math.sin(wave*1.8))
    const sideways=hem*hem*strength*.034*w
    animated[k]=x+(west?billow:sideways);animated[k+2]=z+(west?sideways:billow)
    animated[k+1]=y+hem*hem*strength*.019*(1+Math.sin(wave))
   }else{
    const a=Math.sin(phase*2.05+y*2.1+x-z)
    animated[k]=x+b*(.051*w+.012*a);animated[k+1]=y+b*.008*a;animated[k+2]=z+b*(.034*w+.009*a)
   }
  }
  return animated
 }
 function render(scene,camera){
 let mesh=scene.children.find(o=>o.isMesh),u=mesh.material.uniforms,tex=[u.lime,u.oak,u.stone,null,null,u.grove,u.grove,u.grove,u.ao,u.depthMap,u.sprayMap,null,u.grove,u.propMap,u.fixtureMap].map(t=>t&&pixels(t.value))
 const atlas=u.atlas.value.image
 if(!bakedPixels&&atlas?.naturalWidth){
  const cv=document.createElement('canvas');cv.width=atlas.width;cv.height=atlas.height
  const cx=cv.getContext('2d');cx.drawImage(atlas,0,0);bakedPixels=cx.getImageData(0,0,cv.width,cv.height).data
 }
 const sky=u.skyTint.value.toArray(),solar=u.solar.value
 camera.updateWorldMatrix(true,false)
 let m=matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
 let time=Math.floor(u.clock.value*6)/6;let key=m.join()+[time,u.curtainWind.value,u.power.value,u.gain.value,...sky,cache.size].join()
 if(key==last)return;last=key
 let {position:P,normal:N,tint:C,kind:K,uv:UV}=mesh.geometry.attributes,p=wind(mesh.geometry,time,u.curtainWind.value),n=N.array,col=C.array,out=img.data
 depth.fill(0)
 const background=scene.background.getHex()
 new Uint32Array(out.buffer).fill((255<<24)|((background&255)<<16)|(background&65280)|(background>>>16))
 let verts=new Float64Array(3*5),clip=new Float64Array(4*5)
 for(let i=0;i<Math.min(p.length,mesh.geometry.drawRange.count*3);i+=9){
 let k=K.array[i/3],nx=n[i],ny=n[i+1],nz=n[i+2],count=0
 for(let j=0;j<3;j++){
 let a=i+j*3,x=p[a],y=p[a+1],z=p[a+2],v=j*5
 verts[v]=m[0]*x+m[4]*y+m[8]*z+m[12];verts[v+1]=m[1]*x+m[5]*y+m[9]*z+m[13];verts[v+2]=m[3]*x+m[7]*y+m[11]*z+m[15]
 verts[v+3]=UV.array[a/3*2];verts[v+4]=UV.array[a/3*2+1]
 }
 for(let j=0;j<15;j+=5){
 let b=(j+10)%15,A=verts[j+2],B=verts[b+2]
 if((A>.045)!=(B>.045)){let t=(.045-B)/(A-B);for(let l=0;l<5;l++)clip[count++]=verts[b+l]+t*(verts[j+l]-verts[b+l])}
 if(A>.045)for(let l=0;l<5;l++)clip[count++]=verts[j+l]
 }
 if(count<15)continue
 for(let j=0;j<count;j+=5){let d=1/clip[j+2];clip[j]=(1+clip[j]*d)*w*.5;clip[j+1]=(1-clip[j+1]*d)*h*.5;clip[j+2]=d}
 for(let b=5;b<count-5;b+=5){
 let ax=clip[0],ay=clip[1],bx=clip[b],by=clip[b+1],cx=clip[b+5],cy=clip[b+6]
 let L=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),R=Math.min(w-1,Math.max(ax,bx,cx)),T=Math.max(0,Math.ceil(Math.min(ay,by,cy))),D=Math.min(h-1,Math.max(ay,by,cy))
 if(L>R||T>D)continue
 let den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(!den)continue
 for(let Y=T;Y<=D;Y++)for(let X=L;X<=R;X++){
 let a=((by-cy)*(X-cx)+(cx-bx)*(Y-cy))/den;if(a<0)continue
 let f=((cy-ay)*(X-cx)+(ax-cx)*(Y-cy))/den,g=1-a-f;if(f<0||g<0)continue
 a*=clip[2];f*=clip[b+2];g*=clip[b+7]
 let q=a+f+g,o=X+Y*w;if(q<=depth[o])continue;let previous=depth[o];depth[o]=q
 let d=1/q,rx=(X*2/w-1)*d,ry=(1-Y*2/h)*d
 let x=(m[0]*(rx-m[12])+m[1]*(ry-m[13])/(m[5]*m[5]+m[1]*m[1]+m[9]*m[9])*(m[0]*m[0]+m[8]*m[8]))/(m[0]*m[0]+m[8]*m[8])+m[3]*(d-m[15])
 let y=m[5]*(ry-m[13])/(m[5]*m[5]+m[1]*m[1]+m[9]*m[9])+m[7]*(d-m[15])
 let z=m[8]*(rx-m[12])/(m[0]*m[0]+m[8]*m[8])+m[9]*(ry-m[13])/(m[5]*m[5]+m[1]*m[1]+m[9]*m[9])+m[11]*(d-m[15])
 let scale=k==0?.31:k==1?.65:.19,S=(Math.abs(ny)>.7?x:Math.abs(nx)>.7?z:x)*scale,V=(Math.abs(ny)>.7?z:y)*scale
 if(k>=5){S=(a*clip[3]+f*clip[b+3]+g*clip[b+8])*d;V=(a*clip[4]+f*clip[b+4]+g*clip[b+9])*d}
 if(k==7){S*=.42;V*=2}
 let idx=((Math.floor(S*512)&511)+(Math.floor(-V*512)&511)*512)*4
 if(k>=8&&k<=12){
  if(k===10&&(!tex[10]||tex[10][idx+3]<95)){depth[o]=previous;continue}
  let fog=1-Math.exp(-.048*Math.max(0,-x-5,-z-26))
  for(let j=0;j<3;j++){
   let color=col[i+j]*(k>=10&&tex[k]?tex[k][idx+j]*(k==10?1.41:1):255*(.78+.26*ny))
   out[o*4+j]=(color*(1-fog)+[225,244,194][j]*fog)*u.gain.value*sky[j]
  }
  continue
 }
 let sunZ=z+.47*(x+5),H=y+.55*(x+5),sun=H>=0&&H<4.4&&Math.abs(sunZ)<11?Math.max(0,-nx+.55*ny+.47*nz):0
 if(sun&&tex[9]){
 const bias=(x+4.84)*255/12
 const shadow=tex[9][4*(Math.floor((sunZ/22+.5)*512)+512*Math.floor((1-H/4.4)*512))]
 if(shadow<bias)sun*=.08
 }
 let light=z> -10.5?.275+.53*Math.exp(-.43*(x+5))+sun*.62:z< -19?.28+(-z-19)*.084:.25
 light+=ny*.095
 if(z< -19&&y<.1&&z< -21.6&&z> -25.1&&Math.abs((x+.38*(26+z))*2-Math.round((x+.38*(26+z))*2))>.08&&Math.abs(((26+z)*.84-.72)/.55-Math.round(((26+z)*.84-.72)/.55))>.08)light+=.29
 if(y<.15&&tex[8])light*=tex[8][4*(Math.floor((x+6)*512/12)+512*Math.floor((z+28)*512/40))]/255
 let glow=0
 if(bakedPixels){
  const ix=Math.max(0,Math.min(39,Math.floor((x+5)*4))),iy=Math.max(0,Math.min(19,Math.floor((y+.07)*4))),iz=Math.max(0,Math.min(147,Math.floor((z+26.25)*4)))
  const off=4*(ix+40*(iy%5)+200*(iz+148*Math.floor(iy/5)))
  light+=(solar.x*bakedPixels[off]+solar.z*bakedPixels[off+2])/255*.63-(1-solar.y)*sun*.62*(z> -10.5?1:0)
  glow=bakedPixels[off+200*592*4]/255*u.lamps.value
 }
 const torch=u.power.value?1.1*Math.max(0,1-13*((X/w-.5)**2+(Y/h-.5)**2))/(1+d*d*.05):0
 for(let j=0;j<3;j++){
 let value=col[i+j]*(k===7?(.85+.15*Math.cos(S/.42*18.85))*(140+100*light):tex[k]?tex[k][idx+j]*(k==6?.94:k>=5?1.27:k==0?1.6:1.95):255)
 if(k<4)value*=(light*sky[j]+torch)*(j==2?.82:j==1?1.06:.95)+glow*(j==0?1.4:j==1?.74:.25)
 if(k===4)value*=.19*sky[j]+u.lamps.value*[.92,.83,.67][j]
 if(k===14){
  const paint=tex[k]?tex[k][idx+j]:160
  const green=tex[k]?tex[k][idx+1]/255:0
  const edge=Math.min(1,Math.max(0,(green-.32)/.36))
  const lit=col[i]*edge*edge*(3-2*edge)*u.lamps.value*[.92,.75,.51][j]
  value=paint*(.10*sky[j]+light*sky[j]+torch+glow*[1.22,.77,.40][j]+lit)
 }
 if(k===13)value= (tex[k]?tex[k][idx+j]:160)*(.1*sky[j]+light*sky[j]+torch+glow*[1.22,.77,.40][j])
 if(k>4&&k<13)value*=sky[j]+.55*glow
 out[o*4+j]=(value+((j==0?76:j==1?103:92)*sky[j]-value)*Math.min(.56,d*.023))*u.gain.value
 }
 }
 }
 }
 ctx.putImageData(img,0,0)
 }
 return {domElement,xr:{setFramebufferScaleFactor(){}},setPixelRatio(r){ratio=r},setSize(W,H){let s=Math.min(1,Math.sqrt(235000*ratio/W/H));domElement.style.width=W+'px';domElement.style.height=H+'px';w=domElement.width=Math.round(W*s);h=domElement.height=Math.round(H*s);img=ctx.createImageData(w,h);depth=new Float32Array(w*h);last=''},setAnimationLoop(fn){requestAnimationFrame(function frame(t){fn(t);requestAnimationFrame(frame)})},render}
}
