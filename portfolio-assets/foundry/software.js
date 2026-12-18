/*
 * Lightweight CPU fallback for devices where WebGL is unavailable.
 * It renders the same Three.js scene graph and camera in real time, using
 * projected polygon faces, depth sorting and textured screen planes.
 * All picking and application logic is shared with the WebGL renderer.
 */
import * as T from './vendor/three.module.min.js';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const light=v(-.48,.85,.58).normalize();
const shapes=new WeakMap(),shadeCache=new Map();
function makeShape(g) {
 if(shapes.has(g))return shapes.get(g);
 g.computeBoundingBox();const {min:m,max:M}=g.boundingBox;let vs=[],fs=[],plane=false;
 if(g.type==='PlaneGeometry'){
   vs=[v(m.x,m.y,0),v(M.x,m.y,0),v(M.x,M.y,0),v(m.x,M.y,0)];fs=[[0,1,2,3]];plane=true;
 }else if(g.type==='CylinderGeometry'||g.type==='ConeGeometry'){
   const n=10,lo=g.parameters.radiusBottom??M.x,hi=g.parameters.radiusTop??M.x;
   for(let j=0;j<2;j++){const r=j?hi:lo,y=j?M.y:m.y;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;vs.push(v(Math.cos(a)*r,y,Math.sin(a)*r))}}
   for(let i=0;i<n;i++){const j=(i+1)%n;fs.push([i,i+n,j+n,j])}fs.push([...Array(n)].map((_,i)=>i),[...Array(n)].map((_,i)=>n+n-1-i));
 }else if(g.type==='SphereGeometry'){
   const nr=7,n=10,r=g.parameters.radius??M.x;
   for(let j=0;j<=nr;j++){const phi=j/nr*Math.PI;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;vs.push(v(Math.cos(a)*Math.sin(phi)*r,Math.cos(phi)*r,Math.sin(a)*Math.sin(phi)*r))}}
   for(let j=0;j<nr;j++)for(let i=0;i<n;i++){const k=(i+1)%n;fs.push([j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i])}
 }else if(g.type==='TubeGeometry'){
   const p=g.parameters,a=g.attributes.position,rs=p.radialSegments+1,seg=p.tubularSegments;
   let rings=[];for(let j=0;j<=seg;j+=Math.max(1,Math.floor(seg/14))){rings.push(j)}if(rings[rings.length-1]!==seg)rings.push(seg);
   for(const j of rings){for(let i=0;i<p.radialSegments;i++)vs.push(v().fromBufferAttribute(a,j*rs+i))}
   const n=p.radialSegments;for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++)fs.push([j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n])
 }else{
   vs=[v(m.x,m.y,m.z),v(M.x,m.y,m.z),v(M.x,M.y,m.z),v(m.x,M.y,m.z),v(m.x,m.y,M.z),v(M.x,m.y,M.z),v(M.x,M.y,M.z),v(m.x,M.y,M.z)];
   fs=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]];
 }
 const shape={vs,fs,plane};shapes.set(g,shape);return shape
}
function color(material,brightness){
 const shade=Math.round(Math.max(.36,Math.min(1.38,brightness))*13)/13,k=material.uuid+'|'+shade;
 if(!shadeCache.has(k)){const col=(material.color??new T.Color(0xffffff)).clone().multiplyScalar(shade);shadeCache.set(k,'#'+col.getHexString(T.SRGBColorSpace))}
 return shadeCache.get(k)
}
function path(ctx,points){ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);ctx.closePath()}
function triangleTexture(ctx,img,a,b,c,sa,sb,sc){
 const den=sa[0]*(sb[1]-sc[1])+sb[0]*(sc[1]-sa[1])+sc[0]*(sa[1]-sb[1]);if(Math.abs(den)<.001)return;
 const m11=(a.x*(sb[1]-sc[1])+b.x*(sc[1]-sa[1])+c.x*(sa[1]-sb[1]))/den,m12=(a.y*(sb[1]-sc[1])+b.y*(sc[1]-sa[1])+c.y*(sa[1]-sb[1]))/den;
 const m21=(a.x*(sc[0]-sb[0])+b.x*(sa[0]-sc[0])+c.x*(sb[0]-sa[0]))/den,m22=(a.y*(sc[0]-sb[0])+b.y*(sa[0]-sc[0])+c.y*(sb[0]-sa[0]))/den;
 const dx=(a.x*(sb[0]*sc[1]-sc[0]*sb[1])+b.x*(sc[0]*sa[1]-sa[0]*sc[1])+c.x*(sa[0]*sb[1]-sb[0]*sa[1]))/den,dy=(a.y*(sb[0]*sc[1]-sc[0]*sb[1])+b.y*(sc[0]*sa[1]-sa[0]*sc[1])+c.y*(sa[0]*sb[1]-sb[0]*sa[1]))/den;
 ctx.save();path(ctx,[a,b,c]);ctx.clip();ctx.setTransform(m11,m12,m21,m22,dx,dy);ctx.drawImage(img,0,0);ctx.restore()
}
export class SoftwareRenderer{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});if(!this.ctx)throw Error('Canvas 2D unavailable');this.shadowMap={};this.capabilities={getMaxAnisotropy:()=>1};this.info={render:{triangles:0,calls:0}};this.isSoftwareRenderer=true;this.pixelRatio=1;}
 setPixelRatio(){/* limit fill rate on software-only devices */}
 setSize(w,h){const s=Math.min(1,1130/w,840/h);this.canvas.width=Math.max(1,Math.round(w*s));this.canvas.height=Math.max(1,Math.round(h*s))}
 render(scene,camera){
  const {ctx,canvas}=this,W=canvas.width,H=canvas.height,faces=[];scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#'+scene.background.getHexString(T.SRGBColorSpace);ctx.fillRect(0,0,W,H);
  const wp=camera.getWorldPosition(v());
  scene.traverseVisible(o=>{if(!o.isMesh||!o.geometry||Array.isArray(o.material))return;const m=o.material,g=o.geometry;if(m.opacity===0)return;if(g.type==='PlaneGeometry'&&g.parameters.width>100)return;const shape=makeShape(g);
    const world=shape.vs.map(p=>p.clone().applyMatrix4(o.matrixWorld));
    const maxY=Math.max(...world.map(p=>p.y)),minY=Math.min(...world.map(p=>p.y)),maxZ=Math.max(...world.map(p=>p.z)),minZ=Math.min(...world.map(p=>p.z)),xspan=Math.max(...world.map(p=>p.x))-Math.min(...world.map(p=>p.x)),zspan=maxZ-minZ;
    // Architectural depth layers keep the continuous floor and back wall behind the small workstations.
    let layer=5;if(maxY<.056)layer=0;else if(maxY<.113)layer=1;else if(maxY<.235)layer=2;else if(maxZ<-7.05&&minZ<-7.1)layer=3;
    const cameraPos=world.map(p=>p.clone().applyMatrix4(camera.matrixWorldInverse));
    const scr=cameraPos.map(p=>{const d=-p.z,c=p.clone().applyMatrix4(camera.projectionMatrix);return {x:(c.x*.5+.5)*W,y:(.5-c.y*.5)*H,d}});
    if(scr.every(p=>p.d<.08)||scr.every(p=>p.x<0)||scr.every(p=>p.x>W)||scr.every(p=>p.y<0)||scr.every(p=>p.y>H))return;
    for(const f of shape.fs){const points=f.map(i=>scr[i]);if(points.some(p=>p.d<=.08))continue;
      let a=world[f[0]],b=world[f[1]],c=world[f[2]],normal=b.clone().sub(a).cross(c.clone().sub(a));const len=normal.length();if(len<1e-8)continue;normal.divideScalar(len);
      // Sphere and tube winding may vary, so use visible screen winding for non-planar primitives.
      const area=(points[1].x-points[0].x)*(points[2].y-points[0].y)-(points[1].y-points[0].y)*(points[2].x-points[0].x);
      const double=m.side===T.DoubleSide||shape.plane;
      if(!double&&area>0)continue;
      const br=m.isMeshBasicMaterial?1:.64+.61*Math.max(0,normal.dot(light))+.11*Math.max(0,normal.y);
      const depth=points.reduce((s,p)=>s+p.d,0)/points.length;
      const faceLayer=layer===5&&normal.y>.65&&maxY-minY<.45&&(xspan>2.0||zspan>2.0)?4:layer;
      const image=shape.plane&&m.map?.image&&points.length===4?m.map.image:null;
      faces.push({points,depth,layer:faceLayer,fill:color(m,br),image,opacity:m.opacity??1,plane:shape.plane})
    }
  });
  faces.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
  let count=0;for(const f of faces){if(f.image){const [a,b,c,d]=f.points,img=f.image,iw=img.width,ih=img.height;if(iw&&ih){triangleTexture(ctx,img,a,b,c,[0,ih],[iw,ih],[iw,0]);triangleTexture(ctx,img,a,c,d,[0,ih],[iw,0],[0,0]);count+=2}}else{ctx.globalAlpha=f.opacity;path(ctx,f.points);ctx.fillStyle=f.fill;ctx.fill();ctx.strokeStyle=f.fill;ctx.lineWidth=.55;ctx.stroke();ctx.globalAlpha=1;count+=1}}
  this.info.render.calls=count;this.info.render.triangles=faces.reduce((s,f)=>s+f.points.length-2,0);
 }
}
