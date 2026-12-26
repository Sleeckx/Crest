import {faceBoxes} from './face-boxes.js';

// The only message returned to the camera is a list of anonymous boxes.
// The worker and its WebAssembly memory live only while the camera is open.
const net=WebAssembly.instantiate(Uint8Array.fromBase64(__YUNET__))
  .then(m=>m.instance.exports);
self.onmessage=async({data})=>{
  const {id,rgba,width,height,usedW,usedH}=data;
  try{
    const boxes=faceBoxes(await net,rgba,width,height,usedW,usedH);
    self.postMessage({id,boxes});
  }catch{
    self.postMessage({id,error:true});
  }
};
