// The menu and the moving tools use the same illustrations. Everything
// decodes locally, including in an installed, offline game.
const paint=(id,colors,radial=false)=>{
  const tag=radial?'radialGradient':'linearGradient';
  const attr=radial?'cx=".34" cy=".2" r=".89"':'x2="0" y2="1"';
  return '<'+tag+' id="'+id+'" '+attr+'>'+colors.split(' ').map((color,i,all)=>
    '<stop offset="'+i/(all.length-1)+'" stop-color="#'+color+'"/>').join('')+'</'+tag+'>';
};
const svg=(body,defs='',width=120,height=120)=>`<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="${width*3}" height="${height*3}" viewBox="0 0 ${width} ${height}"><defs>${defs}</defs>${body}</svg>`;
const dot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const pearl=(x,y,r)=>dot(x,y,r,'url(#bFoam)')+dot(x-.33*r,y-.32*r,r*.192,'#ffffff');
const foam=paint('bFoam','ffffff f7ffff d4f6ff a8c0f6',true);
const face=(x,y)=>`<g transform="translate(${x} ${y})">
  ${[-1,1].map(s=>`<ellipse cx="${s*14}" cy="0" rx="3.2" ry="3.8" fill="#343052"/>`+
    dot(s*14-1.1,-1.7,1.15,'#fff')+`<ellipse cx="${s*20}" cy="6" rx="5.6" ry="3.1" fill="#ff739a"/>`).join('')}
  <path d="M-5 3Q0 10 5 3" fill="none" stroke="#573350" stroke-width="2.7" stroke-linecap="round"/>
</g>`;
const sponge=svg(`<g transform="rotate(-22 60 60)">
  <rect x="11" y="34" width="95" height="66" rx="23" fill="url(#spongeBase)"/>
  <rect x="11" y="29" width="95" height="58" rx="21" fill="url(#spongeTop)"/>
  <path d="M18 45Q22 34 36 34H65" stroke="#fffaac" stroke-width="4" fill="none" stroke-linecap="round"/>
  ${[[28,47,5],[42,40,2.7],[29,71,3.8],[84,41,4],[91,66,2.8],[64,72,3.3],[76,78,2.7]].map(([x,y,r])=>
    dot(x,y+1.6,r,'#fff392')+dot(x,y,r,'#f9b051')).join('')}
  ${face(59,55)}${pearl(94,41,12)}${pearl(78,32,14)}${pearl(62,34,8)}${pearl(100,24,7)}
</g>`,paint('spongeBase','ffbf47 ff8e40 f47965')+paint('spongeTop','fff698 ffde57 ffb12e',true)+foam);
const comb=svg(`<g transform="rotate(32 60 60)">
  <rect x="14" y="24" width="94" height="25" rx="12" fill="url(#combBack)"/>
  ${Array.from({length:8},(_,i)=>`<rect x="${14+12*i}" y="41" width="10" height="${i===0||i===7?48:42}" rx="5" fill="url(#combTooth)"/>`).join('')}
  <rect x="18" y="28" width="64" height="4" rx="2" fill="#ffe4fb"/>
  <g transform="rotate(-32 64 34)"><path d="M63 53C50 46 37 34 44 24Q52 14 63 25Q73 14 82 24C89 34 76 46 63 53" fill="url(#combGem)"/>
  <path d="M49 29Q49 24 55 25" stroke="#fff1d2" stroke-width="4" stroke-linecap="round" fill="none"/></g>
</g><path d="M31 70Q32 86 46 86Q32 88 31 102Q29 88 16 86Q29 85 31 70" fill="#ffb534"/>`,
  paint('combBack','ffb4db fd75a4 d53a86')+paint('combTooth','f44c90 ff89b2 f95297')+paint('combGem','fff895 ffd750 ff932f',true));
const shower=svg(`<g transform="rotate(31 56 48)">
  <rect x="50" y="19" width="25" height="22" rx="12" fill="#7355be"/>
  <rect x="63" y="22" width="50" height="17" rx="8" fill="url(#handle)"/>
  <rect x="99" y="22" width="6" height="17" rx="2" fill="#ffce55"/>
  <path d="M17 53C16 9 76 5 78 53Z" fill="url(#head)"/>
  <path d="M28 37Q30 30 39 28" stroke="white" opacity=".8" stroke-linecap="round" stroke-width="5" fill="none"/>
  <rect x="10" y="45" width="74" height="16" rx="8" fill="url(#handle)"/>
  <ellipse cx="47" cy="58" rx="32" ry="6" fill="#575da4"/>
  ${[20,34,48,62,76].map((x,i)=>`<path d="M${x} 65l${(i-2)*3} ${[24,33,26,34,22][i]}" stroke="#55cdee" stroke-width="6" stroke-dasharray="10 10" stroke-linecap="round"/>`).join('')}
</g>`,paint('head','b4fcff 54dcf0 4582de',true)+paint('handle','e7cbff b491f5 7951c0'));
export const bathTools={wash:{name:'Wash',svg:sponge},style:{name:'Style',svg:comb},rinse:{name:'Rinse',svg:shower}};
const duck=svg(`<path d="M37 67Q74 74 87 59Q101 44 107 52C123 88 90 107 58 105Q14 103 16 78Q17 62 37 67Z" fill="url(#duck)"/>
  <circle cx="45" cy="48" r="32" fill="url(#duck)"/>
  <path d="M36 21Q26 6 36 9L46 16Q48 6 57 9L54 21" fill="#ffdb4f"/>
  <path d="M16 48Q24 46 29 55Q17 70 4 57Q-1 48 16 48" fill="url(#beak)"/>
  <ellipse cx="34" cy="43" rx="5.2" ry="6.3" fill="#222142"/>${dot(32,40,2.1,'#fff')}
  <ellipse cx="47" cy="56" rx="8" ry="4.3" fill="#ff926b"/>
  <path d="M55 75Q67 65 82 70Q99 65 93 75Q91 86 76 91Q52 95 55 75" fill="url(#wing)"/>
  <path d="M25 35Q29 26 38 25" stroke="#fff9cd" fill="none" stroke-width="4.5" stroke-linecap="round"/>`,
  paint('duck','fff492 ffdf50 ffb22a f17b2f',true)+paint('beak','ffb85b ff8423 f65c36')+paint('wing','fff487 ffd340 f5a533'));
const bath=svg(`<g transform="rotate(-7 60 60)">
  ${dot(31,99,9,'#f3a342')}${dot(88,99,9,'#f3a342')}
  <path d="M11 56H110Q110 103 63 102Q13 102 11 56" fill="url(#bathBase)"/>
  ${pearl(33,50,21)}${pearl(80,48,27)}${pearl(95,49,12)}
  ${pearl(16,26,9)}${pearl(89,12,6)}
  <g transform="translate(22 3) scale(.57)">${duck.slice(duck.indexOf('>')+1,-6)}</g>
  <rect x="5" y="53" width="110" height="16" rx="8" fill="url(#bathRim)"/>
  ${pearl(27,56,11)}${pearl(41,57,9)}${pearl(32,67,6)}${face(62,80)}
</g>`,paint('bathBase','77ddf3 51cddf 5785d3')+paint('bathRim','ffffff d3faff aac8fc')+foam);
export const bathArt=Object.fromEntries(Object.entries({bath,duck,sponge,comb,shower}).map(([k,value])=>
  [k,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(value)]));
