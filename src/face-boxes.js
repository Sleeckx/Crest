// YuNet emits a box at each point of three grids. Keep only the best
// overlapping proposal for each face. Coordinates refer to the unpadded
// preview in units of its shorter side, just like the pet compositor.
export function faceBoxes(net,rgba,width,height,usedW,usedH){
  const ptr=net.input(),memory=net.memory.buffer;
  const pixels=new Uint8Array(memory,ptr,width*height*4);
  pixels.set(rgba);
  const start=net.run(width,height);
  if(!start)throw new Error('Invalid detector size');
  const data=new Float32Array(memory,start,8*(width*height/64)*21/16);
  const candidates=[],inv=1/Math.min(usedW,usedH);
  let k=0;
  for(const stride of [8,16,32]){
    for(let y=0;y<height;y+=stride)for(let x=0;x<width;x+=stride,k+=8){
      if(data[k+1]<-1)continue;
      const score=1/Math.sqrt((1+Math.exp(-data[k]))*(1+Math.exp(-data[k+1])));
      if(score<.69)continue;
      const cx=x+data[k+2]*stride,cy=y+data[k+3]*stride;
      if(cx<0||cy<0||cx>=usedW||cy>=usedH)continue;
      const w=stride*Math.exp(data[k+4])*inv,h=stride*Math.exp(data[k+5])*inv;
      if(w<.057||h<.069||w>1.3||h>1.45)continue;
      candidates.push({x:cx*inv,y:cy*inv,w,h,score});
    }
  }
  pixels.fill(0);
  candidates.sort((a,b)=>b.score-a.score);
  const faces=[];
  for(const box of candidates){
    if(faces.some(other=>{
      const w=Math.min(box.w,other.w,(box.w+other.w)/2-Math.abs(box.x-other.x));
      const h=Math.min(box.h,other.h,(box.h+other.h)/2-Math.abs(box.y-other.y));
      return w>0&&h>0&&w*h>.235*(box.w*box.h+other.w*other.h);
    }))continue;
    faces.push(box);
    if(faces.length===6)break;
  }
  return faces;
}
