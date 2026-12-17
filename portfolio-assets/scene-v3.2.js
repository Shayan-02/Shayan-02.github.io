(()=>{
'use strict';
const stage=document.querySelector('[data-stage]');
if(!stage)return;
let canvas=stage.querySelector('canvas');const poster=stage.querySelector('.scene-art'),toggle=stage.querySelector('[data-scene-toggle]'),label=stage.querySelector('[data-scene-label]'),reset=stage.querySelector('[data-scene-reset]'),hint=stage.querySelector('[data-scene-hint]');
const french=document.documentElement.lang==='fa',reduced=matchMedia('(prefers-reduced-motion: reduce)');
let gl,program,vertexBuffer,indexBuffer,indices=0,software=null,active=false,loading=false,renderer=null,drag=null,az=-Math.atan2(8,6),el=Math.atan2(5.76,10),tick=0;
const meshURL=new URL('core-mesh-v3.bin.gz',document.currentScript.src);
const vertexSource=`
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aEmit;
uniform mat4 uMatrix;
varying vec3 vNormal;
varying vec3 vColor;
varying float vEmit;
varying vec3 vPos;
void main(){
 vPos=aPos/4096.0;vNormal=aNormal;vColor=aColor;vEmit=aEmit;
 gl_Position=uMatrix*vec4(vPos,1.0);
}`;
const fragmentSource=`
precision mediump float;
varying vec3 vNormal;
varying vec3 vColor;
varying float vEmit;
varying vec3 vPos;
uniform vec3 uEye;
void main(){
 vec3 n=normalize(vNormal);vec3 view=normalize(uEye-vPos);
 vec3 key=normalize(vec3(-0.5,-0.75,1.3));
 vec3 rim=normalize(vec3(0.7,0.65,0.5));
 float diffuse=max(dot(n,key),0.0);
 float rimLight=max(dot(n,rim),0.0);
 float spec=pow(max(dot(n,normalize(key+view)),0.0),24.0);
 float sheen=pow(max(dot(n,normalize(rim+view)),0.0),13.0);
 float fresnel=pow(1.0-max(dot(n,view),0.0),3.0);
 vec3 base=vColor*(0.39+0.65*diffuse)+vColor*vec3(.17,.13,.36)*rimLight;
 vec3 color=base+vec3(.47,.59,.79)*spec+vec3(.24,.17,.72)*sheen+vec3(.18,.22,.38)*fresnel;
 color=mix(color,min(vec3(1.),vColor*1.35+vec3(.12)),vEmit);
 gl_FragColor=vec4(clamp(color,0.,1.),1.);
}`;
function normalize(a){let l=Math.hypot(...a)||1;return a.map(v=>v/l)}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function shader(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('Shader compilation failed');return sh}
function schedule(){if(active&&!tick)tick=requestAnimationFrame(()=>{tick=0;draw()})}
function draw(){
 if(!active||!renderer)return;
 const dpr=Math.min(devicePixelRatio||1,software?1:1.7),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 if(software){drawSoftware(w,h);return}
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const eyeDir=[Math.cos(el)*Math.cos(az),Math.cos(el)*Math.sin(az),Math.sin(el)];
 const right=normalize(cross([0,0,1],eyeDir)),up=normalize(cross(eyeDir,right));
 const target=[0,0,.84],size=7.25,aspect=w/h,sx=2/(size*Math.max(1,aspect)),sy=2/(size*Math.max(1,1/aspect)),sz=-.10;
 const matrix=new Float32Array([
 right[0]*sx,up[0]*sy,eyeDir[0]*sz,0,
 right[1]*sx,up[1]*sy,eyeDir[1]*sz,0,
 right[2]*sx,up[2]*sy,eyeDir[2]*sz,0,
 -dot(right,target)*sx,-dot(up,target)*sy,-dot(eyeDir,target)*sz,1
 ]);
 gl.uniformMatrix4fv(renderer.matrix,false,matrix);
 gl.uniform3fv(renderer.eye,new Float32Array(eyeDir.map((v,i)=>target[i]+v*11)));
 gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_SHORT,0);
}
function setupSoftware(buffer,verts,count){
 // Keep the same exported Blender mesh and rotate it in three dimensions.
 // A new canvas is needed when a hardware context was allocated before failure.
 if(gl){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;bindCanvas()}
 gl=null;
 const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw Error('Canvas unavailable');
 const bytes=new DataView(buffer);const points=new Float32Array(verts*3),norms=new Float32Array(verts*3),colors=new Uint8Array(verts*4);
 for(let i=0;i<verts;i++){const o=8+i*14;for(let j=0;j<3;j++){points[i*3+j]=bytes.getInt16(o+j*2,true)/4096;norms[i*3+j]=bytes.getInt8(o+6+j)/127;colors[i*4+j]=bytes.getUint8(o+9+j)}colors[i*4+3]=bytes.getUint8(o+12)}
 const ids=new Uint16Array(buffer,8+verts*14,count),faces=[];
 const key=normalize([-.5,-.75,1.3]),rim=normalize([.7,.65,.5]);
 for(let i=0;i<ids.length;i+=3){
  const a=ids[i],b=ids[i+1],c=ids[i+2],x=a*3,y=b*3,z=c*3;
  const n=normalize([norms[x]+norms[y]+norms[z],norms[x+1]+norms[y+1]+norms[z+1],norms[x+2]+norms[y+2]+norms[z+2]]);
  const diffuse=Math.max(0,dot(n,key)),rimLight=Math.max(0,dot(n,rim)),emit=colors[a*4+3]>0;
  let rgb=[0,1,2].map(j=>Math.min(255,Math.round(emit?colors[a*4+j]*1.18+18:colors[a*4+j]*(.43+.64*diffuse)+[12,14,39][j]*rimLight+12)));
  faces.push({a,b,c,n,rgb});
 }
 software={ctx,points,faces,x:new Float32Array(verts),y:new Float32Array(verts),z:new Float32Array(verts)};
 renderer={software:true};canvas.dataset.modelReady='true';canvas.dataset.renderer='canvas';
}
function drawSoftware(w,h){
 const {ctx,points,faces,x,y,z}=software;
 const eye=normalize([Math.cos(el)*Math.cos(az),Math.cos(el)*Math.sin(az),Math.sin(el)]);
 const right=normalize(cross([0,0,1],eye)),up=normalize(cross(eye,right)),scale=Math.min(w,h)/7.25;
 for(let i=0;i<x.length;i++){const n=i*3,px=points[n],py=points[n+1],pz=points[n+2]-.84;
  x[i]=w/2+(px*right[0]+py*right[1]+pz*right[2])*scale;
  y[i]=h/2-(px*up[0]+py*up[1]+pz*up[2])*scale;
  z[i]=px*eye[0]+py*eye[1]+pz*eye[2];
 }
 // Z-buffered software rasterizer (Canvas 2D) avoids painter-order artifacts
 // even on intersecting mesh surfaces and engraved text.
 if(!software.image||software.image.width!==w||software.image.height!==h){
  software.image=ctx.createImageData(w,h);software.depth=new Float32Array(w*h);
 }
 const pixels=software.image.data,depth=software.depth;
 pixels.fill(0);depth.fill(-Infinity);
 for(const face of faces){
  if(dot(face.n,eye)<-.1)continue;
  const {a,b,c,rgb}=face,ax=x[a],ay=y[a],bx=x[b],by=y[b],cx=x[c],cy=y[c];
  const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
  if(Math.abs(den)<.002)continue;
  const loX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hiX=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx)));
  const loY=Math.max(0,Math.floor(Math.min(ay,by,cy))),hiY=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
  const iDen=1/den,stepA=(by-cy)*iDen,stepB=(cy-ay)*iDen;
  for(let py=loY;py<=hiY;py++){
   const sy=py+.5-cy,sx=loX+.5-cx;let wa=((by-cy)*sx+(cx-bx)*sy)*iDen,wb=((cy-ay)*sx+(ax-cx)*sy)*iDen;
   for(let px=loX;px<=hiX;px++,wa+=stepA,wb+=stepB){
    const wc=1-wa-wb;if(wa<-.00001||wb<-.00001||wc<-.00001)continue;
    const d=wa*z[a]+wb*z[b]+wc*z[c],i=py*w+px;
    if(d<=depth[i])continue;
    depth[i]=d;const p=i*4;pixels[p]=rgb[0];pixels[p+1]=rgb[1];pixels[p+2]=rgb[2];pixels[p+3]=255;
   }
  }
 }
 ctx.putImageData(software.image,0,0);

}
async function initialize(){
 if(renderer)return;
 const res=await fetch(meshURL,{credentials:'same-origin'});if(!res.ok)throw Error('Model unavailable: '+res.status);
 let buffer=await res.arrayBuffer();const magic=new Uint8Array(buffer,0,2);
 if(magic[0]===31&&magic[1]===139){if(!window.DecompressionStream)throw Error('Model decompression unavailable');buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
 const view=new DataView(buffer);const verts=view.getUint32(0,true);indices=view.getUint32(4,true);
 if(verts>65535||indices<3||buffer.byteLength!==8+verts*14+indices*2)throw Error('Invalid mesh');
 try{
 gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false});
 if(!gl)throw Error('WebGL unavailable');
 program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentSource));gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL link failed');
 gl.useProgram(program);
 vertexBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(buffer,8,verts*14),gl.STATIC_DRAW);
 const attrib=(name,size,type,norm,offset)=>{const a=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,type,norm,14,offset)};
 attrib('aPos',3,gl.SHORT,false,0);attrib('aNormal',3,gl.BYTE,true,6);attrib('aColor',3,gl.UNSIGNED_BYTE,true,9);attrib('aEmit',1,gl.UNSIGNED_BYTE,true,12);
 indexBuffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(buffer,8+verts*14,indices*2),gl.STATIC_DRAW);
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 renderer={matrix:gl.getUniformLocation(program,'uMatrix'),eye:gl.getUniformLocation(program,'uEye')};
 canvas.dataset.modelReady='true';canvas.dataset.renderer='webgl';
 }catch(error){setupSoftware(buffer,verts,indices)}
}
function restore(){active=false;canvas.hidden=true;poster.hidden=false;reset.hidden=true;hint.hidden=true;toggle.setAttribute('aria-pressed','false');label.textContent=toggle.dataset.open}
toggle.addEventListener('click',async()=>{
 if(active){restore();return}
 if(loading)return;loading=true;toggle.disabled=true;label.textContent=french?'در حال بارگذاری…':'Loading…';
 try{
  await initialize();active=true;poster.hidden=true;canvas.hidden=false;reset.hidden=false;hint.textContent=french?'برای چرخاندن مدل بکشید یا از کلیدهای جهت‌نما استفاده کنید.':'Drag to rotate, or use arrow keys.';hint.hidden=false;toggle.setAttribute('aria-pressed','true');label.textContent=toggle.dataset.close;canvas.focus({preventScroll:true});schedule();
 }catch(e){console.warn('3D viewer:',e.message);canvas.dataset.modelError=e.message;restore();hint.textContent=french?'مدل تعاملی در این مرورگر در دسترس نیست؛ تصویر سه‌بعدی نمایش داده می‌شود.':'Interactive model unavailable in this browser; the 3D render remains visible.';hint.hidden=false;}
 finally{loading=false;toggle.disabled=false}
});
function rotate(dx,dy){az+=dx;el=Math.max(.08,Math.min(1.42,el+dy));schedule()}
function bindCanvas(){
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;rotate((e.clientX-drag.x)*.009,(drag.y-e.clientY)*.008);drag.x=e.clientX;drag.y=e.clientY});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>drag=null);
canvas.addEventListener('keydown',e=>{const delta={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];if(delta){e.preventDefault();rotate(...delta)}});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;restore();hint.textContent=french?'نمایش سه‌بعدی متوقف شد؛ تصویر ثابت در دسترس است.':'3D context lost; the render is still available.';hint.hidden=false});
}
bindCanvas();
reset.addEventListener('click',()=>{az=-Math.atan2(8,6);el=Math.atan2(5.76,10);schedule()});
if('ResizeObserver'in window)new ResizeObserver(schedule).observe(stage);else addEventListener('resize',schedule);
stage.addEventListener('pointermove',e=>{if(active||reduced.matches||e.pointerType!=='mouse')return;const r=stage.getBoundingClientRect();stage.style.setProperty('--rx',((.5-(e.clientY-r.top)/r.height)*7).toFixed(2)+'deg');stage.style.setProperty('--ry',(((e.clientX-r.left)/r.width-.5)*8).toFixed(2)+'deg')});
stage.addEventListener('pointerleave',()=>{stage.style.setProperty('--rx','0deg');stage.style.setProperty('--ry','0deg')});
})();
