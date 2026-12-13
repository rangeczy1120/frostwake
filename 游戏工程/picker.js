import {roster,roles,castKey,drawPortrait,spellKeys,movementTip} from './roster.js'
import {skillIcons} from './emblems.js'
import {HERO_COOLDOWNS} from './sim.js'

const $=id=>document.getElementById(id)
const illustration=role=>$(role==='mage'?'art':'art-'+role)
const keycap=key=>'<kbd>'+key+'</kbd>'

function comboKeys(hero){
  return hero.combo.map(key=>keycap(castKey(key.toLowerCase()))).join('<i>›</i>')
}

export function guide(role){
  const hero=roster[role]
  const bindings=hero.skills.map(([name,text],i)=>{
    return '<div>'+keycap(castKey(spellKeys[i]))+'<b>'+name+'</b>'+text+'</div>'
  })
  $('guideKeys').innerHTML='<div class="guideMove">'+movementTip+'</div>'+
    '<div class="guideList"><div>'+keycap('左键')+'<b>'+hero.primary+'</b>'+hero.attack+'</div>'+bindings.join('')+'</div>'+
    '<div class="guideChain">'+hero.name+'连招　'+comboKeys(hero)+'</div>'+
    '<p>空格 跳跃或跳过演出　·　Tab 战绩　·　Esc 暂停　·　F 全屏</p>'
}

export function createPicker(sounds){
  let current='mage'
  let playlist='rift'
  const modes=document.querySelectorAll('[data-playlist]')
  function setPlaylist(mode){
    playlist=mode
    const rift=mode==='rift'
    for(const option of modes)option.setAttribute('aria-pressed',String(option.dataset.playlist===mode))
    $('modeInfo').textContent=rift?'晶核护送　·　乘风俯冲　·　时光分身':'护送兵线　·　击破双塔　·　摧毁星核'
    $('playlistSwitch').textContent=(rift?'穹鲸裂隙':'经典乱斗')+' ⇄'
    $('riftGuide').hidden=!rift
    if($('picker').hidden)hide()
    sounds.open()
    sounds.chime(rift?[329.63,493.88,739.99]:[293.66,440,587.33],.086,.11)
  }
  for(const option of modes)option.onclick=()=>setPlaylist(option.dataset.playlist)
  $('playlistSwitch').onclick=()=>setPlaylist(playlist==='rift'?'classic':'rift')
  const container=$('lineup')
  const buttons=roles.map(role=>{
    const hero=roster[role]
    const button=document.createElement('button')
    button.className='champion'
    button.dataset.role=role
    button.style.setProperty('--tint',hero.theme)
    const cv=document.createElement('canvas')
    cv.width=cv.height=192
    const draw=()=>drawPortrait(cv.getContext('2d'),role,0,0,192)
    if(illustration(role).naturalWidth)draw()
    else illustration(role).addEventListener('load',draw,{once:true})
    const name=document.createElement('span')
    name.textContent=hero.name
    button.append(cv,name)
    button.onclick=()=>choose(role)
    container.append(button)
    return button
  })
  function update(){
    const hero=roster[current]
    const sheet=$('dossier')
    const cd=HERO_COOLDOWNS[current]
    sheet.innerHTML='<div class="roleTitle">'+hero.title+'<i></i>'+hero.style+'</div>'+
      '<h2>'+hero.name+'</h2>'+
      '<div class="autoAttack">'+keycap('左键')+'<b>'+hero.primary+'</b> '+hero.attack+'</div>'+
      '<div id="powers"></div>'+
      '<div class="chain"><div>推荐连招　'+comboKeys(hero)+'</div><p>'+hero.follow+'</p></div>'
    const icons=skillIcons(current)
    hero.skills.forEach(([name,detail],i)=>{
      const row=document.createElement('div'),key=spellKeys[i]
      row.className='power'
      row.innerHTML='<div class="iconSlot">'+keycap(castKey(key))+'</div>'+
        '<div><b>'+name+'</b><small>'+cd[key]+' 秒</small><p>'+detail+'</p></div>'
      row.firstChild.prepend(icons[i+1])
      $('powers').append(row)
    })
    $('movementHint').textContent=movementTip
  }
  function choose(role){
    const hero=roster[role]
    current=role
    $('home').style.setProperty('--accent',hero.theme)
    for(const button of buttons){
      const active=button.dataset.role===role
      button.setAttribute('aria-pressed',String(active))
      illustration(button.dataset.role).classList.toggle('active',active)
    }
    update()
    $('dossier').animate([{opacity:0,transform:'translateX(-18px)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'})
    sounds.open()
    sounds.chime(hero.notes.slice(0,3),.075,.135)
  }
  function show(){
    $('art-rift').classList.remove('active')
    $('picker').hidden=false
    $('home').classList.add('choosing')
    choose(current)
  }
  function hide(){
    $('picker').hidden=true
    $('home').classList.remove('choosing')
    $('art-rift').classList.toggle('active',playlist==='rift')
    for(const role of roles)illustration(role).classList.toggle('active',role==='mage'&&playlist==='classic')
  }
  function cycle(step){
    choose(roles[(roles.indexOf(current)+roles.length+step)%roles.length])
  }
  return {show,hide,cycle,get role(){return current},get playlist(){return playlist}}
}
