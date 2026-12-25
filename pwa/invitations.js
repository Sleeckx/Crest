// Deadlines follow the game's foreground clock. Each release has its own
// invitation, so postponing an install cannot hide an update, or vice versa.
export class Invitations {
  constructor(){
    this.homeAt=Infinity;
    this.updateAt=0;
    this.revision='';
    this.homeCount=0;
    this.updateCount=0;
  }
  greet(now,remaining=0){
    if(this.homeAt===Infinity)this.homeAt=now+Math.max(4.2,remaining);
  }
  release(revision){
    if(this.revision===revision)return;
    this.revision=revision;
    this.updateAt=0;
    this.updateCount=0;
  }
  due(now,canInstall){
    if(this.revision)return now>=this.updateAt?'update':'';
    return canInstall&&now>=this.homeAt?'install':'';
  }
  asked(kind){
    return kind==='update'?++this.updateCount:++this.homeCount;
  }
  postpone(kind,now,later=false){
    if(kind==='update')this.updateAt=now+(later?60:20);
    else this.homeAt=now+(later?90:35);
  }
}
