// Colour stops run from contact shadow to rim light. Clothing and the
// instruments keep their own materials when the pet changes colour.
export const palette={
  lagoon:  ['#054958','#108992','#32bab6','#82efd7'],
  ocean:   ['#263e87','#357cc5','#66bafb','#b8f5ff'],
  wisteria:['#543b89','#9165cc','#bf97fa','#f3d9ff'],
  berry:   ['#93244f','#d65686','#fa95b9','#ffe0df'],
  apricot: ['#9d4342','#ed7957','#ffa778','#ffe0aa'],
  honey:   ['#905326','#e99c28','#ffd563','#fff3b2'],
  sprout:  ['#22684b','#56a963','#96d879','#deffa7'],
  cloud:   ['#817098','#d0bcca','#fff0e6','#fffffe'],
  mocha:   ['#562d43','#946051','#d89b74','#ffdead'],
  twilight:['#192244','#354578','#6265aa','#afa7ee'],
  mint:    ['#13897f','#4fc9ac','#86efcc','#e2ffff'],
  vanilla: ['#de8969','#ffcca0','#fff0b9','#fffde0'],
  rose:    ['#c44166','#fa7594','#ff9fb2','#ffdfd3'],
  coral:   ['#851933','#d22153','#f63c61','#ffad9a']
};
export const labels={
  short:'Short',soft:'Soft',fluffy:'Fluffy',
  lagoon:'Lagoon',ocean:'Ocean',wisteria:'Lilac',berry:'Blossom',apricot:'Apricot',
  honey:'Honey',sprout:'Pistachio',cloud:'Marshmallow',mocha:'Cocoa',twilight:'Twilight',
  mint:'Mint',vanilla:'Vanilla',rose:'Rose',coral:'Cherry',
  classic:'Classic',smooth:'No horns',twin:'Twin horns',spiral:'Unicorn',buds:'Antennae',bunny:'Bunny',
  everyday:'Everyday',santa:'Santa hat',reindeer:'Reindeer',elf:'Elf hat',holly:'Holly',frost:'Snowflakes',
  beans:'Beans',heart:'Heart',star:'Star',daisy:'Flower',moon:'Moon',spark:'Spark'
};
export const bodies=['lagoon','ocean','wisteria','berry','apricot','honey','sprout','cloud','mocha','twilight'];
export const accents=['rose','coral','honey','vanilla','mint','ocean','wisteria','cloud'];
export const horns=['classic','smooth','twin','spiral','buds','bunny'];
export const prints=['beans','heart','star','daisy','moon','spark'];
export const styles={
  coat:bodies,horns,hornColor:accents,print:prints,padColor:accents,fur:['short','soft','fluffy']
};
export const original={coat:'lagoon',horns:'classic',hornColor:'vanilla',print:'beans',padColor:'rose',fur:'soft'};
export const styleKeys=Object.keys(styles);
export const appearance=m=>Object.fromEntries(styleKeys.map(k=>[k,styles[k].includes(m[k])?m[k]:original[k]]));
export const portraitKey=m=>[...styleKeys,'hat'].map(k=>m[k]).join('-')+
  (m.season?'-'+m.festive+'-'+m.season:'');

// Attachment points and touch tests use the same local centres and angles.
// Move the whole pair from the roots, so the tips carry the spring motion.
const roots={
  classic:[[.358,.638,.718,.97,.498],[0,.756,.741,1.04,0]],
  twin:[[.416,.682,.666,1.064,.396]],
  spiral:[null,[0,.791,.756,1.12,0]],
  buds:[[.354,.756,.717,1,.337]],
  bunny:[[.309,.714,.812,1.13,.263]],
  smooth:[]
};
export function hornRoot(style,i){
  return roots[style||'classic'][i===1?1:0];
}
export function hornAngle(style,p,i){
  const root=hornRoot(style,i);
  return root?-(i-1)*root[4]+p.plumes[i]*(style==='buds'?.88:style==='classic'?1:.541):0;
}

// One outline drives the sculpted foot pads and the small menu artwork.
export function emblem(shape){
  const pts=[];
  if(shape==='moon'){
    for(let i=0;i<=24;i++){
      const a=1.34+4.57*i/24;
      pts.push([Math.cos(a),Math.sin(a)]);
    }
    const [x0,y0]=pts.at(-1),[x1,y1]=pts[0];
    for(let i=1;i<17;i++){
      const t=i/17,r=1-t;
      pts.push([r*r*r*x0-1.52*r*r*t-1.72*r*t*t+t*t*t*x1,r*r*r*y0-1.12*r*r*t+2.42*r*t*t+t*t*t*y1]);
    }
    return pts;
  }
  for(let i=0;i<48;i++){
    const a=2*Math.PI*i/48,cos=Math.cos,sin=Math.sin;
    if(shape==='heart'){
      pts.push([sin(a)**3,(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)+2.35)/15.4]);
    }else{
      const k=shape==='star'?5:shape==='daisy'?6:4;
      const r=shape==='star'?.826+.174*cos(a*k):shape==='daisy'?.861-.139*cos(a*k):.722+.278*cos(a*k);
      pts.push([sin(a)*r,cos(a)*r]);
    }
  }
  return pts;
}

// Keep the regular hat & horn choices underneath a temporary Christmas look.
// The year denotes the December in which this window began, in local time.
export const festive=['everyday','santa','reindeer','elf','holly','frost'];
export function christmasYear(today=new Date()){
  const m=today.getMonth(),d=today.getDate();
  if(m===11&&d>=6)return today.getFullYear();
  if(m===0&&d<=6)return today.getFullYear()-1;
  return 0;
}
export function holiday(m,year=christmasYear()){
  return year&&m.season===year&&festive.includes(m.festive)&&m.festive!=='everyday'
    ?{festive:m.festive,season:year}:{festive:'everyday',season:0};
}
export const hatOf=m=>m.festive&&m.festive!=='everyday'?m.festive:m.hat;
export const coversHorns=hat=>hat==='santa'||hat==='reindeer'||hat==='elf';
export const hornsOf=m=>coversHorns(m.festive)?'smooth':m.horns;
