// Installation invitations use the foreground clock.
export class Invitations {
  homeAt=Infinity;
  homeCount=0;
  greet(now,remaining=0){
    if(this.homeAt===Infinity)this.homeAt=now+Math.max(4.2,remaining);
  }
  due(now,canInstall){
    return canInstall&&now>=this.homeAt?'install':'';
  }
  asked(){return ++this.homeCount}
  postpone(now,later=false){
    this.homeAt=now+(later?90:35);
  }
}
