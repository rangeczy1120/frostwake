import {roster} from './roster.js'

export function createAudio(){
  let ctx,master,noiseBuffer,music,limit,step=0,beat=0,hitTime=-1,volume=.55
  let lastCombo=-1,lastHurt=-1,lastBattle=-1,lastKill=-1
  function volumeTo(n){
    volume=n
    if(master)master.gain.setTargetAtTime(volume*.53,ctx.currentTime,.03)
  }
  function open(){
    if(!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      master=ctx.createGain()
      master.gain.value=volume*.53
      limit=ctx.createDynamicsCompressor()
      limit.threshold.value=-15
      master.connect(limit).connect(ctx.destination)
      noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      const a=noiseBuffer.getChannelData(0)
      for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1
      music=ctx.createGain()
      music.gain.value=.55
      music.connect(master)
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function note(f,end,len,power,type='sine',delay=0,out=master,attack=.008){
    if(!ctx||!volume)return
    const t=ctx.currentTime+delay, o=ctx.createOscillator(),g=ctx.createGain()
    o.type=type
    o.frequency.setValueAtTime(f,t)
    o.frequency.exponentialRampToValueAtTime(end,t+len)
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(power,t+attack)
    g.gain.exponentialRampToValueAtTime(.0001,t+len)
    o.connect(g).connect(out)
    o.start(t);o.stop(t+len+.02)
  }
  function hiss(f,end,len,vol,delay=0,attack=.004){
    if(!ctx||!volume)return
    const t=ctx.currentTime+delay,o=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain()
    o.buffer=noiseBuffer
    b.type='bandpass';b.frequency.setValueAtTime(f,t)
    b.frequency.exponentialRampToValueAtTime(end,t+len)
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(vol,t+attack)
    g.gain.exponentialRampToValueAtTime(.0001,t+len)
    o.connect(b).connect(g).connect(master)
    o.start(t,Math.random()*Math.max(0,noiseBuffer.duration-len));o.stop(t+len)
  }
  function chime(notes,delay=.094,vol=.25){
    notes.forEach((f,i)=>{
      note(f,f,.92,vol,'sine',i*delay)
      note(f*2.01,f*2,.42,vol*.45,'sine',i*delay)
    })
  }
  function impact(root,delay=0,power=.4){
    note(root,root*.26,.38,power,'sine',delay)
    note(root*.76,root*.42,.22,power*.42,'triangle',delay+.018)
    hiss(540,107,.41,power*1.5,delay)
  }
  function frost(kind,[a,b,c,d]){
    if(kind==='fire'){
      note(690+Math.random()*65,130,.16,.18,'triangle')
      note(1210,1660,.125,.061)
      hiss(3000,660,.18,.42)
    }else if(kind==='q'){
      hiss(4600,140,.62,.87)
      note(200,43,.47,.46)
      chime([d,d*2],.067,.14)
    }else if(kind==='w'){
      chime([a,b,c,d],.094,.16)
      hiss(300,2100,.6,.46)
    }else if(kind==='e'){
      hiss(830,250,.37,1.04)
      note(240,60,.31,.25)
    }else if(kind==='r'){
      note(160,28,1.65,.61)
      hiss(950,150,1.9,.87)
      chime([b,c,d,c*2],.16,.16)
      hiss(1150,4800,1.62,.34,.21,.48)
    }
  }
  function flame(kind,[a,b,c,d],stage){
    if(kind==='fire'){
      const weight=stage===3?1:.62
      hiss(3700,240,.25,.75*weight)
      note([a,b,c][stage-1],96,.18,.23*weight,'triangle')
      if(stage===3)impact(a,.042,.29)
    }else if(kind==='q'){
      hiss(250,4000,.45,.79,0,.07)
      note(a,d,.34,.26,'triangle')
      note(c,d*2,.55,.12,'sine',.045)
    }else if(kind==='w'){
      chime([c*2,c*2.53,d*2],.027,.15)
      note(b,a,.39,.22,'triangle')
    }else if(kind==='e'){
      hiss(6200,210,.38,.83)
      note(d,a*.45,.29,.18,'triangle')
      hiss(1200,170,.29,.59,.11)
    }else if(kind==='r'){
      // Charge the telegraph, then land the downbeat on the delayed strike.
      note(a*.5,d,.38,.31,'triangle',0,master,.24)
      hiss(140,2400,.39,.7,0,.29)
      impact(a,.4,.55)
      hiss(2800,90,1.09,.88,.41)
      note(a*.53,38,1.31,.32,'sine',.4)
    }
  }
  function wind(kind,[a,b,c,d]){
    if(kind==='fire'){
      note(d*.98,b,.104,.115,'triangle')
      hiss(5000,1250,.136,.42)
      note(c,c*.99,.142,.085)
    }else if(kind==='q'){
      for(let i=0;i<5;i++)hiss(3500+450*i,770,.23,.29,i*.024)
      chime([a,c,d],.04,.098)
    }else if(kind==='w'){
      hiss(580,3400,.72,.52,0,.16)
      chime([a,b,c,d,c*2],.064,.13)
    }else if(kind==='e'){
      hiss(320,2100,.25,.65)
      hiss(2100,290,.44,.55,.18)
      note(b,d,.4,.12,'sine',0,master,.065)
    }else if(kind==='r'){
      note(a,c*2,.57,.21,'triangle')
      hiss(500,4900,.66,.69,0,.18)
      const notes=[d,c,b,a]
      for(let i=0;i<8;i++){
        const delay=.13+i*.4
        hiss(5300,880,.43,.47,delay)
        note(notes[i%4]*2,notes[i%4],.4,.075,'sine',delay)
      }
    }
  }
  function earth(kind,[a,b,c,d]){
    if(kind==='fire'){
      hiss(840,138,.22,.67)
      impact(a,0,.31)
    }else if(kind==='q'){
      for(let i=0;i<3;i++)impact(a+i*24,.106*i,.33-i*.05)
    }else if(kind==='w'){
      impact(c,0,.27)
      chime([a,b,c,d],.088,.16)
      note(a*.5,a*.5,1.26,.22,'triangle',.04,master,.12)
    }else if(kind==='e'){
      note(a,b,.42,.25,'triangle')
      hiss(1520,95,.58,.95)
      impact(a,.16,.31)
    }else if(kind==='r'){
      note(a,30,1.77,.52)
      for(let i=0;i<4;i++)impact(a+i*16,i*.135,.4-i*.039)
      hiss(164,1120,1.46,.53,.05,.26)
      note(c,b,1.01,.17,'triangle',.35)
    }
  }
  function shadow(kind,[a,b,c,d]){
    if(kind==='fire'){
      const pitch=d*(.94+Math.random()*.16)
      hiss(4870,330,.136,.54)
      note(pitch,pitch*.39,.111,.123,'triangle')
    }else if(kind==='q'){
      for(let i=0;i<3;i++)note(d*2,d,.18,.077,'triangle',.06*i)
      hiss(6000,1130,.36,.49)
    }else if(kind==='w'){
      note(a,45,.8,.34)
      note(c*.5,d,.85,.17,'triangle',0,master,.25)
      hiss(185,1700,.8,.57)
    }else if(kind==='e'){
      hiss(4100,218,.27,.76)
      note(d*1.5,b,.19,.15,'triangle')
      note(b,a,.37,.21,'sine',.13)
    }else if(kind==='r'){
      const notes=[d,b,c,a]
      note(a,40,1.62,.35)
      for(let i=0;i<8;i++){
        const pitch=notes[i%4],delay=i*.2
        hiss(4650,417,.173,.56,delay)
        note(pitch*2,pitch*.67,.164,.105,'triangle',delay)
      }
      impact(a,1.4,.33)
    }
  }
  const voices={mage:frost,knight:flame,archer:wind,guardian:earth,rogue:shadow}
  function combo(role,[a,b,c,d]){
    if(role==='mage'){
      hiss(6800,1820,.31,.46)
      chime([d,c*2,d*2],.041,.098)
    }else if(role==='knight'){
      note(c*2,b,.23,.14,'triangle')
      impact(b,0,.25)
    }else if(role==='archer'){
      note(b,d,.25,.139)
      note(c,d*2,.19,.08,'sine',.035)
    }else if(role==='guardian'){
      hiss(1930,120,.48,.58)
      impact(a,.063,.3)
    }else if(role==='rogue'){
      note(a,d,.245,.132,'triangle')
      note(c,c*2,.36,.085,'sine',.072)
    }
  }
  function cue(kind,role='mage'){
    if(!ctx||!volume)return
    const notes=roster[role]?.notes||roster.mage.notes
    const [a,b,c,d]=notes
    if(kind==='whale'){
      for(const overtone of [1,2,3]){
        const f=97*overtone
        note(f,f*1.55,1.57,.34/overtone,'sine',0,master,1.04)
        note(f*1.43,f*.72,2.36,.28/overtone,'sine',.96,master,.32)
      }
      hiss(120,560,1.9,.5,0,.81)
      chime([494,740,988,1109],.24,.06)
    }else if(kind==='flight'){
      hiss(112,2460,1.68,.65,0,.74)
      hiss(1280,240,1.38,.46,.47,.36)
      note(a*.25,a*.5,1.8,.264,'sine',0,master,.61)
      note(b*.5,c,1.3,.086,'triangle',.23,master,.54)
    }else if(kind==='reveal'){
      impact(a,.013,.35)
      chime(notes,.112,.147)
      note(a*.5,a*.5,1.67,.19,'triangle',.04,master,.11)
    }else if(kind==='shatter'){
      impact(a,0,.51)
      note(106,26,1.86,.4)
      hiss(4300,142,1.49,.85)
      chime([d*2,c*2,d,c,b,a],.087,.121)
    }
  }
  function event(e,p){
    if(!ctx||!volume)return
    const {type,kind,src,dst}=e
    const time=ctx.currentTime
    if(type==='objective'){
      if(kind==='awake')chime([330,494,659,988],.12,.18)
      if(kind==='claim')chime(e.team?[440,370,294]:[392,587,880],.15,.2)
      if(kind==='expired')chime([392,247],.15,.14)
      if(kind==='breach'){
        impact(185,0,.53)
        hiss(4200,160,1.3,1.08)
        chime(e.team?[494,392,294,220]:[392,494,587,988],.096,.2)
      }
    }
    if(type==='wind'){
      if(kind==='call')cue('whale')
      if(kind==='lift'){
        hiss(180,3300,1.22,.9,0,.15)
        note(116,740,1.32,.21,'triangle')
      }
      if(kind==='dive')hiss(3500,260,.4,1.2)
      if(kind==='impact'){impact(174,0,.66);chime([880,587,392],.06,.135)}
    }
    if(type==='echo'&&kind==='begin'){
      hiss(99,2600,.53,.6,0,.21)
      for(let i=0;i<5;i++){
        note(784,294,.39,.16/(1+i*.5),'triangle',i*.105)
        note(294,784,.35,.12/(1+i*.5),'sine',i*.105+.31)
      }
    }
    if(type==='cast'&&src===p){
      voices[p.role](kind,roster[p.role].notes,e.stage||1)
    }
    // One accent per combo even when a single attack marks an entire wave.
    if(type==='combo'&&src===p&&time-lastCombo>.215){
      lastCombo=time
      combo(p.role,roster[p.role].notes)
    }
    if(type==='hit'){
      if(dst===p){
        if(time-lastHurt<.087)return
        lastHurt=time
        note(112,44,.3,.31)
        hiss(430,117,.33,.68)
      }else if(src===p){
        if(time-hitTime<.077)return
        hitTime=time
        note(dst.structure?260:1680,400,.078,.122)
        hiss(2600,420,.093,.36)
      }else if(time-lastBattle>.09&&Math.random()<.32&&Math.hypot(p.x-e.x,p.z-e.z)<17){
        lastBattle=time
        note(140,50,.17,.11)
        hiss(900,150,.18,.26)
      }
    }
    if(type==='death'){
      if(dst.role==='tower'){note(110,26,1.4,.61);hiss(870,114,1.63,.75)}
      if(dst===p){chime([330,294,196,147],.14)}
      else if(src===p&&dst.hero&&time-lastKill>.25){
        lastKill=time
        chime([587,784,1174],.094,.16)
      }
    }
    if(type==='level'&&dst===p)chime([523,659,784],.15)
    if((type==='heal'||type==='spawn')&&dst===p)chime([330,494,660])
  }
  function update(dt){
    if(!ctx||!volume)return
    beat-=dt
    if(beat>0)return
    beat=.43
    const root=[73.42,58.27,87.31,65.41][Math.floor(step/8)%4]
    if(step%8===0){
      for(const j of [1,1.5,2.002,3])note(root*j,root*j*1.003,4.75,.115,'sine',0,music,.53)
    }
    if(step%4===0)note(97,37,.65,.26,'sine',0,music)
    if(step%8===2||step%8===5||step%16===15){
      const f=[587.33,440,659.25,523.25,349.23,293.66,392,523.25][Math.floor(step/4)%8]
      note(f,f*1.002,2.3,.064,'sine',0,music,.053)
      note(f*2,f*2,.63,.038,'sine',0,music)
    }
    step++
  }
  const api={open,volumeTo,event,chime,update,cue}
  if(__QA__)api.capture=()=>{
    const out=ctx.createMediaStreamDestination()
    limit.connect(out)
    return out.stream
  }
  return api
}
