import * as T from 'three'
import {createActor} from '../actors.js'
import {group, mesh, glow, V} from '../shapes.js'
import {magicGeometry, turn, between, polar, lift, saturate} from '../magic-geometry.js'

const {PI,sin,cos,max,min,abs,exp}=Math
const ice=0x51deff, gold=0xffbd47, red=0xff384e, plum=0xc665ff, mint=0x5dffbd, white=0xf3ffff
const crystal={main:0x58d3ff,light:0xd2ffff,dark:0x386dcc}
const amber={main:0xffb623,light:0xffffcb,dark:0xca4a15}
const colors={mage:ice,knight:0xff7a2a,rogue:plum,guardian:gold,archer:mint}
const tips={mage:[0,.81,0],knight:[0,1.21,0],rogue:[0,.67,0],guardian:[0,.81,-.42],archer:[0,0,-.14]}
const smooth=x=>{ x=saturate(x); return x*x*(3-2*x) }
const out=x=>1-(1-saturate(x))**3
const frac=x=>x-Math.floor(x)
const noise=i=>frac(sin(i*462.782+97.13)*5786.33)

export function makeSetpiece(scene) {
  const stage=group(scene), magic=magicGeometry(stage), halos=[]
  stage.name='Frostwake / ensemble'
  stage.visible=false
  const disc=new T.CircleGeometry(.6,24)
  const shadow=new T.MeshBasicMaterial({color:0x0c1b37,opacity:.43,transparent:true,depthWrite:false})
  const crew=[]
  let camera,t,dt,count,last=-100

  function cast(role,team) {
    const unit=createActor(role,team)
    stage.add(unit.root)
    const shade=mesh(stage,disc,shadow)
    shade.rotation.x=-PI/2
    const actor={...unit,shade,role,tint:team===1?red:colors[role],hand:unit.root.getObjectByName('relic1')}
    crew.push(actor)
    return actor
  }
  const blue=['knight','mage','guardian','rogue','archer'].map(role=>cast(role,'featured'))
  const scarlet=['guardian','knight','rogue','archer','mage'].map(role=>cast(role,1))

  function shot(eye,target,fov,tilt=0) {
    camera.position.set(...eye)
    camera.up.set(0,1,0)
    camera.lookAt(...target)
    camera.rotateZ(tilt)
    camera.fov=fov
    camera.updateProjectionMatrix()
  }
  function flare(p,tint,size,alpha=.7,width=1) {
    if(alpha<=0 || size<=0)return
    const sprite=halos[count]??(halos[count]=glow(stage,tint,0,0,0,1))
    count++
    sprite.visible=true
    sprite.position.set(...p)
    sprite.scale.set(size*width,size,1)
    sprite.material.color.setHex(tint)
    sprite.material.opacity=alpha
    sprite.renderOrder=2
  }
  function pose(actor,p,yaw,speed=0,attack=0,hurt=0,pitch=0,roll=0) {
    const {root,shade,hand,role,tint}=actor
    root.visible=shade.visible=true
    root.position.set(...p)
    root.rotation.set(pitch,yaw,roll,'YXZ')
    actor.animate(t,dt,speed,attack,hurt,false)
    shade.position.set(p[0],.045,p[2])
    shade.scale.setScalar((role==='guardian'?1.26:1)/(1+max(0,p[1])*.32))
    const tip=hand.localToWorld(V(...tips[role])).toArray()
    flare(tip,tint,.75+.28*attack,.52+.23*attack)
    return tip
  }

  // Blade-thin cores inside broad, translucent trails.
  function trail(sample,tint,radius,alpha=1,n=13) {
    let a=sample(0)
    for(let i=1;i<=n;i++) {
      const f=i/n, b=sample(f), w=radius*(1-.76*f)
      magic.ray(a,b,w,tint,alpha*(1-f)*.38)
      magic.ray(a,b,w*.21,white,alpha*(1-f))
      a=b
    }
  }
  function spray(origin,age,tint,size=1,n=60) {
    if(age<0 || age>1.6)return
    const flash=exp(-age*8)
    flare(origin,tint,3.6*size,.92*flash)
    flare(origin,white,.35*size,flash,14)
    for(let i=0;i<n;i++) {
      const f=age/(.4+noise(i+15)*1.1)
      if(f>1)continue
      const v=(1+noise(i)*5)*size, a=turn*noise(i+102)
      const h=noise(i+75)*1.7-.52
      const at=u=>polar(origin,v*u,a,v*h*u-4*u*u)
      const tip=at(age)
      if(tip[1]>.02)magic.ray(tip,at(max(0,age-.019-.06*noise(i+673))),(.008+.024*noise(i+24))*size,i%4?tint:white,1-f,.05)
    }
  }
  function streak(p,side,tint,speed) {
    if(speed<.04)return
    for(let i=-1;i<=1;i+=2) {
      const a=[p[0]+i*.33,p[1]+.25,p[2]]
      trail(f=>[a[0]+f*i*.21,a[1]+f*.09,a[2]+side*f*speed*2.5],tint,.04,speed*.82,6)
    }
  }
  function ringBurst(p,f,r,tint) {
    if(f<=0||f>=1)return
    const radius=r*(1-(1-f)**2), alpha=1-f*f
    magic.ring(p,radius,.07,tint,alpha,96)
    magic.ring(p,radius*.95,.028,white,alpha*.8,96)
    magic.strip(96,u=>[polar(p,radius,u*turn),polar(p,radius*.7,u*turn,.43*alpha)],tint,.58*alpha,tint,0)
  }
  function arc(p,angle,r,reach,tint,alpha,slant) {
    const path=(f,k)=>polar(p,r*k,angle-f*reach,sin(angle-f*reach)*slant*k)
    magic.strip(44,f=>[path(f,1),path(f,.95-.26*sin(PI*f)),1-f*f],white,alpha,tint,0)
    magic.strip(44,f=>[path(f,1.01),path(f,.97),1-f*f],tint,alpha)
    flare(path(0,1),tint,.8,alpha)
  }

  function formation(squad,side,z,run,intro) {
    for(let i=0;i<5;i++) {
      const a=squad[i], lane=[0,-1,1,-2,2][i], gap=abs(lane)
      const x=lane*(1.74+.12*run),p=[x,0,side*(z+gap*.68)]
      const tip=pose(a,p,(side<0?PI:0)+lane*.079*side,run,0,0,-.041*run)
      streak(p,side,a.tint,run)
      if(intro) {
        const base=lift(p,.066)
        magic.ring(base,.75,.026,a.tint,.83,32)
        for(let j=0;j<16;j++) {
          const h=frac(t*.68+j*.611),b=polar(base,.63+.21*h,j*2.4+t*.64,h*1.32)
          magic.ray(b,lift(b,.12),.012,a.tint,sin(h*PI),0)
        }
        flare(base,a.tint,1.35,.39,1.5)
        flare(tip,a.tint,.12,.82,6)
      }
    }
  }
  function march(u) {
    if(u<2) {
      const f=u/2,k=out(f*.75)
      shot([1.21-2.1*f,1.55-.83*k,5.77-3.61*k],[0,1.5-.37*k,9.25],34+5*k,.033-.055*f)
      formation(blue,1,9.25-.25*smooth((u-1.5)*2),smooth((u-1.5)*2),true)
    } else if(u<4) {
      const f=(u-2)/2
      shot([-1.97+3.08*f,.61+.59*f,-4.84+4.7*f],[0,1.44-.12*f,-10+2.8*f*f],38+3*f,-.065+.094*f)
      formation(scarlet,-1,10-2.8*f*f,smooth(f*2),true)
    } else if(u<6) {
      const f=(u-4)/2,k=smooth(f)
      shot([-4.1-4*k,16.8-13*k,2.6-2.3*f],[0,.62,0],61-15*f,.084-.11*f)
      formation(blue,1,7.2-4*f,1,false)
      formation(scarlet,-1,7.2-4*f,1,false)
      for(let i=0;i<8;i++) {
        const side=i%2?1:-1,v=(f-i*.089)*2.4
        if(v<0||v>1.33)continue
        const at=h=>[side*(3.1-5.8*h)+noise(i)*.65,1.5+(1.7+noise(i+61))*sin(h*PI),side*(7-14*h)]
        const tint=side>0?mint:red
        trail(x=>at(max(0,v-x*.22)),tint,.14,.96)
        flare(at(v),tint,.87,.88)
      }
    } else {
      const f=u-6, k=min(1,f), h=max(0,f-1), hit=h*.48, wave=sin(PI*k*.5)
      shot([-6.54+2.36*wave-.58*h,.7+.64*wave+.38*h,.98-2.12*f/2],[0,1.29,0],44-5*wave+1.1*sin(32*h)*exp(-h*7),.054-.06*f)
      for(const side of [-1,1]) {
        const squad=side>0?blue:scarlet, tint=side>0?gold:red
        const z=3.2-1.69*k+.18*h
        const attack=f<.78?0:1-(f-.78)*.79+.65*h
        const tip=pose(squad[0],[0,0,side*z],(side===1?0:PI)+side*.12,1-.96*smooth((f-.6)*2.5),attack,exp(-h*6)*(h>0?.41:0),-.082*wave)
        const center=[0,1.39,side*z]
        if(f>.75) {
          trail(x=>between(tip,[.61*side,2.65,side*(z+.07)],x),tint,.16,.86)
          arc(center,side===1?.14+hit:PI+.14+hit,1.54,1.3,tint,.77,.96)
        }
        for(let i=1;i<5;i++) {
          const lane=[0,1.85,-1.85,3.72,-3.72][i]
          const p=[lane,0,side*(3.94-1.24*k+.55*abs(lane)-h*.46)]
          pose(squad[i],p,side>0?0:PI,1)
          streak(p,side,tint,1)
        }
      }
      if(f>=1) {
        const p=[0,1.43,0]
        spray(p,hit,gold,1.36,156)
        spray(p,hit*.83,ice,.92,77)
        flare(p,gold,1.26,.98-.56*h)
        ringBurst([0,.1,0],hit,6.2,gold)
      }
    }
  }

  function frost(u) {
    const f=smooth((u-.19)/1.32)
    shot([-1.13-f*6.62,1.49+f*2.24,-.36+1.21*f],[-.14,1.63-.73*f,1.68-f*2.63],39+7*f,-.033+.102*f)
    const attack=1-saturate((u-.36)*.83)
    pose(blue[1],[0,0,2.2],.15,.04,attack)
    const palm=blue[1].root.getObjectByName('relic-1').localToWorld(V(0,.21,-.11)).toArray()
    const k=saturate((u-.53)*1.72)
    const ball=between(palm,[-.33,.18,-3.28],k)
    const alpha=1-smooth((u-1.11)*3)
    flare(ball,ice,1.14+.5*k,.82*alpha)
    flare(ball,white,.49,alpha)
    for(let i=0;i<3;i++) {
      const point=j=>[ball[0]+.37*cos(j),ball[1]+.37*sin(j)*cos(i*2+u*4),ball[2]+.37*sin(j)*sin(i*2+u*4)]
      trail(x=>point((i/3+x*.54)*turn+u*9),ice,.045,alpha)
    }
    trail(x=>between(ball,palm,x),ice,.14,alpha)
    for(let i=0;i<5;i++) {
      const lane=i-2,h=max(0,u-1.05-abs(lane)*.06)
      pose(scarlet[i],[lane*1.48,1.3*sin(PI*saturate(h*1.25)),-4.84+min(u,1)*1.77-1.64*h],PI-lane*.22,1,0,h>0?exp(-h*6):0,-.51*sin(h*4),lane*.21*h)
    }
    for(let i=0;i<30;i++) {
      const k=i/30,z=1.49-k*6.6,x=sin(i*2.4)*(.37+k*2.45)
      const h=out((u-.62-k*.66)*4.2)*(1-smooth((u-1.45-k*.4)*3))
      if(!h)continue
      const b=[x,-.06,z]
      magic.shard(b,[x+x*.23,h*(.47+noise(i)*1.85),z-.64*h],.26*h,crystal,.93)
      if(i%3===0)flare(lift(b,.36),ice,1.7,h*.59)
    }
    spray([0,.28,-3.28],u-1.04,ice,1.35,112)
    ringBurst([0,.1,-3.28],(u-1.04)*1.2,5.5,ice)
  }

  function dash(u) {
    const path=h=>{
      const a=smooth((h-.18)/.57),b=smooth((h-1.06)/.57)
      return [-3.97+6.55*a-2.69*b,.61*sin(PI*a)+.79*sin(PI*b),2.3-4.14*a+5.28*b]
    }
    const p=path(u), k=smooth((u-.64)/1.15)
    shot([1.14-4.29*k,1.51+.83*cos(2.9*u),6.67-.78*k],[p[0]*.68,p[1]+1,p[2]*.66],42-5*k,.08-.135*k)
    const a=saturate((u-.18)/.57),b=saturate((u-1.06)/.57),power=sin(PI*a)+sin(PI*b)
    const yaw=-1.06-2.53*smooth((u-.48)/.77)-turn*b
    pose(blue[3],p,yaw,.93,1-frac(u+.1),0,-.17,-.18*power)
    for(let j=0;j<4;j++) {
      const at=f=>{
        const q=path(u-f*.62)
        return [q[0]+sin(j*1.55+f*4)*.44,q[1]+1+.54*cos(j*1.55+f*4),q[2]]
      }
      trail(at,plum,.127,.94,24)
    }
    for(let s of [-1,1])arc(lift(p,.93),-yaw+s*1.57,1.5,2.87,plum,.53+.44*power,s*.68)
    for(let i=0;i<5;i++) {
      const x=[-.66,.13,-2.82,1.35,3.24][i], z=[.21,.98,-2.64,-.77,-3.5][i]
      const start=[.47,1.42,.33,.6,.88][i],h=max(0,u-start)
      const jump=sin(PI*saturate(h*1.28))
      const q=[x+Math.sign(x)*.72*out(h),jump*.67,z-.81*h]
      pose(scarlet[i],q,Math.atan2(q[0]-p[0],q[2]-p[2]),.29,.66, h>0?.7*exp(-h*5):0,-.28*jump,.33*jump)
      spray([x,1.15,z],u-start,plum,.85,54)
    }
  }

  function thunder(u) {
    const k=saturate(u/1.01), h=max(0,u-1.01), y=3.27*sin(k*PI),f=smooth(k)
    const p=[0,y,2.96-3.11*f]
    shot([2.86+1.59*f,.63+2.35*f+1.93*h,-1.41-3.88*k-1.14*h],[0,.98+.88*y-.2*h,p[2]-.18],44+6*f,.078-.138*k+.041*sin(h*27)*exp(-h*5))
    const tip=pose(blue[2],p,.36,.94*(1-k),u>.74?1-saturate((u-.74)*.83):0,0,.28*sin(PI*k*2)-.37*f*exp(-h*3))
    flare(tip,gold,1.8,.55+.28*sin(PI*k))
    trail(a=>[tip[0]+a*.7,tip[1]+a*(.8+y),tip[2]+a*1.47],gold,.14,.92)
    const c=[0,.09,-1.36]
    for(let i=0;i<5;i++) {
      const a=[-.25,-.98,-1.71,-2.45,.44][i], q=polar(c,2.53+1.76*out(h),a)
      const air=sin(PI*saturate(h*1.12))
      q[1]=air*(1.37+noise(i))
      pose(scarlet[i],q,-a+PI,.45,0,h>0?.7*exp(-h*5):0,-.78*air,.23*sin(i)*air)
    }
    magic.ring(c,2.55-.71*k,.053,gold,.7*(1-h))
    for(let i=0;i<40;i++) {
      const a=turn*i/40
      if(!h) {
        const b=polar(c,2.55-.71*k,a)
        magic.ray(b,lift(b,.21+.35*sin(PI*k)),.023,gold,.87,0)
      } else {
        const r=(1.7+noise(i)*3.17)*out(h*2.5), rise=sin(PI*saturate(h*1.46))
        if(rise>0)magic.shard(polar(c,r,a),polar(c,r+.5*rise,a,(.35+noise(i)*2.17)*rise),.16*rise,amber,.95)
      }
    }
    ringBurst(c,h,7.3,gold)
    ringBurst(c,h*1.63,6.55,white)
    spray(c,u-1.01,gold,1.95,162)
  }

  function finale(u) {
    const f=u*.5,k=smooth(f),h=max(0,u-1),a=.52+.75*f
    const base=[0,.09,0],r=5.74
    shot(polar(base,10.43-5.36*k,a+PI,6.54+9.25*k),[0,1.18+.35*sin(PI*f),0],52+.96*sin(33*h)*exp(-6*h),-.058+.104*f)
    for(let i=0;i<5;i++) {
      const angle=i*turn/5
      const inner=polar(base,i===1?0:2.61,angle)
      inner[1]=i===1?.6+1.54*sin(PI*f):0
      pose(blue[i],inner,i===1?PI-a:-angle,.16,1-saturate((u-.72)*.93))
      const q=polar(base,6.92-u*.92+out(h)*3.9,angle+.21,sin(PI*h)*1.92)
      pose(scarlet[i],q,PI-angle-.21,1,0,h>0?.72*exp(-h*5):0,-.41*sin(PI*h))
      if(!h)streak(q,Math.sign(q[2]),red,.9)
    }
    const alpha=1-.69*smooth(h)
    for(const radius of [r,r*.965,r*.54,r*.48])magic.ring(base,radius,.055,ice,alpha,96)
    for(let i=0;i<6;i++) {
      const b=i*turn/6+u*.49
      const spoke=(p,q)=>{
        magic.ray(p,q,.093,ice,.6*alpha)
        magic.ray(p,q,.038,white,.97*alpha)
      }
      spoke(base,polar(base,r,b))
      for(let s of [-1,1]) {
        spoke(polar(base,r*.6,b),polar(base,r*.79,b+s*.25))
        spoke(polar(base,r*.32,b),polar(base,r*.56,b+s*.5))
        spoke(polar(base,r*.89,b),polar(base,r*.96,b+s*.06))
      }
      const node=polar(base,r,b)
      const drop=8*(1-out(u-.14))
      const point=lift(node,drop)
      magic.shard(point,lift(point,2.94+sin(i+u*3)*.29),.39,crystal,alpha)
      flare(point,ice,2.8,alpha)
      spray(node,u-1,ice,1.05,42)
    }
    const center=lift(base,3.36-.74*h)
    for(let i=0;i<8;i++) {
      const spin=x=>polar(base,5.67*(1-x)+.27,x*3+i*turn/8+u*4,x*x*3.41)
      trail(x=>spin(1-x),ice,.087,alpha,22)
    }
    flare(center,ice,2.63,alpha)
    if(h>0) {
      spray(center,h,white,2.15,138)
      ringBurst(base,h,12.37,ice)
      ringBurst(lift(base,.34),h,9.75,white)
      for(let i=0;i<26;i++){
        const theta=i*turn/26,radius=out(h)*8
        const p=polar(base,radius,theta)
        magic.shard(p,polar(p,h*2,theta,(2+noise(i)*3.37)*sin(PI*h)),.37*sin(PI*h),crystal,.82)
      }
    }
  }

  function hide() { stage.visible=false }
  function draw(cam,time) {
    if(!((time>=8&&time<16)||(time>=80&&time<88)))return hide()
    stage.visible=true
    camera=cam
    t=time
    dt=time<last||time-last>.2?1/30:time-last
    last=time
    count=0
    for(const actor of crew)actor.root.visible=actor.shade.visible=false
    if(t<16)march(t-8)
    else if(t<82)frost(t-80)
    else if(t<84)dash(t-82)
    else if(t<86)thunder(t-84)
    else finale(t-86)
    for(let i=count;i<halos.length;i++)halos[i].visible=false
    magic.submit()
  }
  return {draw,hide}
}
