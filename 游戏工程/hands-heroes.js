import * as T from 'three'
import {group,mesh,paint,bake,drum,rod,ball,hoop,jewel,glow,V} from './shapes.js'

const gilded=0xb67c39, rim=0xffde94, leather=0x111526, silver=0xc4d4e8
const shining=color=>paint(color,false)
const styles={
  knight:   {base:0x462034,plate:0x8c2c24,light:0xff5a17,core:0xffdf76,period:.42},
  archer:   {base:0x0b383b,plate:0x14716c,light:0x1affb5,core:0xcaffdf,period:.34},
  guardian: {base:0x182f49,plate:0x3f5870,light:0xffac18,core:0xffefa6,period:.56},
  rogue:    {base:0x251c45,plate:0x573492,light:0xba59ff,core:0xffbeff,period:.23}
}

// Shallow, chamfered armour plates. Every layer has a front and a back
// so it still reads when the wrist rolls through a swing.
function plate(parent,color,xy,z,thickness=.012,lip=.003){
  const path=new T.Shape()
  path.moveTo(xy[0],xy[1])
  for(let i=2;i<xy.length;i+=2)path.lineTo(xy[i],xy[i+1])
  path.closePath()
  const geo=new T.ExtrudeGeometry(path,{depth:thickness,bevelEnabled:lip>0,
    bevelSegments:1,bevelSize:lip,bevelThickness:lip})
  return mesh(parent,geo,color,0,0,z-thickness*.5)
}
function crest(g,s,x,y,z,size){
  jewel(g,gilded,x,y,z,size*.72,size,.012)
  jewel(g,rim,x,y,z+.008,size*.56,size*.83,.009)
  jewel(g,shining(s.light),x,y,z+.013,size*.44,size*.69,.009)
  jewel(g,shining(s.core),x,y,z+.018,size*.22,size*.46,.006)
}
function handle(g,s,top,bottom){
  drum(g,leather,(top+bottom)*.5,.022,.024,top-bottom,10)
  for(let y=bottom+.01;y<top-.01;y+=.025)
    drum(g,s.base,y,.025,.025,.014,10).rotation.z=.18
  for(const y of [top,bottom]){
    drum(g,gilded,y,.029,.03,.022)
    drum(g,shining(s.light),y,.031,.031,.006)
  }
}
function fist(g,s){
  ball(g,leather,.032,0,.009,.05,.067,.057)
  ball(g,s.base,.051,-.004,.022,.04,.066,.048)
  for(let i=0;i<4;i++){
    const y=.044-i*.029, x=-.023+Math.abs(1.5-i)*.004
    rod(g,leather,[x,y,-.024],[x-.009,y,.032],.013,.016)
    rod(g,leather,[x-.009,y,.031],[.016,y,.046],.016,.016)
    rod(g,s.plate,[x-.009,y,.033],[x+.017,y,.044],.015,.016,6)
    ball(g,gilded,x-.009,y,.03,.015,.014,.012,8)
    rod(g,i===0?rim:gilded,[x+.006,y-.011,.055],[x+.005,y+.011,.055],.0035)
  }
  rod(g,leather,[.038,-.008,.048],[-.006,.043,.062],.026,.019)
  rod(g,s.plate,[.037,-.002,.054],[-.006,.047,.067],.023,.018)
  rod(g,gilded,[-.006,.046,.065],[-.028,.053,.043],.018,.015)
  ball(g,leather,-.028,.053,.042,.015)
  crest(g,s,.049,-.019,.062,.028)
}
function wardHand(g,s){
  ball(g,leather,0,.001,0,.057,.072,.035)
  ball(g,s.base,.005,.01,.01,.052,.061,.034)
  for(let i=0;i<4;i++){
    const f=i-1.5, x=f*.026, y=.108-.013*Math.abs(f)
    rod(g,leather,[x,.036,0],[x*1.47,y,-.026],.016,.013)
    ball(g,gilded,x,.051,.018,.014,.02,.012,8)
    rod(g,s.plate,[x*1.47,y,-.026],[x*1.53,y+.021,-.046],.014,.011)
    rod(g,rim,[x*1.53,y+.021,-.046],[x*1.44,y+.022,-.07],.011,.003)
  }
  rod(g,leather,[-.03,0,0],[-.081,.044,-.018],.025,.018)
  rod(g,gilded,[-.081,.044,-.018],[-.087,.074,-.046],.017,.006)
  crest(g,s,0,.004,.043,.046)
}

function arm(scene,s,side,open=false){
  const grip=group(scene), rig=group(grip)
  rig.scale.x=side
  const hand=group(rig)
  if(open)wardHand(hand,s)
  else fist(hand,s)
  bake(hand)
  const sleeve=group(scene)
  drum(sleeve,leather,.5,.041,.082,1,10)
  drum(sleeve,s.base,.49,.063,.094,.64,10)
  drum(sleeve,gilded,.73,.068,.081,.16,10)
  drum(sleeve,s.plate,.69,.066,.084,.16,10)
  drum(sleeve,s.base,.85,.058,.068,.12,10)
  for(const [y,r,h,color] of [[.54,.083,.035,gilded],[.75,.072,.019,rim],
    [.79,.071,.022,shining(s.light)],[.9,.061,.037,gilded],[.93,.058,.015,rim]]){
    drum(sleeve,color,y,r,r+.002,h,10)
  }
  for(let i=0;i<6;i++){
    const strip=group(sleeve)
    strip.rotation.y=i*Math.PI/3
    rod(strip,gilded,[0,.36,.091],[0,.74,.069],.008,.004,5)
    jewel(strip,shining(s.light),0,.62,.082,.009,.07,.004)
  }
  bake(sleeve)
  const wrist=V(), elbow=V(), axis=V(0,1,0),diff=V()
  function place(pose,frame){
    const [x,y,z,tilt,turn,roll]=pose
    grip.position.set((x+frame.dx)*frame.fit,y+frame.dy,z)
    grip.rotation.set(tilt,turn,roll,'ZXY')
    wrist.set(open?.012:.042,open?-.041:-.024,open?.02:.05)
    rig.localToWorld(wrist)
    elbow.set(side*.31*frame.fit,-.434,-.095)
    diff.subVectors(wrist,elbow)
    sleeve.position.copy(elbow)
    sleeve.scale.y=diff.length()
    sleeve.quaternion.setFromUnitVectors(axis,diff.normalize())
  }
  return {rig,grip,place}
}

// A short-lived ribbon follows two points on the actual moving model.
function ribbon(scene,parent,from,to,color){
  const count=14,geom=new T.BufferGeometry()
  const coords=new T.BufferAttribute(new Float32Array(count*6),3)
  const index=[],colors=[]
  for(let i=0;i<count;i++){
    const tint=new T.Color(color).multiplyScalar((1-i/count)**2)
    colors.push(tint.r,tint.g,tint.b,tint.r,tint.g,tint.b)
    const n=i*2
    if(i)index.push(n-2,n-1,n,n,n-1,n+1)
  }
  geom.setAttribute('position',coords)
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geom.setIndex(index)
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.4,
    side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false})
  const trail=mesh(scene,geom,mat)
  trail.frustumCulled=false
  const a=V(),b=V()
  let length=0,previous=-1
  return (t,strength)=>{
    trail.visible=strength>.035
    if(!trail.visible){length=0;previous=-1;return}
    if(t-previous>.009){
      coords.array.copyWithin(6,0)
      previous=t
      length=Math.min(count,length+1)
    }
    parent.localToWorld(a.fromArray(from))
    parent.localToWorld(b.fromArray(to))
    coords.setXYZ(0,a.x,a.y,a.z)
    coords.setXYZ(1,b.x,b.y,b.z)
    coords.needsUpdate=true
    geom.setDrawRange(0,Math.max(0,length-1)*6)
    mat.opacity=.55*strength
  }
}

function forgeSword(root,s){
  const g=group(root)
  const ember=shining(s.light),hot=shining(s.core)
  handle(g,s,.097,-.16)
  jewel(g,gilded,0,-.193,0,.036,.061,.032)
  // A central obsidian fuller with twin incandescent bevels.
  plate(g,0x361832,[-.057,.12,-.081,.249,-.05,.71,0,.915,.05,.71,.081,.249,.057,.12],0,.037,.006)
  for(const sign of [-1,1]){
    const f=group(g)
    f.rotation.y=sign<0?Math.PI:0
    for(const flank of [-1,1]){
      const edge=group(f)
      const face=(material,coords,z,depth,lip)=>plate(edge,material,coords.map((v,i)=>i%2?v:v*flank),z,depth,lip)
      face(ember,[.038,.205,.055,.26,.031,.69,0,.913,.052,.71,.082,.245],.02,.008,0)
      face(hot,[.074,.26,.044,.71,0,.919,.052,.71,.082,.249],.025,.003,0)
      face(0xb55636,[.006,.25,.041,.28,.021,.674,0,.838],.022,.008,.001)
      face(gilded,[0,.145,.095,.142,.165,.201,.142,.121,.058,.075,0,.093],.012,.053,.005)
      face(s.plate,[.013,.136,.096,.133,.153,.181,.125,.126,.048,.093],.043,.01,.001)
      face(rim,[.023,.14,.071,.157,.109,.235,.09,.143,.048,.122],.049,.006,.001)
      face(ember,[.023,.12,.085,.125,.132,.156,.072,.111],.05,.004,0)
      face(gilded,[.005,.193,.072,.309,.044,.222,.072,.197,.04,.136],.029,.013,.002)
    }
    crest(f,s,0,.154,.054,.078)
    for(let i=0;i<6;i++){
      const y=.264+i*.082, w=.015-i*.0017
      jewel(f,i%2?hot:ember,0,y,.032,w,.033,.004)
    }
  }
  bake(g)
  glow(root,s.light,0,.17,.067,.28,.56)
  glow(root,s.light,0,.48,.047,.37,.35)
}

function forgeDagger(root,s){
  const g=group(root)
  const violet=shining(s.light),white=shining(s.core)
  handle(g,s,.082,-.098)
  jewel(g,rim,0,-.14,0,.019,.043,.021)
  plate(g,0x302856,[-.035,.09,-.068,.24,-.06,.364,-.005,.48,.076,.548,.02,.411,.017,.293,.045,.185,.026,.107],0,.022,.005)
  for(const side of [-1,1]){
    const z=side*.018
    plate(g,violet,[-.064,.225,-.064,.355,-.013,.473,.075,.549,.002,.451,-.042,.346,-.048,.26,-.013,.157],z,.006,0)
    plate(g,white,[-.069,.242,-.062,.364,-.007,.48,.076,.548,-.005,.459,-.056,.36,-.059,.235],z*1.2,.004,0)
    plate(g,0x7652a5,[-.01,.171,-.035,.313,-.005,.408,.03,.473,.009,.358,.016,.245,.046,.177],z,.005,.001)
    plate(g,violet,[.022,.18,-.025,.298,-.018,.35,-.006,.293],z*1.22,.004,0)
    plate(g,gilded,[-.118,.177,-.064,.129,.001,.161,.078,.118,.11,.158,.075,.076,.025,.064,-.061,.09],z,.024,.003)
    plate(g,s.plate,[-.103,.154,-.06,.115,0,.137,.076,.105,.073,.093,.009,.078,-.052,.097],z*1.86,.005,.001)
    jewel(g,silver,0,.125,z*2,.039,.081,.01)
    jewel(g,violet,0,.125,z*2.5,.021,.052,.007)
    jewel(g,white,0,.125,z*2.8,.01,.028,.003)
  }
  bake(g)
  glow(root,s.light,-.014,.32,.014,.28,.47)
  glow(root,s.light,0,.123,.049,.155,.6)
}

function forgeHammer(root,s){
  const g=group(root)
  handle(g,s,.27,-.18)
  drum(g,gilded,.2,.041,.032,.12,8)
  drum(g,s.plate,.202,.043,.04,.085,8)
  for(let i=0;i<3;i++)drum(g,shining(s.light),.18+.026*i,.044,.044,.007,8)
  const head=group(g,0,.363)
  const stone=0x324255
  rod(head,stone,[-.158,0,0],[.158,0,0],.112,.112,8)
  for(const sign of [-1,1]){
    const face=group(head)
    face.rotation.y=sign<0?Math.PI:0
    for(const [x1,x2,w1,w2,c] of [[.102,.129,.121,.132,gilded],[.13,.14,.132,.127,shining(s.light)],
      [.14,.179,.128,.111,s.plate],[.179,.192,.108,.086,stone]]){
      rod(face,c,[x1,0,0],[x2,0,0],w1,w2,8)
    }
    for(const y of [-.064,.064]){
      rod(face,rim,[.038,y,.09],[.1,y,.09],.008)
      rod(face,rim,[.048,y,.09],[.048,y*.48,.104],.008)
    }
    jewel(face,shining(s.light),.074,0,.111,.012,.034,.006)
    jewel(face,shining(s.light),-.074,0,.111,.012,.034,.006)
    crest(face,s,0,0,.112,.091)
  }
  drum(g,gilded,.478,.044,.059,.036,8)
  jewel(g,shining(s.core),0,.508,0,.03,.046,.03)
  bake(g)
  glow(root,s.light,0,.36,.141,.36,.5)
}
function forgeShield(root,s){
  const g=group(root,0,.039,-.086)
  const edge=[0,.284,.104,.198,.204,.21,.215,.071,.184,-.086,.091,-.22,0,-.295,-.091,-.22,-.184,-.086,-.215,.071,-.204,.21,-.104,.198]
  for(const [scale,c,z,depth] of [[1,gilded,0,.041],[.941,s.base,.03,.017],[.904,shining(s.light),.041,.006],
    [.875,s.plate,.051,.009],[.73,s.base,.061,.009]])plate(g,c,edge.map(v=>v*scale),z,depth,.002)
  for(const sign of [-1,1]){
    const p=(color,coords,z)=>plate(g,color,coords.map((v,i)=>i%2?v:v*sign),z,.008,.002)
    p(gilded,[.018,.126,.052,.075,.168,.147,.118,.063,.046,.008,.004,.042],.079)
    p(rim,[.044,.01,.161,.064,.108,-.01,.023,-.053],.077)
    p(gilded,[.038,-.056,.108,-.03,.075,-.11,0,-.213],.076)
    for(const y of [-.034,.108])jewel(g,rim,sign*.162,y,.061,.011,.016,.01)
  }
  crest(g,s,0,.029,.096,.128)
  bake(g)
  glow(root,s.light,0,.065,.044,.43,.45)
  const halo=hoop(root,shining(s.core),.231,.0025,.03)
  halo.rotation.x=0
  return halo
}

function forgeBow(root,s){
  const bow=group(root)
  handle(bow,s,.082,-.082)
  const silk=shining(s.core),jade=shining(s.light)
  const tip=[.134,.551,.195]
  for(const sign of [-1,1]){
    const limb=group(bow)
    if(sign<0)limb.rotation.z=Math.PI
    const joints=[[0,.072,0],[.016,.156,-.034],[.031,.282,-.047],[.044,.395,.01],[.077,.501,.103],tip]
    const widths=[.027,.042,.031,.027,.018,.005]
    for(let i=0;i<joints.length-1;i++){
      const a=joints[i],b=joints[i+1]
      rod(limb,i===0?gilded:s.plate,a,b,widths[i],widths[i+1])
      const offset=(p,w)=>[p[0]-w*.63,p[1],p[2]+w*.74]
      rod(limb,jade,offset(a,widths[i]),offset(b,widths[i+1]),.006,.004)
      rod(limb,rim,[a[0]+widths[i],a[1],a[2]],[b[0]+widths[i+1],b[1],b[2]],.007,.004)
    }
    const feather=group(limb,.024,.159,-.008)
    feather.rotation.y=.42
    plate(feather,gilded,[.02,.013,.12,.212,.098,.093,.069,.04,.111,.056,.044,-.022,.003,-.05],0)
    plate(feather,s.base,[.031,.027,.11,.185,.087,.081,.061,.036,.082,.041,.026,-.022],.012,.006,.001)
    plate(feather,jade,[.025,.024,.1,.157,.071,.079,.059,.039],.018,.003,0)
    crest(limb,s,.019,.144,.009,.058)
    jewel(limb,silk,...tip,.008,.029,.012)
  }
  bake(bow)
  const upper=group(root,...tip), lower=group(root,-tip[0],-tip[1],tip[2])
  glow(root,s.light,.016,.153,.047,.19,.45)
  return [upper,lower]
}
function windArrow(scene,s){
  const arrow=group(scene)
  rod(arrow,shining(s.light),[0,0,0],[0,0,.88],.006,.009)
  rod(arrow,rim,[0,0,.88],[0,0,.96],.013,.006)
  jewel(arrow,shining(s.core),0,0,.939,.031,.03,.093)
  for(let i=0;i<3;i++){
    const vane=group(arrow)
    vane.rotation.z=i*2*Math.PI/3
    rod(vane,shining(s.light),[0,.044,.861],[0,0,.997],.012,.002,4)
    rod(vane,rim,[0,.024,.023],[0,0,.167],.014,.002,4)
  }
  bake(arrow)
  glow(arrow,s.light,0,0,.936,.254,.73)
  return arrow
}
function archery(scene,left,right,s){
  const tips=forgeBow(left.rig,s)
  const strings=tips.map(()=>drum(scene,shining(s.core),0,.0013,.0013,1,5))
  const arrows=[windArrow(scene,s),windArrow(scene,s),windArrow(scene,s)]
  const nock=V(),anchor=V(),shelf=V(),direction=V(),tip=V(),axis=V(0,1,0)
  return (draw,fan)=>{
    left.rig.localToWorld(shelf.set(-.046,.074,0))
    right.rig.localToWorld(anchor.set(-.019,.018,-.017))
    nock.lerpVectors(shelf,anchor,draw)
    tips.forEach((link,i)=>{
      link.getWorldPosition(tip)
      const strand=strings[i]
      strand.position.lerpVectors(tip,nock,.5)
      direction.subVectors(tip,nock)
      strand.scale.y=direction.length()
      strand.quaternion.setFromUnitVectors(axis,direction.normalize())
    })
    for(let i=0;i<arrows.length;i++){
      const arrow=arrows[i]
      arrow.visible=draw>.1&&(!i||fan>.04)
      if(!arrow.visible)continue
      arrow.position.copy(anchor)
      direction.copy(shelf)
      if(i)direction.x+=(i===1?-1:1)*fan*.138
      arrow.lookAt(direction)
      const weight=i?fan:1
      arrow.scale.set(weight,weight,Math.min(draw*1.18,1)*anchor.distanceTo(shelf)*1.18)
    }
  }
}

// A pose is the centre of a clenched hand followed by wrist tilt, twist
// and roll in radians. Every strike includes anticipation and recovery.
function poseBetween(a,b,t){
  const k=T.MathUtils.smoothstep(t,0,1)
  return a.map((v,i)=>v+(b[i]-v)*k)
}
function strike(idle,windup,impact,t){
  if(t<.24)return poseBetween(idle,windup,t/.24)
  if(t<.51)return poseBetween(windup,impact,(t-.24)/.27)
  return poseBetween(impact,idle,(t-.51)/.49)
}
function swordMotion(scene,left,right,s){
  forgeSword(right.rig,s)
  const trail=ribbon(scene,right.rig,[0,.22,0],[0,.9,0],s.light)
  const sigil=group(left.rig,0,.13,-.112)
  const rune=group(sigil)
  hoop(rune,shining(s.light),.08,.002).rotation.x=.28
  hoop(rune,rim,.061,.002).rotation.x=.28
  for(let i=0;i<8;i++){
    const node=group(rune)
    node.rotation.z=i*Math.PI/4
    jewel(node,shining(s.core),0,.079,0,.006,.018,.006)
  }
  bake(rune)
  const spark=jewel(sigil,shining(s.light),0,0,0,.026,.066,.023)
  glow(sigil,s.light,0,0,.024,.24,.84)
  const l=[-.414,-.254,-.63,-.5,.45,-.29]
  const r=[.39,-.244,-.647,-.73,-.35,-.28]
  const high=[.474,.023,-.62,-.29,-.57,-.69]
  const low=[.405,-.329,-.552,-1.26,-.32,.18]
  const cross=[.095,-.265,-.794,-.56,.34,1.18]
  return frame=>{
    const {kind,t,u,power,alternate,stage}=frame
    let rp=r,lp=l
    if(kind==='fire'){
      if(stage===3)rp=strike(r,high,[.268,-.25,-.876,-1.35,-.18,.55],u)
      else rp=alternate?strike(r,high,cross,u):strike(r,cross,high,u)
    }
    if(kind==='q')rp=strike(r,low,[.233,-.018,-.786,-.48,-.27,.51],u)
    if(kind==='w'){
      lp=poseBetween(l,[-.185,-.108,-.77,-.01,.17,-.25],power)
      rp=poseBetween(r,[.314,-.255,-.604,-.16,.14,.91],power)
    }
    if(kind==='e')rp=strike(r,cross,[.352,-.171,-1.057,-1.17,-.17,-.11],u)
    if(kind==='r'){
      rp=strike(r,[.217,.225,-.716,.13,-.24,.34],[.225,-.352,-.907,-1.49,.2,.21],u)
      lp=strike(l,[-.205,.173,-.67,-.15,.06,-.64],[-.279,-.237,-.918,-.91,.34,-.45],u)
    }
    left.place(lp,frame);right.place(rp,frame)
    sigil.position.y=.145+.008*Math.cos(t*3)
    sigil.scale.setScalar(.74+power*(kind==='w'?1.47:.34))
    rune.rotation.z=t*1.86+power*1.4
    spark.rotation.y=t*3.9
    trail(t,kind==='w'?0:power)
  }
}
function hammerMotion(scene,left,right,s){
  forgeHammer(right.rig,s)
  const halo=forgeShield(left.rig,s)
  const trail=ribbon(scene,right.rig,[-.155,.37,0],[.155,.37,0],s.light)
  const l=[-.563,-.211,-.77,-.12,.48,-.2]
  const r=[.424,-.229,-.653,-.42,-.19,-.3]
  const high=[.453,.032,-.62,-.11,-.48,-.53]
  const slam=[.257,-.326,-.851,-1.37,.14,.57]
  return frame=>{
    const {kind,u,power,t}=frame
    let lp=l,rp=r
    if(kind==='fire')rp=strike(r,high,[.187,-.22,-.839,-1.1,.33,.97],u)
    if(kind==='q')rp=strike(r,high,slam,u)
    if(kind==='w'||kind==='e'){
      lp=poseBetween(l,kind==='w'?[-.295,-.065,-.776,-.04,.22,-.06]:[-.247,-.134,-.929,-.33,.22,-.03],power)
      rp=poseBetween(r,[.49,-.287,-.615,-.63,-.43,-.36],power)
    }
    if(kind==='r'){
      lp=strike(l,[-.482,.05,-.8,-.31,.11,-.31],[-.29,-.27,-.971,-.83,.13,-.49],u)
      rp=strike(r,[.303,.16,-.599,.14,-.23,.32],slam,u)
    }
    left.place(lp,frame);right.place(rp,frame)
    halo.visible=['w','e','r'].includes(kind)
    halo.scale.setScalar(1+.44*power)
    trail(t,kind==='fire'||kind==='q'||kind==='r'?power:0)
  }
}
function bladeMotion(scene,left,right,s){
  const trails=[left,right].map(arm=>{
    forgeDagger(arm.rig,s)
    return ribbon(scene,arm.rig,[0,.17,0],[.075,.548,0],s.light)
  })
  const disc=group(left.rig,0,.17,-.109)
  for(let i=0;i<5;i++){
    const fin=group(disc)
    fin.rotation.z=i*Math.PI*2/5
    plate(fin,shining(s.core),[0,.012,-.012,.054,.044,.121,.012,.027],0,.004,0)
  }
  hoop(disc,shining(s.light),.044,.007).rotation.x=0
  bake(disc)
  glow(disc,s.light,0,0,.012,.27)
  return frame=>{
    const {kind,t,u,power,alternate}=frame
    disc.visible=kind==='q'
    disc.rotation.z=t*16
    disc.scale.setScalar(power)
    for(let i=0;i<2;i++){
      const side=i?1:-1
      const idle=[side*.397,-.241,-.598,-.88,-side*.39,-side*.22]
      const high=[side*.482,-.096,-.65,-.55,-side*.41,-side*.32]
      const slash=[side*.081,-.198,-.821,-.64,side*.18,side*1.41]
      const thrust=[side*.211,-.146,-.99,-1.21,-side*.1,side*.57]
      let pose=idle,strength=0
      if(kind==='fire'&&Boolean(i)===alternate){
        pose=strike(idle,high,slash,u)
        strength=power
      }
      if(kind==='q'&&!i)pose=strike(idle,high,thrust,u)
      if(kind==='w'||kind==='e'){
        pose=strike(idle,kind==='w'?high:slash,kind==='w'?slash:thrust,u)
        strength=power
      }
      if(kind==='r'){
        const wave=(u*3+(i?.5:0))%1
        pose=poseBetween(idle,strike(idle,high,slash,wave),Math.min(1,3*power))
        strength=power
      }
      ;(i?right:left).place(pose,frame)
      trails[i](t,strength)
    }
  }
}
function bowMotion(scene,left,right,s){
  const string=archery(scene,left,right,s)
  const l=[-.218,-.191,-.778,-.14,.06,.197]
  const r=[.166,-.151,-.381,-.11,-.54,.07]
  return frame=>{
    const {kind,u,power}=frame
    let lp=l,rp=r,draw=1
    if(kind==='fire'||kind==='q'||kind==='r'){
      const release=kind==='fire'?u:Math.max(0,(u-.32)/.68)
      const kick=Math.sin(Math.PI*Math.min(1,release*1.74))
      if(release>0)draw=release<.18?1-release/.18:T.MathUtils.smoothstep(release,.28,.98)
      lp=poseBetween(l,[-.24,-.164,-.839,-.25,.09,.36],kick)
      rp=poseBetween(r,[.256,-.19,-.346,-.31,-.66,.38],kick)
      if(kind==='r'){
        lp=poseBetween(lp,[-.184,.075,-.838,.17,.14,.45],power)
        rp=poseBetween(rp,[.174,-.164,-.336,-.51,-.64,.32],power)
      }
    }
    if(kind==='w'){
      lp=poseBetween(l,[-.268,-.155,-.815,-.08,.02,.052],power)
      rp=poseBetween(r,[.235,-.131,-.362,-.12,-.23,.27],power)
    }
    if(kind==='e'){
      lp=poseBetween(l,[-.302,-.285,-.644,-.377,.14,1.04],power)
      rp=poseBetween(r,[.19,-.252,-.409,-.15,-.51,.19],power)
    }
    left.place(lp,frame);right.place(rp,frame)
    string(draw,kind==='q'?power:0)
  }
}

export function createHeroRig(role,scene,camera){
  const s=styles[role]
  const left=arm(scene,s,-1,role==='knight'),right=arm(scene,s,1)
  const motions={knight:swordMotion,guardian:hammerMotion,archer:bowMotion,rogue:bladeMotion}
  const animate=motions[role](scene,left,right,s)
  const durations={fire:s.period,q:.53,w:.62,e:.396,r:1.04}
  let kind='',age=0,alternate=false,stage=0
  return {scene,camera,
    reset(){
      kind='';age=0;alternate=false;stage=0
    },
    trigger(key,data={}){
      if(!durations[key])return
      if(key==='fire'){
        if(kind&&kind!=='fire'&&age<durations[kind]*.74)return
        alternate=!alternate
        stage=data.stage??(stage%3+1)
      }
      kind=key
      age=0
    },
    update(t,dt,aspect,step,motion,swayX,swayY){
      if(camera.aspect!==aspect){
        camera.aspect=aspect
        camera.updateProjectionMatrix()
      }
      age+=dt
      if(kind&&age>=durations[kind])kind=''
      const u=kind?age/durations[kind]:0
      const power=Math.sin(Math.PI*u)
      const dx=.009*Math.sin(step)*motion+swayX
      const dy=.004*Math.sin(t*2.32)+.009*Math.cos(2*step)*motion+swayY
      animate({t,u,power,kind,alternate,stage,dx,dy,fit:Math.min(1,aspect/1.65)})
    }
  }
}
