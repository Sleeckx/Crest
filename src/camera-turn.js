// The camera pixels, detection sample and shutter use exactly the same
// transform. Chrome normally turns its video for us. A tall source on a
// sideways phone still needs a quarter turn after the front-camera mirror.
export function cameraFrame(width,height,mirror,turn){
  const quarter=width<height?turn:0;
  return {width:quarter?height:width,height:quarter?width:height,mirror,quarter};
}

// Draw in the top left of a possibly padded detector input.
export function paintFrame(ctx,source,width,height,{mirror,quarter}){
  ctx.save();
  ctx.translate(width/2,height/2);
  if(quarter)ctx.rotate(-quarter*Math.PI/2);
  if(mirror)ctx.scale(-1,1);
  const w=quarter?height:width,h=quarter?width:height;
  ctx.drawImage(source,-w/2,-h/2,w,h);
  ctx.restore();
}

// Only applied inside the camera while Android keeps the screen upright.
// The opt-in camera orientation reading is already in screen coordinates. Wait
// for a clear sideways hold, ignoring brief tips and flat surfaces.
export class CameraTurn{
  constructor(){this.turn=this.next=0;this.since=0}
  read(now,wide,motion){
    if(wide||!motion){
      this.turn=this.next=0;
      return 0;
    }
    const [x,y]=motion.last||[0,0];
    const ax=Math.abs(x),ay=Math.abs(y);
    let intent=this.turn;
    if(now-motion.lastSample<1100){
      if(ax>.59&&ax>ay*1.35)intent=Math.sign(x);
      else if(ay>.55&&ay>ax*1.1)intent=0;
    }
    if(this.next!==intent){this.next=intent;this.since=now}
    if(now-this.since>=240)this.turn=intent;
    return this.turn;
  }
}

// A rotation around any origin has the same effect on pointer deltas.
export function cameraPointer(event,turn){
  const {clientX:x,clientY:y}=event;
  return turn?{x:turn*y,y:-turn*x}:{x,y};
}
