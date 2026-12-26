// The same visitor stays on the line for the call, including the goodbye.
// Voices share Crest's syllables, each with a different register and cadence.
export const friends=[
  {name:'Pip',style:'sprout',pitch:1.245,pause:.033,pace:1,hello:['mi bi','pi ma bi'],
    coat:['#f9dcff','#c494fc','#814fc3'],sky:['#e2feff','#99e4f6','#8c97e9']},
  {name:'Mimi',style:'bunny',pitch:1.34,pause:.017,pace:1.19,hello:['mi mi','mi mi lu'],
    coat:['#d4fff2','#67dfc4','#189c9e'],sky:['#fff6ed','#ffcecf','#de83b0']},
  {name:'Bibi',style:'bee',pitch:1.116,pause:.053,pace:1.12,hello:['bi bi ma','rri bi'],
    coat:['#fff6bb','#ffc655','#ec8735'],sky:['#f2ebff','#cfc0ff','#9681db']},
  {name:'Luma',style:'fin',pitch:1.017,pause:.069,pace:.81,hello:['lu ma','lu lu ma'],
    coat:['#dfffff','#74c9ff','#526bd1'],sky:['#fffae5','#ffd7a6','#ec94a5']},
  {name:'Poppy',style:'flower',pitch:1.195,pause:.012,pace:1.05,hello:['pi pu','ma pi bi'],
    coat:['#ffe6e1','#ff99b9','#d24c81'],sky:['#f4fff5','#93ebd4','#54b1be']},
  {name:'Nox',style:'moon',pitch:.874,pause:.091,pace:.74,hello:['mru lu','ma lu mru'],
    coat:['#a6abff','#7167cb','#433579'],sky:['#fffbdd','#ffce9b','#f695b1']}
];

// A shuffled round lets even the shyest friend get a turn. Save just the
// names already picked, so a reload doesn't force the cycle back to zero.
export function callHistory(value){
  if(typeof value!=='string')return '';
  const known=value.split(' ',friends.length).filter(name=>friends.some(f=>f.name===name));
  return [...new Set(known)].join(' ');
}
export function chooseFriend(memory,random=Math.random){
  const round=memory.called?memory.called.split(' '):[];
  let available=friends.filter(f=>!round.includes(f.name));
  if(!available.length){
    const previous=round.at(-1);
    round.length=0;
    available=friends.filter(f=>f.name!==previous);
  }
  const guest=available[Math.floor(random()*available.length)];
  round.push(guest.name);
  memory.called=round.join(' ');
  return guest;
}
