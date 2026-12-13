export const roster = {
  mage: {
    name:'霜语', title:'极光法师', style:'远程控场', theme:'#6feaff', depth:'#1669c1',
    face:[.824,.224,.35], notes:[293.66,440,587.33,880],
    primary:'冰弹', attack:'连续发射冰弹，引爆霜印并冻结敌人',
    combo:['Q','R'], follow:'先挂霜印，再用暴风雪冻结整排敌人。',
    skills:[
      ['霜棘穿心','冰枪穿透敌阵，减速并施加霜印'],
      ['星落庇护','为自己和周围队友施加护盾'],
      ['踏雪无痕','解除减速，沿移动方向闪现'],
      ['极夜冰葬','在准星处召唤暴风雪，引爆霜印']
    ]
  },
  knight: {
    name:'凛锋', title:'焚日剑士', style:'近战爆发', theme:'#ff9d62', depth:'#bf2912',
    face:[.748,.228,.39], notes:[196,294,392,587],
    primary:'烈刃', attack:'连续挥剑横扫，第三击造成更高伤害', buff:'格挡',
    combo:['E','Q','R'], follow:'突进挑飞敌人，接天火重击引爆剑印。',
    skills:[
      ['逆焰升龙','上挑前方敌人，击飞并留下剑印'],
      ['熔金反击','短暂格挡，首次受击释放反击波'],
      ['飞火斩','向前冲锋，斩击沿途敌人'],
      ['天火断岳','巨剑轰击前方，对剑印目标追加伤害']
    ]
  },
  archer: {
    name:'逐风', title:'翡翠游侠', style:'远程速射', theme:'#78ffcf', depth:'#00856c',
    face:[.756,.265,.36], notes:[329.63,493.88,659.25,987.77],
    primary:'风矢', attack:'持续射出风矢，命中风印追加伤害', buff:'疾风',
    combo:['Q','W','左键'], follow:'近身散射挂印，开启疾风速射后用 E 拉开。',
    skills:[
      ['五羽齐发','扇形射出五箭，命中施加风印'],
      ['疾风弦歌','提高射速与移速，持续 4 秒'],
      ['燕返','向后翻跃，迅速拉开身位'],
      ['万羽天幕','在目标区域降下箭雨，引爆风印']
    ]
  },
  guardian: {
    name:'岩盾', title:'山岳守卫', style:'前排开团', theme:'#ffcf66', depth:'#a95611',
    face:[.744,.243,.43], notes:[146.83,220,293.66,440],
    primary:'震锤', attack:'重锤横扫，击中前方多个敌人',
    combo:['E','R','Q'], follow:'冲进人群，用岩牢困住敌人，再震碎岩印。',
    skills:[
      ['裂地脉冲','向前打出冲击波，对岩印目标追加伤害'],
      ['磐石誓约','为自己和周围队友施加岩石护盾'],
      ['崩山冲撞','冲锋撞晕沿途敌人，施加岩印'],
      ['群峰禁锢','大地隆起，困住周围敌人并施加岩印']
    ]
  },
  rogue: {
    name:'暮刃', title:'月蚀刺客', style:'近战突袭', theme:'#d3a1ff', depth:'#7323ba',
    face:[.747,.27,.393], notes:[246.94,369.99,493.88,739.99],
    primary:'双刃', attack:'近身交替挥动双刃，快速连击', buff:'影行',
    combo:['Q','E','W','R'], follow:'等飞星命中再闪斩，贴身挂印后开大回血。',
    skills:[
      ['追魂星','投出穿透飞星，施加影印'],
      ['夜幕绽放','引爆暗影，为周围敌人挂印并加速自己'],
      ['瞬影穿行','向前闪斩，引爆影印并回复生命'],
      ['八重月蚀','在周围掀起八段斩击，消耗影印回血']
    ]
  }
}

export const roles=Object.keys(roster)
export const spellKeys=['q','w','e','r']
export const castKey=key=>key==='w'?'右键':key.toUpperCase()
export const movementTip='W A S D 移动　·　右键施放 W'

// Use the same square face crop for the picker and the in-game status bar.
export function drawPortrait(ctx,role,x,y,size){
  const image=document.getElementById(role==='mage'?'art':'art-'+role)
  if(!image.naturalWidth)return
  const [u,v,span]=roster[role].face
  const width=span*image.naturalHeight
  ctx.drawImage(image,u*image.naturalWidth-width/2,v*image.naturalHeight-width/2,width,width,x,y,size,size)
}
