// Only explicit invitations use the rendezvous service. No IDs are persisted.
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const joinBase='https://sleeckx.github.io/Crest/#together=';
export function makeCode(length=8){
  return Array.from(crypto.getRandomValues(new Uint8Array(length)),n=>alphabet[n&31]).join('');
}
export function readCode(value){
  if(typeof value!=='string')return '';
  const text=value.trim();
  const code=(text.startsWith(joinBase)?text.slice(joinBase.length):text).toUpperCase().replace(/[\s-]/g,'');
  return code.length===8&&[...code].every(c=>alphabet.includes(c))?code:'';
}
