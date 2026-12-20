'use strict';
// Small CPU triangle renderer. Coordinates are y-up, with +z toward the viewer.
// The fight plane is 2D. Joints, weapon paths and visible surfaces are 3D.
const Mesh = (() => {
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const cross=(a,b)=>[a[1]*b[2]-b[1]*a[2],a[2]*b[0]-b[2]*a[0],a[0]*b[1]-b[0]*a[1]];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1));
  const sin=Math.sin,cos=Math.cos;
  function joint(a,b,bend,length){
    const axis=sub(b,a),side=unit(cross(cross(axis,bend),axis));
    const h=Math.sqrt(Math.max(0,length*length-axis.reduce((v,x)=>v+x*x,0)*.25));
    return add(mix(a,b,.5),mul(side,h));
  }
  function rotate([x,y,z],angle){
    return [x*cos(angle)-z*sin(angle),y,x*sin(angle)+z*cos(angle)];
  }
  const palettes=new Map();
  function palette(hex){
    if(palettes.has(hex))return palettes.get(hex);
    const n=parseInt(hex.slice(1),16);
    const levels=[.52,.71,.92,1.06,1.23].map((k,i)=>{
      const channel=(shift,light)=>Math.min(255,Math.floor(((n>>shift)&255)*k+light));
      return (255<<24)|(channel(0,i<2?15:3)<<16)|(channel(8,i===4?16:1)<<8)|channel(16,i===4?32:1);
    });
    palettes.set(hex,levels);
    return levels;
  }
  function renderer(canvas){
    const ctx=canvas.getContext('2d');
    const W=canvas.width,H=canvas.height;
    const img=ctx.createImageData(W,H), pix=new Uint32Array(img.data.buffer),depth=new Float32Array(W*H);
    let x0,y0,scale,dir,turn,flash,area;
    function clear(){
      pix.fill(0);depth.fill(-1e6);area=[];
    }
    function view(x,y,size,facing,angle,hit){
      x0=x;y0=y;scale=size;dir=facing;turn=angle;flash=hit;
      area.push([W,0,H,0]);
    }
    function project(p){
      const [x,y,z]=rotate(p,turn), k=scale*1600/(1600-z);
      return [x0+dir*x*k,y0-y*k+z*.13*k,z];
    }
    function tri(a,b,c,color){
      const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1];
      const det=dx*ey-ex*dy;
      if(Math.abs(det)<.05)return;
      const l=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),
        r=Math.min(W-1,Math.floor(Math.max(a[0],b[0],c[0]))),
        top=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),
        bottom=Math.min(H-1,Math.floor(Math.max(a[1],b[1],c[1])));
      if(l>r||top>bottom)return;
      const rect=area[area.length-1];
      rect[0]=Math.min(rect[0],l);rect[1]=Math.max(rect[1],r);
      rect[2]=Math.min(rect[2],top);rect[3]=Math.max(rect[3],bottom);
      const dz=b[2]-a[2],fz=c[2]-a[2];
      const ux=ey/det,vx=-dy/det;
      for(let y=top;y<=bottom;y++){
        let u=(l-a[0])*ux-(y-a[1])*ex/det, v=(l-a[0])*vx+(y-a[1])*dx/det;
        for(let i=y*W+l,end=y*W+r;i<=end;i++,u+=ux,v+=vx){
          if(u<-.00001||v<-.00001||u+v>1.00001)continue;
          const z=a[2]+u*dz+v*fz;
          if(z>depth[i]){depth[i]=z;pix[i]=color;}
        }
      }
    }
    function face(a,b,c,d,hex){
      let n=unit(cross(sub(b,a),sub(c,a)));
      if(n[2]<0)n=mul(n,-1);
      const light=.46*n[0]+.77*n[1]+.29*n[2];
      const k=light<-.23?0:light<.15?1:light<.57?2:light<.88?3:4;
      const color=flash?0xffeaf9ff:palette(hex)[k];
      const p=project(a),q=project(b),r=project(c);
      tri(p,q,r,color);
      if(d)tri(p,r,project(d),color);
    }
    // Join cross sections to form a faceted surface. A radius can be elliptical.
    function loft(rings,color,sides=9,axis=[0,1,0],offset=0){
      const normal=unit(axis);
      const u=unit(cross(normal,Math.abs(normal[2])>.95?[1,0,0]:[0,0,1]));
      const v=cross(u,normal);
      let prev;
      for(const [pos,w,h=w,paint=color] of rings){
        const pts=[];
        for(let i=0;i<sides;i++){
          const a=i*2*Math.PI/sides+offset;
          pts.push(add(add(pos,mul(u,cos(a)*w)),mul(v,sin(a)*h)));
        }
        if(prev)for(let i=0;i<sides;i++){
          const j=(i+1)%sides;
          face(prev[i],prev[j],pts[j],pts[i],paint);
        }
        if(!prev||pos===rings.at(-1)[0]){
          for(let i=1;i<sides-1;i++)face(pts[0],pts[i],pts[i+1],null,paint);
        }
        prev=pts;
      }
    }
    function rod(a,b,r,s,hex,n=7){
      loft([[a,r],[b,s]],hex,n,sub(b,a));
    }
    function orb(p,w,h,d,hex,n=9){
      loft([[-1,.16],[-.62,.79],[0,1],[.66,.78],[1,.14]].map(([t,k])=>
        [add(p,[0,h*t,0]),k*w,k*d]),hex,n);
    }
    function finish(){
      const ink=0xff20121a;
      for(const [l,r,t,b] of area){
        for(let y=Math.max(1,t-1);y<=Math.min(H-2,b+1);y++){
          for(let i=y*W+Math.max(l-1,1),end=y*W+Math.min(W-2,r+1);i<=end;i++){
            const z=depth[i];
            if(depth[i+1]-z>18||depth[i-1]-z>18||depth[i+W]-z>18||depth[i-W]-z>18)pix[i]=ink;
          }
        }
      }
      ctx.putImageData(img,0,0);
    }
    return {clear,view,project,face,loft,rod,orb,finish};
  }
  return {renderer,joint,rotate,add,mul,sub,mix,unit};
})();
if(typeof module!=='undefined')module.exports=Mesh;
