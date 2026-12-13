import {Game} from '../sim.js'
import {roles} from '../roster.js'
import {createArena} from '../arena.js'
import {createHands} from '../hands.js'
import {createHUD} from '../hud.js'
import {createCinematics} from '../cutscene.js'
import {makeSetpiece} from './setpiece.js'

const {PI,sin,cos,hypot,atan2,min,max}=Math
const unit=x=>min(1,max(0,x))
function ease(x){x=unit(x);return x*x*(3-2*x)}
const inTime=(n,a,b)=>n>=a&&n<b
const canvas=()=>document.createElement('canvas')
const v=(n,a,b)=>ease((n-a)/(b-a))
function mark(u,x,z,yaw=0){
  Object.assign(u,{x,z,yaw,lane:x,ready:.3+(u.id*13%10)/10,power:.3})
  return u
}
function empty(mode='classic'){
  const g=new Game(23,'mage',mode)
  g.units=g.structures;g.relics=[]
  return g
}
function stage(role,mode='classic',type='hero'){
  const g=new Game(27,role,mode),p=g.player
  const blue=g.heroes.filter(u=>u!==p&&!u.team), red=g.heroes.filter(u=>u.team)
  g.time=mode==='rift'?7:21
  g.nextWave=400;g.relics=[];g.tower=()=>{}
  const near=['rogue','knight','guardian'].includes(role)
  g.units=g.units.filter(u=>u.structure||u.hero)
  mark(p,near?-1.35:2,near?8.8:10.3)
  p.power=1;p.featured=true
  const base=near?-.7:-3
  for(let i=0;i<5;i++){
    const u=red[i]
    mark(u,[3.15,0,-3.5,-2.1,2.05][i],base+[-3.1,0,-2,0,-.85][i],PI)
    u.hp=u.maxHp=1900
  }
  blue.forEach((u,i)=>mark(u,[-5.8,5.3,4.6,-4.7][i],base+[6.2,7.5,3.9,3.4][i]))
  if(type==='wind'){
    mark(p,5.5,2)
    for(const u of red)u.z-=3.2
    for(const u of blue)u.z-=4
  }
  if(type==='echo'){
    mark(p,-4,7.3)
    g.time=24
    g.siege.timer=50
    for(const u of blue){u.x*=1.65;u.z-=3}
  }
  const focus=red[1]
  if(type==='finale'){
    for(const u of g.structures)if(u.team&&u.role==='tower')u.dead=true
    g.updateTowers()
    const core=g.structures.find(u=>u.team&&u.role==='core')
    core.hp=1600;g.goal=core
    mark(g.add('minion',0,-1,-50),-1,-50)
    mark(g.add('caster',0,1,-48),1,-48)
    mark(p,-3.4,-41)
    blue.forEach((u,i)=>mark(u,[-3.3,4.2,2.8,-5.1][i],[-51,-47,-51,-50][i]))
    red.forEach((u,i)=>mark(u,[5,-3,5.3,-5,4.2][i],[-55,-54,-52,-55,-54][i],PI))
  }
  g.focus=focus;g.red=red;g.blue=blue
  g.bot=(u,dt)=>{
    const toward=u.team?(u.id%2?p:blue[u.id%4]):red[(u.id+3)%5]
    const x=toward.x-u.x,z=toward.z-u.z,d=hypot(x,z)||.01
    const ranged=u.role==='archer'||u.role==='mage'
    const hold=u===focus||type==='wind'||type==='echo'||type==='finale'
    const speed=hold?0:(ranged?d>9: d>2.15)?(u.team?.79:1.53):0
    u.vx=x/d*speed;u.vz=z/d*speed;u.yaw=atan2(-x,-z)
    if(u.ready<=0&&(d<2.9||ranged&&d<17)&&!toward.dead)g.botAttack(u,toward)
  }
  return g
}
function cut(t){
  if(t<4)return 0
  if(t<8)return 4
  if(t<16)return 8
  if(t<56)return 16+Math.floor((t-16)/8)*8
  return [108,104,100,98,96,94,92,90,88,80,72,64,60,56].find(n=>n<=t)
}
export function makeShots(scene,cam){
  const arena=createArena(scene), setpiece=makeSetpiece(scene)
  const cin=createCinematics(scene,canvas(),{cue(){}},arena.flyby)
  const hudCanvas=canvas(),hud=createHUD(hudCanvas,{cinema:false})
  hud.resize()
  let previous=-1,g,hands,pitch,yaw,eye,dt,shake,view,clock,prevClock,useHud
  const rigs={}
  function place(x,y,z,tx,ty,tz,fov,roll=0){
    cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.fov=fov;cam.rotateZ(roll)
  }
  function orbit(x,y,z,r,h,a,fov,roll=0){
    place(x+sin(a)*r,h,z+cos(a)*r,x,y,z,fov,roll)
  }
  function aim(point=g.focus,targetHeight=1.32){
    const p=g.player,dx=p.x-point.x,dz=p.z-point.z
    yaw=atan2(dx,dz)
    pitch=atan2(point.y+targetHeight-p.y-1.8,hypot(dx,dz))
  }
  function pov(t,fov=69,roll=0){
    eye=true
    const p=g.player
    cam.position.set(p.x,p.y+1.8+.024*sin(14*t),p.z)
    cam.rotation.set(pitch+.003*sin(t*6)+shake*.016*sin(83*t),yaw+.003*sin(5*t)+shake*.013*cos(63*t),roll,'YXZ')
    cam.fov=fov+shake*3
  }
  function run(input={},rate=1,step){
    const delta=step||dt*rate
    g.step(delta,{yaw,pitch,...input})
    for(const e of g.drainEvents()){
      arena.event(e)
      if(e.type==='cast')hands.trigger(e.kind,e)
      if(useHud)hud.event(e,g.player)
    }
    clock+=delta
  }
  function echoAction(s){
    aim()
    return {right:s<2?.265:s<3?.335:.045,fire:s<5.65,q:inTime(s,.25,.45),echo:inTime(s,2,2.25),r:inTime(s,5.87,6.11)}
  }
  function setup(c){
    arena.reset();cin.stop();setpiece.hide();hud.reset()
    clock=prevClock=3+c
    if(c===0||c===8||c===80||c===104)g=empty()
    else if(c===4||c===56)g=empty('rift')
    else if(c<56)g=stage(roles[(c-16)/8])
    else if(c===60)g=stage('guardian','rift','wind')
    else if(c===64){
      g=stage('mage','rift')
      g.replay=true;g.wind.age=22
      g.siege.target=g.structures.find(u=>u.team===1)
      g.siege.routeEnd=-9
    }
    else if(c===72)g=stage('mage','rift','echo')
    else if(c<100){
      g=stage(['archer','knight','mage','rogue','guardian','knight'][(c-88)/2])
      if(c===88||c===92){
        mark(g.player,c===88?-6.2:6.2,c===88?4.8:2.9)
        const side=c===88?-1:1
        g.blue.forEach((u,i)=>mark(u,side*[-5.8,-7.3,-1.55,8.2][i],[-.8,3.8,5.4,-3.9][i]))
        for(let i=-1;i<=1;i++)mark(g.add('minion',1,i,0),i,0,PI)
      }
      if(c===94){
        mark(g.player,4.4,6.7)
        g.blue[2].x=7.8
        g.blue[1].x=8.2
      }
      if(c===96)mark(g.player,-3.7,7.2)
      if(c===98){
        for(const u of g.heroes)u.z-=30
        mark(g.player,1.26,-23.8)
        g.structures.find(u=>u.role==='tower'&&u.z===-18).dead=true
      }
      g.focus.hp=365
      g.score=[7+Math.floor((c-88)/2),6]
      g.time=123+c
    }else if(c===100)g=stage('mage','classic','finale')
    if(c===104){
      const core=g.structures.find(u=>u.role==='core'&&u.team===1)
      core.dead=true;g.winner=0
      cin.begin('outro',g)
    }
    const role=g.player.role
    hands=rigs[role]||=createHands(role)
    hands.reset()
    if(c===72){
      for(let j=-132;j<0;j++)run(echoAction(j/60),1,1/60)
      prevClock=clock
    }
    previous=c
  }
  function hero(s,idx,rapid=false){
    const p=g.player,role=p.role, near=['knight','rogue','guardian'].includes(role)
    const a=rapid?s*1.24:s-2, u=a-3
    if(a<0)return
    if(g.focus.dead)g.focus=g.red.filter(u=>!u.dead).sort((a,b)=>hypot(a.x-p.x,a.z-p.z)-hypot(b.x-p.x,b.z-p.z))[0]
    aim()
    const dash=role==='rogue'?.96:.52
    const q=near&&role!=='rogue'?.96:.27
    const body={
      forward:near?(a<.48?.38:a<1.42?-.29:0):a<1?.35:0,
      right:(near?(a<1?0:-.18):.43*cos(a*2.2)),jump:rapid&&!near&&a<.14,
      fire:a>.04&&a<2.83,
      q:inTime(a,q,q+.17),w:inTime(a,1.55,1.77),
      e:near?inTime(a,dash,dash+.16):role==='archer'?inTime(a,1.72,1.92):false,
      r:inTime(u,0,.2)||(rapid&&a>1.76)
    }
    if(a<3){
      run(body,rapid?1.24:1)
      const k=near?Math.exp(-Math.abs(a-dash)*9):0
      shake=.42*Math.exp(-Math.abs(a-q)*9)+.6*k
      pov(a,near?73+k*11:66+sin(a*3)*2,-.018*sin(a*3)-.036*k)
      return
    }
    g.replay=true
    const speed=role==='knight'?(u<1?.389:.15):role==='rogue'?.49:.87
    run({r:u<.24},speed)
    const zone=g.zones[0]||g.target||p
    g.target=zone
    const f=u/3, x=zone.x,z=zone.z,k=v(u,.8,1.4),j=Math.exp(-Math.abs(u-1.04)*6)
    if(idx===0)orbit(x,2.6,z,13.3-f*2.5,3.5+6.6*f,.19+1.56*f,49+3*f,.06-.14*f)
    if(idx===1)orbit(x,4.15-2.56*k,z,12.5-3.65*k+f,2.5+2.3*k,-.74+1.26*f,57-4*k+4*j,.08*sin(4*f)+.036*j*sin(u*50))
    if(idx===2)orbit(x,3.35,z,12.6+1.75*f,8.45-6.4*f,-1.11+1.72*f,55,-.09+.13*f)
    if(idx===3)orbit(x,1.54,z,10.7-4.4*f,4+10.9*f,.36+2.05*f,55,-.1+.13*f)
    if(idx===4)orbit(x,1.63,z,10.5-2.25*f,6.5-4.85*f,-1.27+2.4*f,49,.095-.22*f)
  }
  function wind(s){
    const k=v(s,.9,2.22),drop=v(s,2.42,2.8),hit=v(s,2.83,3.6)
    yaw=.72+.06*k
    pitch=.08+.45*sin(min(1,s/1.71)*PI)-.97*k+.83*hit
    const rate=s<.55?1:s<2.5?.77:s<2.8?1:.45
    if(s>=2.6)g.replay=true
    run({jump:inTime(s,.56,.8)||inTime(s,2.5,2.7),q:s>3.3},rate)
    if(s<2.6)pov(s,69+5*k+8*drop,-.12*sin(k*PI))
    else orbit(.5,2.1,-3.7,9.2-1.6*hit,6.1-3.3*hit,.84-(s-2.6)*.87,60+3*hit,.09-.18*hit)
  }
  function crystal(s){
    const b=g.siege,k=unit((s-2.5)/3.2)
    b.phase=s<2.5?'capture':s<5.7?'escort':'breach'
    b.age=s<2.5?s+.8:s<5.7?s-2.5:s-5.7
    b.charge=min(1,.18+s*.328);b.z=-9*k
    b.team=s<2.5?null:0;b.count=[4,1]
    const z=b.z
    for(let i=0;i<5;i++){
      const u=g.heroes[i],a=PI*.5+(i-2)*.72
      mark(u,cos(a)*3.68,z+sin(a)*3.55+.6*sin(2*s+i),-.12*cos(a))
      u.vz=-4.9;u.attack=(sin(s*4+i)+1)*.41
      const o=g.red[i]
      mark(o,(i-2)*2.6,-6.8+sin(i*3+s)-k*9,PI)
      o.vz=3.8;o.attack=(cos(5*s+i)+1)*.43
    }
    if(s<2.5)orbit(0,3.45,0,6.4+2.6*s,1.7+2.35*s,-.84+.47*s,47,.055-.036*s)
    else if(s<5.5)place(6.5-2.13*(s-2.5),2.25+1.05*(s-2.5),z+7.8,0,2.62,z-1.2,55,-.062+.026*(s-2.5))
    else {
      const f=s-5.5
      place(9.7-.55*f,3.02+1.44*f,-9.8+f*1.54,0,3.1,-13.97-1.1*f,52+3*Math.exp(-Math.abs(f-.55)*5),-.048)
    }
  }
  function echo(s){
    const inpt=echoAction(s)
    if(s>=2)g.replay=true
    run(inpt,s<6?1:.49)
    if(s<2)pov(s,65-.95*s,.02*sin(4*s))
    else if(s<4.5){
      const f=s-2
      place(-6.9+1.8*f,1.65+.64*f,11.7,-.9,1.48,5.46,51+f*3,.08-.043*f)
    }else if(s<6){
      const f=s-4.5
      place(3.4+f,2.8-f*.8,13.6-f,3.25+1.38*f,1.27,5.7,53,-.06)
    }else{
      const f=s-6
      orbit(.3,2.2,-2.8,13.6-1.55*f,3.5+2.5*f,-.83+.5*f,52,.045*sin(f*3))
    }
  }
  function finale(s){
    const p=g.player
    aim(g.goal,2.8)
    if(s>=2)g.replay=true
    run({fire:s<3.7,q:s>.54,r:s>2.3,forward:s<1.15?.53:0,right:.21},.92)
    if(s<2)pov(s,66-3*s,-.023*sin(3*s))
    else place(-8.6+1.2*(s-2),2.35+.71*(s-2),-44.7-(s-2)*1.37,0,2.6,-53.1,47,-.05)
  }
  function advance(t,delta,skip){
    const c=cut(t),s=t-c
    eye=useHud=false;dt=delta;shake=pitch=yaw=0
    if(previous!==c)setup(c)
    if(c===0){
      const f=s/4
      place(-6.3+3.9*f,2.26+3.75*f,34-17.4*f,-1.43+1.7*f,10.85-5*f,-3,54+9*f,-.045+.058*f)
    }else if(c===4)arena.flyby(cam,s*.7)
    else if(c===8||c===80)setpiece.draw(cam,t)
    else if(c<56)hero(s,(c-16)/8)
    else if(c===56){
      const f=s/4
      g.wind.age=5.92+s*1.15;g.wind.active=true
      place(-7+f*7.7,10.65+4.8*f,8.5+10*f,15.2-11.9*f,19.7,-5+5.1*f,51,-.08+.19*f)
    }
    else if(c===60)wind(s)
    else if(c===64)crystal(s)
    else if(c===72)echo(s)
    else if(c===98){
      aim()
      run({r:s>.14},s<.65?.79:.225)
      if(s<.54)pov(s,70-s*9,-.05)
      else{
        g.replay=true
        const f=s-.54
        place(6.4-2*f,1.4+1.9*f,-25.3+f,0,4.7-2.9*v(f,0,.61),-30.65,66-11*f,-.15+.15*f)
      }
    }
    else if(c<98){useHud=true;hero(s,0,true)}
    else if(c===100)finale(s)
    else cin.update(cam,dt*(s<1?.88:.585),60)
    if(clock===prevClock)clock+=dt
    const elapsed=clock-prevClock
    prevClock=clock
    if(skip)return
    cam.updateProjectionMatrix()
    arena.update(g,clock,elapsed,cam.position)
    if(eye)hands.update(clock,elapsed,16/9,t*8,.68,0,0)
    return {eye,hands,useHud,after(){
      if(useHud){hud.draw(g,cam,elapsed,yaw,pitch,0,true);return hudCanvas}
    }}
  }
  return advance
}
