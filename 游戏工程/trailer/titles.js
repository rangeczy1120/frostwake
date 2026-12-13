import {roles,roster} from '../roster.js'
const {cos,sin,exp,PI,abs,min,max,floor}=Math
const tau=PI*2
let c
const sat=x=>max(0,min(1,x))
function ramp(a,b,t){const p=sat((t-a)/(b-a));return p*p*(3-2*p)}
const envelope=(t,a,b,s=.32)=>ramp(a,a+s,t)*ramp(b,b-s,t)
const pulse=(t,a,d)=>exp(-abs(t-a)/d)
const sky='#9eeaff',gold='#ffdda0',parchment='#fff7de',midnight='#020819'
const ink='"STXingkai","KaiTi",serif',serif='"STKaiti","KaiTi","SimSun",serif',sans='"Microsoft YaHei",sans-serif',latin='Georgia,serif'
const wing=new Path2D('M58 27L51 11 49 26 10 13 29 27 51 33 68 54Z M49 37L27 30 39 40 54 44 66 55Z M56 49L43 45 56 56 66 58Z')
const jewel=new Path2D('M72 1L83 32 72 52 61 32ZM72 10L66 32 72 43 78 32ZM72 53L77 59 72 71 67 59Z M69 32L72 19 75 32 72 38Z')
const frac=x=>x-floor(x)
const noise=i=>frac(sin(i*463.78129)*3785.21)
const flakes=Array.from({length:230},(_,i)=>[noise(i),noise(i+420),noise(i+681),noise(i+331),noise(2*i+27)])
function shade(fill,a=1){
  if(a<=0)return
  c.save();c.globalAlpha*=sat(a);c.fillStyle=fill;c.fillRect(0,0,1920,1080);c.restore()
}
function line(x,y,u,v,color,width=1.6){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function diamond(x,y,w,h,color,stroke=false){
  c.beginPath();c.moveTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);c.lineTo(x-w,y);c.closePath()
  if(stroke){c.strokeStyle=color;c.lineWidth=1.6;c.stroke()}else{c.fillStyle=color;c.fill()}
}
function text(s,x,y,size,font,color,track=0,weight=400){
  c.save();c.textAlign='center';c.textBaseline='middle'
  c.font=weight+' '+size+'px '+font;c.letterSpacing=track+'px';c.fillStyle=color
  c.fillText(s,x+track/2,y)
  c.restore()
}
function glow(x,y,w,h,col,a=.8,mode='lighter'){
  c.save();c.globalAlpha*=sat(a);c.translate(x,y);c.scale(w,h)
  const bloom=c.createRadialGradient(0,0,0,0,0,1)
  bloom.addColorStop(0,col);bloom.addColorStop(.38,col+'6e');bloom.addColorStop(1,col+'00')
  c.globalCompositeOperation=mode;c.fillStyle=bloom;c.fillRect(-1,-1,2,2);c.restore()
}
function flash(x,y,color,amount){
  glow(x,y,420,8,color,.45*amount);glow(x,y,98,48,color,.55*amount)
  glow(x,y,5,94,color,.7*amount);glow(x,y,30,25,'#ffffff',amount)
}
function emblem(x,y,size,color){
  c.save();c.translate(x,y);c.scale(size/144,size/144);c.translate(-72,-36)
  c.fillStyle=color;c.fill(jewel,'evenodd');c.fill(wing)
  c.translate(144,0);c.scale(-1,1);c.fill(wing);c.restore()
}
function rule(x,y,span,gap,color){
  c.save()
  for(const s of [-1,1]){
    const g=c.createLinearGradient(x+s*gap,y,x+s*span,y)
    g.addColorStop(0,color);g.addColorStop(1,color+'00')
    line(x+s*gap,y,x+s*span,y,g,1.9);diamond(x+s*gap,y,4.9,4.9,color)
  }
  c.restore()
}
function glints(t,col,drift,amount=125){
  c.save();c.globalCompositeOperation='lighter'
  for(let i=0;i<amount;i++){
    const [a,b,k,w,f]=flakes[i],z=k*k
    const y=frac(b+drift*t*(.034+z*.128))*1230-75
    const x=frac(a+t*(.021+z*.062))*2180-130+23*cos(t*1.6+18*b)
    const r=1.2+4*z
    c.globalAlpha=(.21+.65*w)*(.57+.43*sin(t*4+f*33))
    if(drift<0)line(x,y,x+.92*r,y-1.66*r,i%5?col:'#ffe8ae',.72+r*.44)
    else diamond(x,y,r*.65,r,i%4?col:'#fff8ed')
  }
  c.restore()
}
function orbit(x,y,r,t,col,degree=1){
  c.save();c.translate(x,y);c.rotate(.08*t)
  c.lineWidth=1.3
  for(let i=0;i<3;i++){
    c.strokeStyle=col+(i?'62':'38')
    c.beginPath();c.arc(0,0,r-[0,18,21][i],0,tau*degree);c.stroke()
  }
  for(let j=0;j<84*degree;j++){
    const k=j%7===0
    line(r-14,0,r-(k?5:10),0,col+(k?'ac':'67'),k?2.2:1.2)
    if(k)diamond(r-19,0,4.8,3.6,col)
    c.rotate(tau/84)
  }
  c.restore()
}
function brush(s,x,y,sz,tint,spacing,shine){
  const g=c.createLinearGradient(x,y-sz*.51,x,y+sz*.46)
  g.addColorStop(0,'#fff5ce');g.addColorStop(.34,'#ffffff');g.addColorStop(.58,'#fbfcf5');g.addColorStop(1,tint)
  c.save();c.shadowColor='#000918';c.shadowBlur=22;c.shadowOffsetY=7
  text(s,x,y+5,sz,ink,'#322c2c',spacing)
  c.shadowColor=tint+'66';c.shadowOffsetY=0;c.shadowBlur=23
  text(s,x,y,sz,ink,g,spacing)
  if(shine>0&&shine<1){
    c.shadowBlur=0
    const a=x+sz*(shine*3.42-1.71),b=c.createLinearGradient(a-55,y-25,a+52,y+19)
    b.addColorStop(0,'#ffffff00');b.addColorStop(.45,'#ffffffee');b.addColorStop(1,'#ffffff00')
    text(s,x,y,sz,ink,b,spacing)
  }
  c.restore()
}
function art(id,scale,u,v){
  const img=document.getElementById(id)
  c.drawImage(img,1920*u*(1-scale),1080*v*(1-scale),1920*scale,1080*scale)
}
function leftShade(alpha){
  const cover=c.createLinearGradient(0,0,1240,0)
  cover.addColorStop(0,'#020917');cover.addColorStop(.45,'#041127d0');cover.addColorStop(1,'#03112600')
  shade(cover,alpha)
}
function card(t,idx){
  const s=t-16-idx*8,role=roles[idx],hero=roster[role],col=hero.theme
  const wave=1-ramp(0,.44,s),inset=ramp(0,.37,s),end=ramp(1.68,2,s)
  const x=430-58*wave-24*end,y=529
  art(idx?'art-'+role:'art',1.03+.036*s+.11*wave+.026*end,.77,.245)
  leftShade(.94)
  glow(x,540,610,520,hero.depth,.29)
  glints(t,col,[0,2].includes(idx)?1:-1,176)
  c.save();c.globalAlpha=.41*inset
  orbit(x,y,326+31*wave,s*1.95,col,ramp(.08,.68,s))
  c.restore()
  c.save();c.globalAlpha=ramp(0,.17,s)*ramp(2,1.86,s)
  emblem(x,315+38*wave,139,col)
  rule(x,400,301,133,gold)
  text(hero.title,x,403,36,sans,gold,14,600)
  brush(hero.name,x,559,212,col,9+35*wave,(s-.1)*1.47)
  rule(x,710,251,19,col)
  diamond(x,710,7,13,col)
  diamond(x,710,13,21,gold,true)
  c.restore()
  flash(x-380+800*ramp(.03,1,s),710,col,.95*envelope(s,0,1.16))
  glow(1520-1060*inset,490,810,670,col,.39*wave)
  if(s<.35||s>1.77){
    const xx=s<.35?2190-2610*ramp(0,.35,s):2280-2100*ramp(1.77,2,s)
    c.save();c.translate(xx,0);c.transform(1,0,-.37,1,0,0)
    const style=c.createLinearGradient(-6,0,366,0)
    style.addColorStop(0,col+'ad');style.addColorStop(.015,col+'54');style.addColorStop(1,col+'00')
    c.fillStyle=style;c.fillRect(0,0,380,1080)
    line(-15,0,-15,1080,col+'7e',2.3)
    c.restore()
  }
}
function heading(t,start,end,s,small,col=gold,short=false){
  const a=envelope(t,start,end,.3)
  if(a===0)return
  const f=1-ramp(start,start+.48,t)
  const x=(short?292:376)-f*64
  c.save();c.globalAlpha=a
  glow(x,817,short?567:736,311,'#000919',.9,'source-over')
  glow(x,817,short?380:510,207,'#000511',.65,'source-over')
  c.shadowBlur=14;c.shadowColor='#000208'
  if(!short){
    text(s,x,795,99,ink,parchment,6)
    rule(x,858,270,16,col);diamond(x,858,6,10,col)
    text(small,x,902,31,sans,'#dcfaff',4,500)
  }else{
    text(small,x,770,26,sans,col,11,600);rule(x,769,207,62,col)
    text(s,x,852,79,ink,parchment,2.5)
  }
  c.restore()
}
function intro(t){
  const a=envelope(t,.45,3.94,.67)
  c.save();c.globalAlpha=a
  glow(960,779,792,326,'#010512',.79,'source-over')
  c.shadowColor='#020a1b';c.shadowBlur=16
  const y=756+29*(1-ramp(.43,1.59,t))
  text('长夜之桥',960,y,105,ink,parchment,17+4*t)
  rule(960,y+85,402,186,gold)
  text('FROSTWAKE',960,y+87,29,latin,gold,13,500)
  c.restore()
}
function finalTitle(t){
  const s=t-108,wave=1-ramp(0,.86,s),ending=ramp(7.4,8.23,s)
  art('art-rift',1.035+.008*s+wave*.09,.64,.37)
  leftShade(.58)
  shade(midnight,.43*wave+ending*.96)
  const x=487+ending*473,y=510
  glow(x,y,660,620,'#2463ab',.17)
  glints(t,sky,1,208)
  c.save();c.globalAlpha=.31*(1-wave)*(1-ending)
  orbit(x,515,367,s,sky,ramp(.21,1.68,s))
  c.restore()
  if(s<8.09){
    c.save();c.globalAlpha=ramp(0,.34,s)*ramp(8.05,7.35,s)
    emblem(x,253-65*wave,197,gold)
    rule(x,339,342,197,gold)
    text('FROSTWAKE',x,341,32,latin,parchment,14,500)
    brush('霜烬',x,513,279,'#8edcf7',7+65*wave,(s-.4)/1.36)
    c.globalAlpha*=ramp(.66,1.32,s)
    rule(x,694,344,206,gold)
    text('穹鲸裂隙',x,696,65,serif,gold,21,600)
    c.globalAlpha*=ramp(1.5,2.2,s)
    text('第一人称  5V5  极地乱斗',x,821,30,sans,'#d9f6ff',6,500)
    c.restore()
    flash(x-432+864*ramp(.21,1.78,s),639,sky,envelope(s,.2,1.87,.37))
    flash(x+330*cos(.7*s),340,gold,.69*envelope(s,.2,7.5))
  }
  if(s>7.8){
    const k=ramp(7.8,8.53,s)
    c.save();c.globalAlpha=k
    glow(960,507,405,240,'#287fc7',.27)
    emblem(960,373+26*(1-k),211,gold)
    text('即刻出战',960,551,138,ink,parchment,13+9*(s-8))
    rule(960,688,430,201,gold);text('FROSTWAKE',960,690,32,latin,gold,14)
    flash(960+336*sin(s*1.5),688,sky,.8)
    c.restore()
  }
}
function clockRings(t){
  const k=envelope(t,73.32,74.73,.47)
  if(!k)return
  c.save();c.globalAlpha=k*.54;c.globalCompositeOperation='lighter'
  orbit(960,540,289+251*abs(t-74),-t*8,sky)
  orbit(960,540,255+231*abs(t-74),t*11,gold)
  c.restore()
}
export function finish(ctx,t,eye,hud){
  c=ctx
  const idx=floor((t-16)/8),hero=roster[roles[idx]],s=t-16-8*idx
  if(t>=108)finalTitle(t)
  else if(hero&&s<2)card(t,idx)
  else{
    if(!hud)glints(t,'#d3f4ff',1,eye?32:67)
    if(eye&&!hud){
      c.save();c.strokeStyle='#102c49c7';c.lineWidth=3;c.beginPath();c.arc(960,540,5,0,tau);c.stroke()
      diamond(960,540,4,5,'#fffceb')
      for(let i=0;i<4;i++)line(960+11*cos(i*PI/2),540+11*sin(i*PI/2),960+20*cos(i*PI/2),540+20*sin(i*PI/2),'#ffffffcd',2.5)
      c.restore()
    }
    if(t<4)intro(t)
    if(hero&&s>5)heading(s,5.36,7.98,hero.skills[3][0],hero.name,hero.theme,true)
    if(t>=56&&t<60)heading(t,56.13,59.99,'乘风俯冲','借穹鲸之力，直落敌阵')
    if(t>=64&&t<69)heading(t,64.14,68.9,'晶核护送','夺取晶核，击破塔防')
    if(t>=72&&t<80){
      clockRings(t)
      heading(t,74.28,77.98,'时光分身','与四秒前的自己并肩',sky)
    }
    if(t>100&&t<104)heading(t,100.08,103.7,'摧毁星核','攻入敌阵，终结长夜','#ff9e8a')
  }
  for(const [beat,a,col] of [[4,.23,sky],[8,.22,gold],[15,.32,gold],[56,.32,sky],[62.8,.44,gold],[64,.22,sky],[70,.36,sky],[74,.5,sky],[78,.29,sky],[81.04,.37,sky],[85,.33,gold],[87,.38,sky],[88,.23,sky],[100,.18,gold],[105,.75,'#fff2d5'],[108,.47,sky],[116,.22,sky]]){
    if(t>=beat&&t<beat+.53)shade(col,a*exp((beat-t)*11))
  }
  if(hero&&s>=6&&s<6.48)shade(hero.theme,.29*pulse(s,6,.11))
  if(hero&&s>=2&&s<2.51)shade(hero.theme,.25*pulse(s,2,.12))
  if(!hud){
    const bar=68
    c.fillStyle='#02050b'
    c.fillRect(0,0,1920,bar);c.fillRect(0,1080-bar,1920,bar)
  }
  if(t<1)shade('#000000',1-ramp(.02,.89,t))
  if(t>=106.6&&t<108)shade('#020714',ramp(106.6,107.86,t))
  if(t>=118.68)shade('#000000',ramp(118.68,119.91,t))
}
