import {Vector3} from 'three'
import {roster,drawPortrait,castKey,movementTip,spellKeys} from './roster.js'
import {skillIcons} from './emblems.js'
export const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const TAU=Math.PI*2, cyan='#65eeff', crimson='#ff7088',warm='#ffe09e',white='#f4fcff',ink='#031224'
const clamp=(a,b,c)=>Math.min(c,Math.max(b,a))
const color=t=>t?crimson:cyan
const actions=['fire',...spellKeys]
export function createHUD(canvas,cfg){
  const ctx=canvas.getContext('2d'),pt=new Vector3()
  let ult=0,chain=0,combo='',comboCount=0
  let w,h,scale,ratio,feed=[],numbers=[],pulse=0,hit=0,frag=0,notice='',life=0,noticeColor=white,angle=0
  const resize=()=>{
    ratio=Math.min(2,devicePixelRatio)
    scale=Math.max(.62,Math.min(innerWidth/1366,innerHeight/768)*.96+.04)
    w=innerWidth/scale;h=innerHeight/scale
    canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio
    ctx.setTransform(ratio*scale,0,0,ratio*scale,0,0)
  }
  const box=(x,y,dx,dy,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,dx,dy)}
  function line(x,y,x2,y2,col,size=1){
    ctx.strokeStyle=col;ctx.lineWidth=size;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()
  }
  function circle(x,y,r,col,l=0){
    ctx.beginPath();ctx.arc(x,y,r,0,TAU)
    if(l){ctx.strokeStyle=col;ctx.lineWidth=l;ctx.stroke()}
    else{ctx.fillStyle=col;ctx.fill()}
  }
  function poly(arr,col,stroke){
    ctx.beginPath()
    for(let i=0;i<arr.length;i+=2)ctx.lineTo(arr[i],arr[i+1])
    ctx.closePath();ctx.fillStyle=col;ctx.fill()
    if(stroke){ctx.lineWidth=1;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  const diamond=(x,y,r,col,stroke)=>poly([x-r,y,x,y-r,x+r,y,x,y+r],col,stroke)
  function label(s,x,y,size=14,col=white,align='center',weight=600,outline=0){
    ctx.font=weight+' '+size+'px "Microsoft YaHei UI",sans-serif'
    ctx.textAlign=align;ctx.textBaseline='middle'
    if(outline){ctx.lineWidth=outline;ctx.lineJoin='round';ctx.strokeStyle='#001024ce';ctx.strokeText(s,x,y)}
    ctx.fillStyle=col;ctx.fillText(s,x,y)
  }
  function fade(x,y,dx,dy,base='#021021e6'){
    const g=ctx.createLinearGradient(x,y,x+dx,y)
    g.addColorStop(0,'#03163200');g.addColorStop(.22,base);g.addColorStop(.78,base);g.addColorStop(1,'#03163200')
    box(x,y,dx,dy,g)
  }
  function tell(s,col=warm,d=1.95){
    life=d;notice=s;noticeColor=col
  }
  function event(e,p){
    const {type,dst,src,kind}=e
    if(type==='objective'){
      const ally=e.team===0
      if(kind==='awake')tell('晶核降临　·　进入光环争夺',warm)
      if(kind==='claim')tell(ally?'已夺取晶核　·　随光环推进':'敌方夺取晶核　·　进圈拦截',color(e.team))
      if(kind==='breach')tell(ally?'晶核破防　·　集火建筑':'我方防线受损　·　回防',color(e.team))
      if(kind==='expired')tell('晶核消散',warm)
    }
    if(type==='echo'&&kind==='begin')tell('时光分身　·　重演前四秒','#d1bbff',1.16)
    if(type==='wind'&&kind==='impact'&&e.amount)tell('俯冲击飞　× '+e.amount,warm,1.25)
    if(type==='cast'&&kind==='r'&&cfg.cinema)ult=1.15
    if(type==='combo'&&src===p){
      comboCount=chain>.52&&e.text===combo?comboCount+1:1
      combo=e.text
      chain=1.08
    }
    if(type==='death'&&dst===p)ult=chain=0
    if(type==='hit'&&src===p){
      hit=.145
      const previous=numbers.find(n=>n.dst===dst)
      if(previous){
        previous.amount+=e.amount
        previous.life=.56
        previous.x=e.x;previous.y=e.y;previous.z=e.z
        if(kind==='q')previous.kind='q'
      }else numbers.push({...e,life:.56})
    }
    if(type==='hit'&&dst===p){
      pulse=Math.min(1,pulse+.32+e.amount*.002)
      angle=Math.atan2(src.x-p.x,p.z-src.z)
    }
    if(type==='level'&&dst===p)tell('等级提升   ·   '+p.level+' 级',warm,1.3)
    if(type==='heal'&&dst===p)tell('生命回复   +'+Math.round(e.amount),'#87ffab',1.5)
    if(type==='death'&&(dst.hero||dst.structure)){
      feed.unshift({from:src.name,to:dst.name,team:src.team,life:4.4})
      if(feed.length>4)feed.pop()
      if(dst.structure)tell((dst.team?'敌方':'我方')+dst.name+'已摧毁',color(src.team))
      else if(src===p){frag=.37;tell('击败   ·   '+dst.name,warm)}
    }
    if(type==='cast'&&kind==='e')pulse=0
  }
  function reset(){numbers=[];feed=[];pulse=hit=frag=life=ult=chain=comboCount=0}
  function portrait(p){
    const y=h-61
    poly([19,y-33,280,y-33,301,y-11,301,y+31,19,y+31],'#051428da','#baab82')
    const hero=roster[p.role]
    label(hero.name,108,y-19,15,hero.theme,'left')
    label('Lv. '+p.level,278,y-19,13,white,'right')
    box(102,y-6,186,18,'#020a17')
    const hp=ctx.createLinearGradient(0,y-5,0,y+10)
    hp.addColorStop(0,'#75ffc8');hp.addColorStop(.31,'#14d4b4');hp.addColorStop(1,'#06877e')
    const n=182*clamp(p.hp/p.maxHp,0,1)
    box(104,y-4,n,14,p.hp/p.maxHp>.26?hp:'#e44151')
    for(let i=1;i<10;i++)box(104+18.2*i,y-4,1,14,'#0111216b')
    label(Math.ceil(p.hp)+' / '+p.maxHp,194,y+3,12,white,'center',700,2.4)
    box(104,y+18,182,4,'#172956')
    box(104,y+18,182*clamp(p.xp/p.nextXp,0,1),4,'#88b9ff')
    if(p.shield>0){
      box(104,y-11,182*Math.min(1,p.shield/(p.role==='guardian'?460:320)),4,hero.theme)
      label('+'+p.shield,207,y-20,13,cyan)
    }
    if(!p.dead&&p.buff>0){
      const k=p.role==='knight'?1.6:p.role==='rogue'?3:4
      box(27,y-81,136,26,'#031225cc')
      box(27,y-58,136*p.buff/k,3,hero.theme)
      label(hero.buff+'   '+p.buff.toFixed(1)+' 秒',95,y-69,14,hero.theme)
    }
    circle(60,y,45,ink);circle(60,y,44,warm,1.5);circle(60,y,39,hero.theme,1.6)
    ctx.save()
    circle(60,y,37,ink);ctx.clip()
    drawPortrait(ctx,p.role,23,y-37,74)
    ctx.restore()
    diamond(60,y+39,6,warm,ink)
  }
  function skills(p,cds){
    const icons=skillIcons(p.role),hero=roster[p.role]
    fade(w*.5-248,h-110,496,110,'#021123bc')
    actions.forEach((k,i)=>{
      const key=i?castKey(k):'左键'
      const name=i?hero.skills[i-1][0]:hero.primary
      const x=w/2+(i-2)*76,y=h-66,cd=p.cd[k],r=27
      ctx.save()
      ctx.translate(x,y)
      const edge=i===4?warm:hero.theme
      const pts=[-r-3,-r+4,-r+4,-r-3,r-4,-r-3,r+3,-r+4,r+3,r-4,r-4,r+3,-r+4,r+3,-r-3,r-4]
      poly(pts,ink,cd>0&&k!=='fire'?'#637287':edge)
      ctx.drawImage(icons[i],-r,-r,2*r,2*r)
      if(cd>.001){
        ctx.fillStyle=k==='fire'?'#12213e44':'#020b20ce'
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,41,-Math.PI*.5,TAU*Math.min(1,cd/cds[k])-Math.PI*.5);ctx.closePath()
        ctx.save();ctx.clip();box(-r,-r,r*2,r*2,ctx.fillStyle);ctx.restore()
        if(k!=='fire')label(cd>1?Math.ceil(cd):cd.toFixed(1),0,-2,22,white,'center',700,3)
      }
      const len=key.length===2?20:13
      poly([-len-3,24,-len,19,len,19,len+3,24,len,37,-len,37],ink,i===4?warm:'#9cbacc')
      label(key,0,28,key.length===2?11:13,white)
      label(name,0,51,12,i===4?warm:white,'center',500,2)
      if(i===0&&p.role==='knight'&&p.chainTime>0){
        for(let j=0;j<3;j++)diamond((j-1)*13,-31,4,j<p.stage?hero.theme:ink,hero.theme)
      }
      ctx.restore()
    })
  }
  function top(g,p){
    ctx.save();ctx.translate(w/2,0)
    poly([-217,-2,-191,32,-46,32,-31,45,31,45,46,32,191,32,217,-2],'#041226eb','#c0a579')
    for(const team of [0,1]){
      const k=team?1:-1
      line(46*k,33,182*k,33,color(team),2)
      label(team?'赤曜':'北辰',k*144,16,14,color(team))
      label(g.score[team],k*68,17,23,color(team))
      for(const [i,t] of g.structures.filter(a=>a.team===team&&a.role==='tower').entries())diamond(k*(98+i*12),17,4.2,t.dead?'#414e65':color(team))
    }
    poly([-47,-1,47,-1,36,36,0,47,-36,36],'#041325','#cab894')
    label(clock(g.time),0,19,16,white)
    ctx.restore()
    // Horizontal tactical map. Home on the left, enemy core on the right.
    const x=26,y=46
    poly([16,15,244,15,255,26,255,75,27,75,16,64],'#00132bd4','#91bcca88')
    box(x,y-19,220,38,'#719aca23')
    for(const f of [-1,1])line(x,y+f*19,x+220,y+f*19,'#89b5db66')
    line(x+110,y-19,x+110,y+19,'#bcecff40')
    for(const u of g.units){
      if(u.dead||u===p)continue
      const a=x+110-u.z*1.82,b=y+u.x*1.73,c=color(u.team)
      if(u.structure)diamond(a,b,u.role==='core'?7:5,c,ink)
      else if(u.hero)circle(a,b,4.1,c)
      else box(a-1,b-1,2.5,2.5,c)
    }
    for(const r of g.relics)if(!r.cd){
      const a=x+110-r.z*1.82,b=y+r.x*1.73
      box(a-3,b-1,6,2,'#69ff93');box(a-1,b-3,2,6,'#69ff93')
    }
    if(!p.dead){
      ctx.save()
      ctx.translate(x+110-p.z*1.82,y+p.x*1.73);ctx.rotate(-p.yaw)
      poly([-6,-6,10,0,-6,6,-3,0],warm,ink)
      ctx.restore()
    }
    const target=g.structures.find(u=>u.team===1&&!u.dead)
    if(target){
      const distance=Math.round(Math.hypot(p.z-target.z,p.x-target.x))
      label('◆  '+(target.role==='core'?'摧毁敌方星核':'推进至敌方'+(Math.abs(target.z)<25?'外塔':'内塔'))+'   '+distance+' m',22,94,14,warm,'left',600,3)
    }
    fade(w-261,13,285,34,'#041225bc')
    label('击杀  '+p.kills+'    阵亡  '+p.deaths+'    助攻  '+p.assists,w-24,30,14,white,'right',600,2)
    label('TAB  战绩      ESC  暂停',w-24,h-30,13,'#e5f4ff','right',500,3)
    feed.forEach((a,i)=>{
      ctx.globalAlpha=clamp(a.life*2,0,1)
      const y=70+i*29
      fade(w-223,y-13,225,26)
      label(a.from,w-136,y,13,color(a.team),'right')
      label('✦',w-112,y,13,warm)
      label(a.to,w-90,y,13,color(1-a.team),'left')
      ctx.globalAlpha=1
    })
  }
  function riftOverlay(g,p,currentCamera){
    const {siege,echo,wind}=g
    const cx=w/2
    const {phase,team,count,blocked}=siege
    const timer=Math.ceil(siege.timer)+'s'
    let message='桥心晶核　'+timer
    let tint=warm
    if(phase==='capture'){
      tint=siege.charge>0?cyan:siege.charge<0?crimson:warm
      message=(blocked?'双方僵持':'争夺晶核')+'　'+Math.floor(Math.abs(siege.charge)*100)+'%'
    }else if(phase==='escort'){
      tint=color(team)
      const action=team===0?(blocked?'遭到拦截':count[0]?'护送中':'等待护送'):(blocked?'拦截中':'拦截敌方')
      message=action+'　'+Math.ceil(Math.abs(siege.routeEnd-siege.z))+' m　'+timer
    }else if(phase==='breach'){
      tint=color(team)
      message=(team===0?'敌方':'我方')+(siege.target?.name||'建筑')+'破防　'+timer
    }
    fade(cx-184,49,368,36,'#011329d9')
    label(message,cx,65,15,tint,'center',600,2)
    if(phase==='escort'||phase==='capture'){
      label(count[0]+' 人',cx-117,65,12,cyan)
      label(count[1]+' 人',cx+117,65,12,crimson)
      const progress=phase==='capture'?Math.abs(siege.charge):Math.abs(siege.z/siege.routeEnd)
      box(cx-132,81,264,3,'#041128cd')
      box(cx-132,81,264*progress,3,tint)
      diamond(136-siege.z*1.82,46,7.5,tint,ink)
      diamond(136-siege.z*1.82,46,3,ink)
    }
    if(p.dead)return
    const flying=wind.flying
    if(flying&&cfg.cinema){
      ctx.save()
      ctx.translate(cx,h*.5)
      const speed=wind.drop?1:Math.min(1,Math.abs(p.vy)/16)
      ctx.globalAlpha=.08+speed*.26
      for(let i=0;i<42;i++){
        const angle=i*TAU/42
        const x=Math.cos(angle)*cx,z=Math.sin(angle)*h*.5
        const f=(g.time*1.6+i*.618)%1
        const d=.82+.71*f
        const span=.055+speed*.18
        line(x*d,z*d,x*(d+span),z*(d+span),i%2?cyan:white,1.2)
      }
      ctx.restore()
    }
    if(flying||(!wind.used&&wind.age>=3&&wind.age<16)){
      const x=136-wind.z*1.82,y=46+wind.x*1.73
      circle(x,y,5,warm,1.6)
      let hint='风眼蓄力　'+Math.ceil(6-wind.age)+'s'
      if(wind.active){
        const distance=Math.round(Math.hypot(wind.x-p.x,wind.z-p.z))
        hint=wind.near?'空格　借风升空':'风眼　'+distance+' m　·　'+Math.ceil(16-wind.age)+'s'
      }
      if(flying)hint=wind.drop?'俯冲中':'瞄准落点　·　空格俯冲'
      if(flying||wind.near&&wind.active){
        fade(cx-172,h*.5+87,344,34)
        label(hint,cx,h*.5+104,16,warm)
      }else if(pt.set(wind.x,2.2,wind.z).project(currentCamera).z<1&&pt.z>0){
        const mx=clamp((pt.x+1)*cx,102,w-102)
        const my=clamp((1-pt.y)*h/2,165,h-183)
        label(hint,mx,my,14,warm,'center',700,3)
        poly([mx-5,my+13,mx+5,my+13,mx,my+19],warm,ink)
      }else label(hint,22,119,14,warm,'left',600,3)
    }
    const active=echo.remaining>0
    const charging=echo.recorded<echo.duration
    const ready=!echo.cooldown&&!charging
    const violet=ready||active?'#cebcff':'#abbbd6'
    const status=active?'重演 '+echo.remaining.toFixed(1)+'s':echo.cooldown?'冷却 '+Math.ceil(echo.cooldown)+'s':charging?'记录 '+echo.recorded.toFixed(1)+'s':'时光分身'
    const ratio=active?echo.remaining/echo.duration:echo.cooldown?1-echo.cooldown/22:echo.recorded/echo.duration
    const x=w-153,y=h-82
    fade(x-52,y-29,200,62)
    circle(x,y,24,ink)
    circle(x,y,23,'#5e6890',2)
    ctx.strokeStyle=violet;ctx.lineWidth=2.5
    ctx.beginPath();ctx.arc(x,y,23,-TAU/4,TAU*(ratio-.25));ctx.stroke()
    for(let i=0;i<4;i++)diamond(x+23*Math.cos(i*TAU/4),y+23*Math.sin(i*TAU/4),3,violet,ink)
    label('T',x,y,20,white)
    label(status,x+35,y-7,14,violet,'left',600,2)
    label(active?'跟上分身进攻':ready?'重演前 4 秒':'时光分身',x+35,y+12,12,white,'left',500,2)
  }
  // Keep the centre and all controls live throughout the ultimate cut-in.
  function ultimateCut(role){
    const art=document.getElementById(role==='mage'?'art':'art-'+role)
    if(!art.naturalWidth)return
    const hero=roster[role],t=1.15-ult,c=hero.theme
    const slide=1-(1-clamp(t/.16,0,1))**3,exit=clamp((t-.83)/.32,0,1)**2
    const size=Math.min(w*.325,458),k=size/458
    ctx.save()
    ctx.translate((slide-1-exit)*size,h*.35)
    ctx.scale(k,k)
    ctx.globalAlpha=1-exit
    const edge=[-8,-56,458,-119,355,46,-8,106]
    poly(edge,hero.depth,c)
    ctx.save()
    ctx.clip()
    const [u,v,span]=hero.face
    const width=span*art.naturalHeight*1.73
    ctx.drawImage(art,0,0,art.naturalWidth,art.naturalHeight,
      202-u*art.naturalWidth*464/width,-26-v*art.naturalHeight*464/width,
      art.naturalWidth*464/width,art.naturalHeight*464/width)
    const grad=ctx.createLinearGradient(0,-15,18,91)
    grad.addColorStop(0,'#02091900');grad.addColorStop(1,'#020719fa')
    box(0,-120,460,258,grad)
    if(t<.25)box(0,-120,460,258,c+Math.floor(187*(1-t/.25)).toString(16).padStart(2,'0'))
    for(let i=0;i<22;i++){
      const x=(i*113+t*(1160+i*39))%621-116,y=i*61%203-80-x*.157
      line(x,y,x+114,y-18,i%2?c+'88':'#ffffff6e',i%4?.65:1.45)
    }
    ctx.restore()
    ctx.shadowColor=c;ctx.shadowBlur=9
    line(0,-56,456,-119,c,2)
    line(0,104,390,40,c,3)
    line(359,45,464,-123,white,2)
    ctx.translate(30-12*t,72)
    ctx.rotate(-.15)
    ctx.shadowColor=ink;ctx.shadowBlur=6
    ctx.font='italic bold 36px KaiTi,serif'
    ctx.textAlign='left';ctx.textBaseline='bottom';ctx.fillStyle=white
    ctx.fillText(hero.skills[3][0],0,0)
    label('R   /   '+hero.name,174,-15,15,c,'left',700,3)
    ctx.restore()
  }
  function draw(g,cam,dt,yaw,pitch,dash,locked){
    ctx.clearRect(0,0,w,h)
    const p=g.player,hero=roster[p.role],cx=w/2,cy=h/2,aim=p.dead?null:g.aim(yaw,pitch,p.range)
    pulse=Math.max(0,pulse-dt*1.47)
    frag-=dt;hit-=dt;life-=dt;chain-=dt;ult-=dt
    feed=feed.filter(o=>(o.life-=dt)>0)
    const shadow=ctx.createLinearGradient(0,h-172,0,h)
    shadow.addColorStop(0,'#04142a00');shadow.addColorStop(1,'#030e22ad')
    box(0,h-172,w,172,shadow)
    if(!p.dead&&(pulse>0||p.shield>0||p.hp<p.maxHp*.27||dash>.05)){
      const hurt=pulse>0||p.hp<p.maxHp*.27
      const v=ctx.createRadialGradient(cx,cy,h*.33,cx,cy,Math.hypot(cx,cy))
      v.addColorStop(0,'#00000000')
      v.addColorStop(1,hurt?'#fc1834':'#09cfff')
      ctx.globalAlpha=Math.max(pulse,.38,dash*.8)
      box(0,0,w,h,v)
      ctx.globalAlpha=1
      if(pulse>0){
        ctx.save()
        ctx.translate(cx,cy);ctx.rotate(angle+yaw);ctx.globalAlpha=Math.min(1,pulse*2.4)
        poly([-29,-61,0,-72,29,-61,0,-65],crimson)
        ctx.restore()
      }
    }
    function project(x,y,z){
      pt.set(x,y,z).project(cam)
      return pt.z>0&&pt.z<1&&Math.abs(pt.x)<1.05&&Math.abs(pt.y)<1.05
    }
    const labels=[]
    const visible=g.units.filter(u=>!u.dead&&u!==p)
    const priority=u=>u===aim?-1:u.hero?(u.team?0:1):u.structure?2:3
    visible.sort((a,b)=>priority(a)-priority(b))
    for(const u of visible){
      if(u.dead||u===p)continue
      const dist=Math.hypot(cam.position.x-u.x,cam.position.z-u.z),focus=u===aim
      if(dist<.7||dist>(u.structure?50:u.hero?32:15)&&!focus)continue
      if(u.structure&&(!focus&&u.locked||!u.team&&dist<10&&u.hp>=u.maxHp))continue
      if(!u.hero&&!u.structure&&!focus&&u.hp===u.maxHp&&!u.mark&&!u.stun)continue
      if(!project(u.x,u.y+u.height+.16,u.z))continue
      const x=(1+pt.x)*cx
      let y=(1-pt.y)*cy
      const wide=u.structure?116:u.hero?clamp(103-dist*2,46,94):37,thick=u.hero||u.structure?6:4
      const titled=u.hero||u.structure
      const overlap=()=>labels.some(q=>Math.abs(x-q[0])<(wide+q[2])/2+5&&y+thick+4>q[1]-q[3]&&y-(titled?20:3)<q[1]+10)
      let shift=0
      while(overlap()&&shift<(titled?3:0)){y-=29;shift++}
      if(overlap())continue
      if(y<57&&!focus)continue
      labels.push([x,y,wide,titled?20:3])
      const l=x-wide/2
      box(l-2,y-2,wide+4,thick+4,focus?warm:'#000e1c')
      box(l,y,wide,thick,'#21314a')
      box(l,y,wide*clamp(u.hp/u.maxHp,0,1),thick,color(u.team))
      if(u.shield>0)box(l,y-3,wide*Math.min(1,u.shield/u.maxHp),2,white)
      if(u.mark>0){
        const mx=l-10
        diamond(mx,y+2,7,ink,hero.theme)
        diamond(mx,y+2,3.2,hero.theme)
        box(l,y+thick+2,wide*Math.min(1,u.mark/(['archer','rogue'].includes(p.role)?4:3)),2,hero.theme)
      }
      if(u.stun>0)label('✦',x+wide/2+10,y+2,17,warm,'center',700,3)
      if(u.hero||u.structure){
        const name=u.structure?(u.locked?'保护中':u.fortified?'减伤 · '+u.name:u.name):u.name
        label(name,x,y-10,12,white,'center',600,3)
      }
    }
    const occupied=[]
    numbers.sort((a,b)=>Number(b.dst.hero)-Number(a.dst.hero)||b.amount-a.amount)
    numbers=numbers.filter(e=>{
      e.life-=dt
      if(e.life<=0)return false
      if(occupied.length<6&&project(e.x,e.y+.35,e.z)){
        const heavy=e.kind==='q'||e.kind==='slam',px=cx*(pt.x+1),py=cy*(1-pt.y)
        const y=py-(1-e.life/.56)*35
        const dir=px>cx?1:-1
        let x=px+dir*(Math.abs(px-cx)<45?46:18)
        for(let i=0;i<2;i++){
          if(occupied.some(a=>Math.abs(a.x-x)<43&&Math.abs(a.y-y)<22))x+=dir*43
        }
        if(occupied.some(a=>Math.abs(a.x-x)<43&&Math.abs(a.y-y)<22))return true
        occupied.push({x,y})
        ctx.globalAlpha=Math.min(1,e.life*4)
        label(Math.round(e.amount),x,y,heavy?21:16,heavy?warm:e.kind==='echo'?'#d8baff':white,'center',800,3)
        ctx.globalAlpha=1
      }
      return true
    })
    if(!p.dead){
      const col=frag>0?warm:aim?'#ff908e':white
      const r=6+3*p.cd.fire/g.cooldowns.fire
      for(let i=0;i<4;i++){
        ctx.save()
        ctx.translate(cx,cy);ctx.rotate(i*Math.PI/2)
        line(0,r,0,r+6,ink,4);line(0,r,0,r+6,col,2)
        if(hit>0||frag>0){ctx.rotate(Math.PI*.25);line(0,9,0,frag>0?23:16,frag>0?warm:white,2.5)}
        ctx.restore()
      }
      circle(cx,cy,2.3,ink);circle(cx,cy,1.5,col)
      if(aim?.structure){
        const title=aim.locked?'先摧毁前一座塔':aim.fortified?'建筑减伤 90%  ·  等待兵线':aim.name+'   '+Math.ceil(aim.hp)+' / '+aim.maxHp
        label(title,cx,cy+47,14,warm,'center',600,3)
      }
      if(g.structures.some(t=>t.target===p&&!t.dead))label('守望塔已锁定你',cx,cy-113,18,'#ffadac','center',700,4)
      if(p.stun>0)label('眩晕',cx,cy+76,14,warm,'center',600,3)
      else if(p.slow>0)label('减速',cx,cy+76,14,'#b4eaff','center',600,3)
      if(chain>0){
        const y=cy-73+Math.max(0,chain-.81)*36
        ctx.globalAlpha=clamp(chain*4,0,1)
        fade(cx-107,y-16,214,32)
        label(combo+(comboCount>1?'  ×'+comboCount:''),cx,y,17,hero.theme)
        ctx.globalAlpha=1
      }
      if(g.time<8.2&&life<=0&&!p.points&&!g.wind?.flying&&!(g.wind?.near&&g.wind.active)){
        const keys=hero.combo.map(k=>castKey(k.toLowerCase()))
        const tip=g.time<3.7?movementTip:g.time<6.3?'推荐连招　'+keys.join('  ›  '):g.wind?'风眼内按空格升空，再按空格俯冲':'护送小兵摧毁两座塔，再击碎敌方星核'
        fade(cx-212,h-157,424,34,'#001533bc')
        label(tip,cx,h-140,14,white)
      }
      if(!locked)label('点击画面锁定鼠标  ·  也可按住拖动视角',cx,g.siege?97:80,14,warm,'center',600,3)
    }else{
      box(0,0,w,h,'#07182d77')
      fade(cx-246,cy-70,492,120)
      label('阵亡   ·   '+Math.ceil(p.respawn)+' 秒后重生',cx,cy-28,25,white)
      label('观战中     /     重生后自动返回战场',cx,cy+15,14,warm)
    }
    if(p.points){
      fade(cx-325,h-168,650,61)
      label('选择强化  ·  剩余 '+p.points+' 点',cx,h-153,13,warm)
      const names=['伤害 +15%','生命 +200','冷却 −15%']
      for(let i=0;i<3;i++){
        const x=cx+(i-1)*152
        box(x-65,h-137,21,20,warm)
        label(i+1,x-54,h-127,14,ink)
        label(names[i]+(p.perks[i]?' ×'+p.perks[i]:''),x-36,h-127,14,white,'left')
      }
    }
    if(life>0){
      ctx.globalAlpha=clamp(life*3,0,1)
      fade(cx-195,107,390,42)
      label(notice,cx,128,19,noticeColor)
      ctx.globalAlpha=1
    }
    portrait(p);skills(p,g.cooldowns);top(g,p)
    if(g.siege)riftOverlay(g,p,cam)
    if(cfg.cinema&&ult>0&&!p.dead)ultimateCut(p.role)
  }
  return {reset,resize,event,draw,tell}
}
