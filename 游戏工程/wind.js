const cycle=42
const dropTime=.29
export const impactRadius=4.8

// Each migration opens one launch opportunity. A second press commits to a
// ground target, so a normal jump never fires a dive on the same simulation step.
export class Slipstream {
  constructor(){
    this.x=5.5
    this.z=0
    this.radius=3.3
    this.age=0
    this.active=false
    this.used=false
    this.near=false
    this.flying=false
    this.drop=null
    this.target=null
    this.ascents=0
    this.hits=0
    this.jumpHeld=false
  }
  update(game,dt,input){
    const player=game.player
    const lap=Math.floor(game.time/cycle)
    const age=game.time%cycle
    if(age<this.age)this.used=false
    this.age=age
    this.x=lap%2===0?5.5:-5.5
    this.active=age>=6&&age<16
    this.near=Math.hypot(player.x-this.x,player.z-this.z)<=this.radius
    if(age>=3&&age-dt<3)game.emit('wind',player,player,'call',0,this.x,2,this.z)
    this.pressed=!!input.jump&&!this.jumpHeld
    this.jumpHeld=!!input.jump
    if(player.dead)this.stop()
  }
  stop(){
    this.flying=false
    this.drop=null
    this.target=null
  }
  control(game,dt,pitch,canAct){
    const p=game.player
    if(canAct&&!this.flying&&this.pressed&&this.near&&this.active&&!this.used&&p.y<1.8){
      this.used=this.flying=true
      this.ascents++
      p.vy=18.8
      p.slow=0
      this.pressed=false
      game.emit('wind',p,p,'lift')
    }
    if(!this.flying)return false
    if(!this.drop){
      p.vx*=1.28
      p.vz*=1.28
      p.vy-=(p.vy>0?20:9.8)*dt
      p.y=Math.max(0,p.y+p.vy*dt)
      this.target=game.aimGround(p.yaw,pitch,14)
      if(p.y<=0)this.stop()
      else if(canAct&&this.pressed&&p.y>1.5){
        this.drop={x:p.x,y:p.y,z:p.z,age:0}
        game.emit('wind',p,p,'dive')
      }
    }
    if(!this.drop)return false
    const a=this.drop
    a.age+=dt
    const f=Math.min(1,a.age/dropTime)
    const progress=f*f*(2-f)
    p.vx=p.vy=p.vz=0
    p.x=a.x+(this.target.x-a.x)*progress
    p.z=a.z+(this.target.z-a.z)*progress
    p.y=a.y*(1-f*f)
    if(f===1){
      game.bounds(p)
      this.slam(game)
      this.stop()
    }
    return true
  }
  slam(game){
    const p=game.player
    let hits=0
    for(const unit of game.units){
      if(unit.dead||unit.team===p.team||unit.structure||unit.y>2.8)continue
      if(Math.hypot(unit.x-p.x,unit.z-p.z)>impactRadius+unit.radius)continue
      unit.vy=6
      unit.stun=Math.max(unit.stun,.64)
      game.playerHit(unit,'slam',175*p.power)
      if(unit.hero)hits++
    }
    this.hits+=hits
    game.emit('wind',p,p,'impact',hits,p.x,.12,p.z)
  }
}
