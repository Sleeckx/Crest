export function guitarTag(chart){
  const payload=Buffer.from('crest.guitar\0'+JSON.stringify(chart));
  const header=Buffer.alloc(20);
  header.write('ID3\x03');header.write('PRIV',10);
  header.writeUInt32BE(payload.length,14);
  const size=payload.length+10;
  header[8]=size>>7;header[9]=size&127;
  return Buffer.concat([header,payload]);
}

export function taggedGuitar(mp3){
  // Use the built-in loop with a synthetic picking exercise. Replace its
  // ID3 tag without re-encoding audio or committing a second copy.
  let size=0;
  if(mp3.toString('ascii',0,3)==='ID3'){
    for(const n of mp3.subarray(6,10))size=size*128+n;
    size+=10;
  }
  const tag=guitarTag({v:1,title:'Studio',bpm:144,beats:96,lead:64,
    hits:Array.from({length:192},(_,i)=>[i*2,4+i%5])});
  return Buffer.concat([tag,mp3.subarray(size)]);
}
