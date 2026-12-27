// One triangle budget across the whole coat. At the lowest detail only
// the surface nap remains, so all five extra meshes stay out of the draw.
export const maximumFibres=30500;
export function coatBudget(style,count=maximumFibres){
  const short=style==='short',fluffy=style==='fluffy';
  const total=Math.floor(Math.min(maximumFibres,count)*(short?.44:fluffy?1:.85));
  const limb=Math.floor(total*.08);
  return {pile:short?.39:fluffy?2.36:1.04,body:Math.floor(total*.68),limb};
}
