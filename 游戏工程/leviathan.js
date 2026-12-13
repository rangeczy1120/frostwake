import * as T from 'three'
import {group,mesh,glow,V} from './shapes.js'
import {createWhale} from './whale-model.js'

const {sin,cos,PI}=Math
const tau=PI*2
const ease=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const mix=T.MathUtils.lerp
const light={transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}

// Both sigils use the same constellation. The ground seal points up with
// chevrons, the crown has a crescent and a compass star at each cardinal.
function seal(crown){
  const page=document.createElement('canvas')
  page.width=page.height=768
  const ctx=page.getContext('2d')
  ctx.translate(384,384)
  const gold='#ffce64',blue='#67ffed',white='#f9fff9'
  function arc(radius,width,c,a=0,b=tau){
    ctx.strokeStyle=c
    ctx.lineWidth=width
    ctx.beginPath()
    ctx.arc(0,0,radius,a,b)
    ctx.stroke()
  }
  ctx.shadowBlur=7
  ctx.shadowColor=crown?gold:blue
  arc(365,3,white)
  arc(353,crown?2:7,crown?gold:blue)
  arc(299,3,blue)
  if(!crown){
    const pool=ctx.createRadialGradient(0,0,0,0,0,350)
    pool.addColorStop(0,'#00ffcf14')
    pool.addColorStop(.85,'#00ffcf33')
    pool.addColorStop(1,'#30ffcc88')
    ctx.fillStyle=pool
    ctx.fillRect(-360,-360,720,720)
    ctx.fillStyle=white
    ctx.fill(new Path2D('M0 -178 L119 -32 L0 -96 L-119 -32 Z M0 -43 L98 74 L0 20 L-98 74 Z M0 78 L68 165 L0 131 L-68 165 Z'))
  }
  for(let i=0;i<96;i++){
    ctx.rotate(tau/96)
    ctx.fillStyle=i%4===0?white:gold
    ctx.fillRect(-1.5,309,3,i%4===0?34:13)
    if(i%12===0){
      arc(276,5,crown?gold:white,PI/2+.11,PI/2+.67)
      ctx.fillStyle=gold
      ctx.fill(new Path2D('M0 380 L-12 328 L-48 307 L-10 304 L0 238 L10 304 L48 307 L12 328 Z'))
      ctx.fillStyle=white
      ctx.fill(new Path2D('M0 347 L-6 313 L0 273 L6 313Z'))
      if(crown){
        arc(218,2,blue,PI/2-.42,PI/2+.19)
        ctx.fill(new Path2D('M0 196 L5 218 L0 241 L-5 218 Z'))
      }
    }
  }
  const map=new T.CanvasTexture(page)
  map.colorSpace=T.SRGBColorSpace
  return map
}

// The two ghost points at each end keep the heading continuous between
// passes, whose lateral direction alternates with the location of the vent.
const path=new T.CatmullRomCurve3([
  [-31,48,-18],[-15.6,19.5,-15],[0,14.65,-15],[12.6,17,-15],
  [16.3,20.2,-6.6],[5.5,20,0],[-8,19.9,3],[-16,23,17],
  [-20,37,33],[-37,54,48],[-68,75,41],[-76,108,-6],
  [-7,137,-50],[40,88,-38],[31,48,-18],[15.6,19.5,-15],
  [0,14.65,-15],[-12.6,17,-15],[-16.3,20.2,-6.6]
].map(p=>V(...p)),false,'catmullrom',.49)
const from=V(),to=V(),facing=new T.Euler(0,0,0,'YXZ')
function locate(age,side,out,rotation){
  const u=(age+6)/54
  path.getPoint(u,out)
  out.x*=side
  path.getPoint(u-.019,from)
  path.getPoint(u+.019,to)
  to.sub(from).normalize()
  const yaw=Math.atan2(-side*to.x,-to.z)
  const pitch=Math.asin(to.y)
  const bank=.28*sin((age-1.9)*.46)*side
  facing.set(pitch,yaw,bank,'YXZ')
  rotation.setFromEuler(facing)
}

// Evaluate the four fin tips at their previous poses, so the ribbons trace
// the actual course through each bank instead of turning with the whale.
const tips=[[-11.14,1.98,5.2],[11.14,1.98,5.2],[-6.5,1.75,14.67],[6.5,1.75,14.67]]
function positionTip(out,[x,y,z],time){
  const tail=z-.3,phase=1.79*time
  y+=tail*.21*sin(phase-.26*Math.min(tail,11))
  x+=tail*.064*sin(.71*phase-tail*.23)
  if(z<8){
    const span=Math.abs(x)-3.1
    const angle=.31*sin(phase-.18*span-.06*z)-.08
    x=Math.sign(x)*(3.1+span*cos(angle))
    y+=span*sin(angle)
  }
  out.set(x,y,z)
}

function createWake(parent){
  const steps=36
  const location=V(),orientation=new T.Quaternion(),tip=V()
  const geometry=new T.BufferGeometry()
  const coords=new T.BufferAttribute(new Float32Array(steps*3*4*3),3)
  coords.setUsage(T.DynamicDrawUsage)
  const shades=[],index=[]
  for(let i=0;i<steps;i++){
    const fade=(1-i/(steps-1))**1.7
    for(let j=0;j<4;j++){
      shades.push(.16,.04,1,0,.25,1,1,.84*fade,.57,.18,.85,0)
      if(i===0)continue
      for(let strip=0;strip<2;strip++){
        const v=(i*4+j)*3+strip
        index.push(v-12,v-11,v,v,v-11,v+1)
      }
    }
  }
  geometry.setAttribute('position',coords)
  geometry.setAttribute('color',new T.Float32BufferAttribute(shades,4))
  geometry.setIndex(index)
  const streams=mesh(parent,geometry,new T.MeshBasicMaterial({...light,vertexColors:true}))
  streams.frustumCulled=false
  const dust=new T.BufferGeometry()
  const stars=new T.BufferAttribute(new Float32Array(steps*4*3),3)
  stars.setUsage(T.DynamicDrawUsage)
  dust.setAttribute('position',stars)
  const colors=[]
  for(let i=0;i<steps*4;i++){
    colors.push(1,i%3?.88:.52,i%3?.59:1,1-i/(steps*4))
  }
  dust.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const sparkles=new T.Points(dust,new T.PointsMaterial({...light,vertexColors:true,size:.14}))
  sparkles.frustumCulled=false
  parent.add(sparkles)
  return (age,side,t)=>{
    for(let i=0;i<steps;i++){
      const s=i/(steps-1),delta=s*1.95,width=.15+s*.61
      locate(age-delta,side,location,orientation)
      for(let j=0;j<4;j++){
        const k=i*4+j
        positionTip(tip,tips[j],t-delta)
        tip.applyQuaternion(orientation).add(location)
        coords.setXYZ(k*3,tip.x,tip.y-width,tip.z)
        coords.setXYZ(k*3+1,tip.x,tip.y,tip.z)
        coords.setXYZ(k*3+2,tip.x,tip.y+width,tip.z)
        stars.setXYZ(k,tip.x+s*cos(k*31+t),tip.y+width*sin(k*29+t),tip.z+s*sin(k*23))
      }
    }
    coords.needsUpdate=stars.needsUpdate=true
  }
}

function spiral(){
  const pos=[],color=[],idx=[]
  for(let j=0;j<8;j++){
    const base=j*tau/8
    for(let i=0;i<=44;i++){
      const u=i/44,fade=sin(PI*u),a=base+u*4.9
      const r=2.91-.88*fade+.28*u
      const h=.15+u*7.25
      const edge=j%2?.11:.43
      const width=edge*fade
      const k=pos.length/3
      pos.push(r*cos(a),h+width,r*sin(a),r*cos(a),h-width,r*sin(a))
      color.push(.02,.73,.91,0,.51,1,.91,(j%2?.69:.35)*fade)
      if(i)idx.push(k-2,k,k-1,k-1,k,k+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(color,4))
  geo.setIndex(idx)
  return geo
}
function updraft(parent){
  const root=group(parent)
  const ring=mesh(root,new T.PlaneGeometry(2.1,2.1),new T.MeshBasicMaterial({...light,map:seal(false)}),0,.109,0)
  ring.rotation.x=-PI/2
  const flow=mesh(root,spiral(),new T.MeshBasicMaterial({...light,vertexColors:true}))
  const motes=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial({...light,color:0xbefffa}),54)
  motes.frustumCulled=false
  const dummy=new T.Object3D()
  root.add(motes)
  const haze=glow(root,0x35ffde,0,.5,0,7,.5)
  return wind=>{
    const age=wind.age
    root.visible=!wind.used&&age>=3&&age<16.5
    if(!root.visible)return
    root.position.set(wind.x,0,wind.z)
    const active=wind.active
    const opening=ease(age,3,3.72)
    const strength=ease(age,5.75,6.5)*(1-ease(age,15.95,16.5))
    ring.scale.setScalar(wind.radius*(active?1:.83+.17*opening))
    ring.material.opacity=opening*(active?1:.7+.24*sin(age*9))*(1-ease(age,16,16.5))
    ring.material.color.set(active?0xffffff:0xffbf55)
    flow.scale.set(wind.radius/3.3,.23+.77*strength,wind.radius/3.3)
    flow.rotation.y=-age*2.65
    flow.material.opacity=.12*opening*(1-ease(age,16,16.5))+.86*strength
    haze.material.opacity=.48*strength
    motes.material.opacity=.88*strength
    for(let i=0;i<motes.count;i++){
      const f=(age*(.39+.017*(i%9))+i*.618)%1
      const a=i*2.4+f*3.8,r=(.4+.51*((i*1.429)%1))*wind.radius
      const size=.052*sin(f*PI)
      dummy.position.set(r*sin(a),.1+f*8,r*cos(a))
      dummy.scale.set(size,size*4.2,size)
      dummy.rotation.z=-.32*cos(a)
      dummy.updateMatrix()
      motes.setMatrixAt(i,dummy.matrix)
    }
    motes.instanceMatrix.needsUpdate=true
  }
}

export function createLeviathan(scene){
  const stage=group(scene)
  stage.visible=false
  const whale=createWhale(stage)
  const {root}=whale
  const crown=mesh(root,new T.PlaneGeometry(9.84,9.84),new T.MeshBasicMaterial({...light,map:seal(true)}),0,.6,-1.45)
  const wake=createWake(stage),wind=updraft(stage)
  let introAge=null
  const camOffset=V(),target=V()
  function flyby(cam,seconds){
    const f=T.MathUtils.clamp(seconds/2.8,0,1)
    introAge=seconds-2.8
    locate(introAge,1,root.position,root.quaternion)
    const widen=.39*f+.61*ease(f,0,1)
    camOffset.set(mix(7.4,20.8,widen),mix(-.85,-4.6,widen),mix(-11,-5.1,widen))
    target.set(2.1*(1-widen),.22,mix(-4.9,1.55,widen))
    cam.position.copy(camOffset.applyQuaternion(root.quaternion)).add(root.position)
    cam.lookAt(target.applyQuaternion(root.quaternion).add(root.position))
    cam.rotateZ(-.052+.093*widen)
    cam.fov=51+4*widen
  }
  function update(game,t,dt,camPos){
    const shot=introAge
    introAge=null
    stage.visible=game.mode==='rift'&&!!game.wind
    if(!stage.visible)return
    const age=shot??game.wind.age
    const side=shot!==null?1:Math.sign(game.wind.x)||1
    locate(age,side,root.position,root.quaternion)
    whale.time.value=t
    crown.rotation.set(.36,.68,t*.27,'YXZ')
    wake(age,side,t)
    wind(game.wind)
  }
  function reset(){
    stage.visible=false
    introAge=null
  }
  return {flyby,update,reset}
}
