import * as T from 'three'
import {group,paint,bake,drum,rod,ball,hoop,jewel,glow} from './shapes.js'
import {createHeroRig} from './hands-heroes.js'

const gold=0xe0a350,hi=0xffde8f,deep=0x131d3b,lapis=0x22498a,leather=0x121832
const aqua=paint(0x44f4ff,false),white=paint(0xd9ffff,false)

function forearm(g,a,b){
  const p=t=>a.map((v,i)=>v+(b[i]-v)*t)
  rod(g,deep,a,b,.092,.044,12)
  for(const [start,end,w,w2,m] of [[.02,.47,.091,.076,lapis],[.47,.52,.076,.08,gold],[.5,.78,.079,.053,lapis],[.57,.62,.075,.07,hi],[.66,.68,.067,.065,aqua],[.78,.855,.057,.047,gold],[.85,1,.046,.041,leather]])rod(g,m,p(start),p(end),w,w2,12)
}
function glove(parent){
  const g=group(parent)
  forearm(g,[-.19,-.19,.32],[-.038,-.021,.04])
  ball(g,leather,0,0,0,.079,.038,.075).rotation.z=.27
  ball(g,deep,-.028,-.009,.012,.061,.04,.072)
  // Four curled fingers fan out towards the crystal. Joints share their endpoints.
  for(let i=0;i<4;i++){
    const u=i-1.5, l=[.089,.116,.11,.088][i], w=.0145-Math.abs(u)*.001
    const a=[.026,.002,u*.03-.006],b=[.03+l*.45,.021,u*.042-.014]
    const c=[.034+l*.78,.047,u*.05-.02],d=[.031+l*.85,.082-.009*Math.abs(u),u*.05-.024]
    rod(g,leather,a,b,w*1.3,w)
    rod(g,gold,b,c,w*1.16,w*.88)
    rod(g,leather,c,d,w*.97,w*.43)
    ball(g,deep,...b,w*1.11)
    ball(g,hi,...c,w*.96)
    ball(g,leather,...d,w*.46)
  }
  rod(g,leather,[-.029,0,.005],[-.066,.037,-.043],.032,.021)
  rod(g,gold,[-.066,.037,-.043],[-.068,.066,-.054],.023,.017)
  rod(g,deep,[-.068,.066,-.054],[-.046,.1,-.071],.017,.008)
  jewel(g,hi,-.013,.001,.071,.036,.033,.008)
  jewel(g,aqua,-.013,.001,.079,.022,.022,.005)
  return bake(g)
}
function crystal(g,h){
  const b=group(g)
  drum(b,0x8effff,h*.51,0,h*.44,h*1.02,5)
  drum(b,0x1d9fea,-h*.49,h*.44,0,h*.98,5)
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5,x=Math.sin(a)*h*.44,z=Math.cos(a)*h*.44
    rod(b,i%2?aqua:white,[0,h,0],[x,0,z],h*.014,h*.013,4)
    rod(b,i%2?aqua:white,[x,0,z],[0,-h,0],h*.014,h*.006,4)
    jewel(b,aqua,x*1.7,(i%2-.5)*h,z*1.7,h*.057,h*.135,h*.047)
  }
  return bake(b)
}
function scepter(parent){
  const g=group(parent)
  drum(g,deep,-.17,.022,.029,.55)
  for(let i=0;i<12;i++)drum(g,i%3===0?gold:lapis,-.43+i*.023,.027,.03,.021)
  for(const [y,w,w2,h,m] of [[-.125,.03,.025,.041,gold],[-.1,.031,.03,.008,aqua],[-.048,.026,.032,.089,lapis],[0,.038,.026,.05,hi],[.04,.028,.037,.04,deep],[.06,.038,.036,.009,gold],[.07,.028,.037,.011,aqua],[.092,.02,.032,.032,gold]])drum(g,m,y,w,w2,h,10)
  for(let i=0;i<5;i++){
    const fin=group(g)
    fin.rotation.y=i*Math.PI*.4
    jewel(fin,hi,0,.032,.034,.012,.084,.009)
    jewel(fin,aqua,0,.034,.041,.007,.042,.007)
  }
  // Split winged crown, with faceted metal crests along either side.
  for(const s of [-1,1]){
    rod(g,gold,[0,.076,0],[s*.069,.12,0],.026,.021,5)
    rod(g,lapis,[s*.069,.12,0],[s*.114,.215,0],.022,.018,5)
    rod(g,hi,[s*.074,.119,.019],[s*.116,.213,.014],.006,.005,5)
    rod(g,gold,[s*.112,.202,0],[s*.085,.314,0],.02,.0001,5)
    rod(g,deep,[s*.104,.185,0],[s*.156,.272,0],.017,.0001,5)
    rod(g,hi,[s*.099,.167,.015],[s*.156,.272,0],.009,.0001,5)
    jewel(g,gold,s*.111,.198,.014,.018,.041,.01)
    jewel(g,aqua,s*.111,.198,.024,.012,.021,.008)
  }
  hoop(g,gold,.091,.005,.209).rotation.x=.07
  hoop(g,aqua,.084,.0017,.209).rotation.x=.07
  forearm(g,[.145,-.499,.284],[.037,-.25,.037])
  ball(g,leather,.034,-.238,.014,.054,.067,.057)
  for(let i=0;i<4;i++){
    let y=-.196-i*.027
    ball(g,leather,-.009,y,.022,.038,.016,.024)
    ball(g,lapis,-.024,y,.031,.024,.013,.015)
    rod(g,gold,[-.029,y-.01,.044],[-.029,y+.009,.044],.006)
  }
  rod(g,deep,[.034,-.234,.05],[-.038,-.19,.055],.019,.013)
  rod(g,gold,[-.036,-.193,.055],[-.044,-.188,.033],.015,.013)
  bake(g)
}
export function createHands(role='mage'){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.01,4)
  scene.add(new T.HemisphereLight(0xedffff,0x888ac4,1.64))
  const sun=new T.DirectionalLight(0xffebcc,2.2)
  sun.position.set(-3,4,2)
  scene.add(sun)
  const rim=new T.DirectionalLight(0x58cbff,3.3)
  rim.position.set(2,4,-5)
  scene.add(rim)
  if(role!=='mage')return createHeroRig(role,scene,camera)
  const left=group(scene), right=group(scene)
  glove(left)
  const spell=group(left,.027,.186,-.042), shard=crystal(spell,.074)
  const orbit=group(spell)
  hoop(orbit,hi,.088,.0025).rotation.z=-.38
  hoop(orbit,aqua,.096,.001).rotation.z=.34
  for(let i=0;i<6;i++){
    const u=group(orbit)
    u.rotation.y=i*Math.PI/3
    jewel(u,white,0,.006,.088,.004,.009,.004)
  }
  bake(orbit)
  glow(spell,0x00caff,0,0,.02,.34,.62)
  glow(left,0x0bbfff,.02,.043,0,.22,.6)
  scepter(right)
  const heart=group(right,0,.209,0)
  const focus=crystal(heart,.064)
  const wheel=hoop(heart,hi,.086,.0024)
  const light=glow(heart,0x00ccff,0,0,.03,.43,.62)
  const pulse=glow(heart,0x7afaff,0,0,.076,.23,.4)
  let recoil=0,lift=0,cast=0,dip=0
  return {scene,camera,reset(){recoil=lift=cast=dip=0},trigger(kind){
    if(kind==='fire'||kind==='q'){recoil=kind==='q'?1.5:.82}
    if(kind==='w'||kind==='r'||kind==='q')cast=1
    if(kind==='r')lift=1
    if(kind==='e')dip=1
  }, update(t,dt,aspect,step,motion,swayX,swayY){
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix()}
    const scale=Math.min(1,aspect/1.65)
    const drift=Math.sin(t*2.4)*.005, stride=Math.cos(step*2)*.011*motion
    const dx=Math.sin(step)*.014*motion+swayX,dy=drift+stride+swayY
    const thrust=Math.sin(Math.PI*cast), raise=Math.sin(Math.PI*lift)
    left.position.set(-.462*scale-dx+thrust*.092,-.32+dy+.092*thrust-.08*dip,-.666-thrust*.18)
    left.rotation.set(.1+thrust*.44,.09,-.05+.15*thrust)
    spell.position.y=.182+Math.sin(t*3.3)*.009
    spell.scale.setScalar(1+thrust*.57)
    shard.rotation.y=t*1.42
    orbit.rotation.set(.34,t*1.86,.23)
    right.position.set(.498*scale+dx-.046*recoil-.064*raise,-.071-dy+raise*.138-.14*dip,-.72+recoil*.036)
    right.rotation.set(-.3-.56*recoil+.18*raise,.02,-.24-.018*Math.sin(t*2)+.16*recoil)
    focus.rotation.y=-t*1.3
    wheel.rotation.set(.3,t*2,.44)
    light.material.opacity=.62+recoil*.31
    pulse.material.opacity=.3+.7*recoil+.14*Math.sin(t*6)
    recoil*=Math.exp(-dt*13)
    lift=Math.max(0,lift-dt*1.4)
    cast=Math.max(0,cast-dt*2.35)
    dip*=Math.exp(-dt*7)
  }}
}
