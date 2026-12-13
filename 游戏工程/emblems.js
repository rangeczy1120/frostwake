import {roster} from './roster.js'

const icons=new Map()
const ivory='#f4feff'
const TAU=2*Math.PI

// Glyphs are drawn once at 3x resolution for both the draft and combat HUD.
function emblem(role,index){
  const cv=document.createElement('canvas')
  cv.width=cv.height=192
  const ctx=cv.getContext('2d')
  ctx.scale(3,3)
  const {theme,depth}=roster[role]
  const gradient=ctx.createRadialGradient(36,29,2,30,30,41)
  gradient.addColorStop(0,theme)
  gradient.addColorStop(.39,depth)
  gradient.addColorStop(1,'#061225')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,64,64)
  ctx.shadowColor=theme
  ctx.shadowBlur=10
  ctx.lineJoin='round'
  const draw=(d,col=ivory,stroke=0)=>{
    const path=new Path2D(d)
    if(stroke){ctx.strokeStyle=col;ctx.lineWidth=stroke;ctx.stroke(path)}
    else{ctx.fillStyle=col;ctx.fill(path)}
  }
  function at(x,y,angle,scale,fn){
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    ctx.scale(scale,scale)
    fn()
    ctx.restore()
  }
  const repeat=(n,fn)=>{
    for(let j=0;j<n;j++)at(32,32,j*TAU/n,1,()=>fn(j))
  }
  const blade=()=>{
    draw('M0 -29 L6 -17 4 9 0 14 -4 9 -6 -17 Z M-12 6 L0 10 12 6 9 12 2 14 2 21 4 24 0 28 -4 24 -2 21 -2 14 -9 12Z')
    draw('M0 -24L4 -16 2 8 0 11Z',depth)
  }
  const arrow=()=>{
    draw('M0 -29L6 -13 1.4 -17 1.4 14 5 10 5 19 0 25 -5 19 -5 10 -1.4 14 -1.4 -17 -6 -13Z')
  }
  const star=()=>draw('M0 -17L3 -3 14 0 3 3 0 17 -3 3 -14 0 -3 -3Z')
  const shield=()=>{
    draw('M32 5L54 15Q55 43 32 56Q9 43 10 15Z',ivory,3)
    draw('M32 11L48 19L43 35L32 45Z',theme)
    draw('M32 11L17 19L20 34L32 46Z',depth)
  }
  const wing=()=>draw('M0 -13Q12 -28 30 -29L21 -17 10 -12 24 -15 16 -6 6 -4 16 -4 5 5 0 12Z')
  const flash=()=>draw('M-27 4L-8 -3 1 -16 4 -8 26 -12 10 3 2 4 -6 16 -6 5Z')
  const arc=()=>draw('M-24 16Q-5 -28 28 -21Q0 -10 -24 16Z')
  if(role==='mage'){
    if(index===0){
      draw('M3 61L20 25Q26 12 40 12Q53 12 53 25Q53 37 43 42Z',theme)
      draw('M6 58L31 22L48 16L43 34Z')
      draw('M3 49L14 22L15 31ZM20 60L50 43L41 52ZM45 5L49 12L59 13L51 16L51 24L46 16L38 14L45 12Z')
    }else if(index===1){
      draw('M6 56L21 30L29 29L32 20L58 6L44 35L35 37L31 44Z')
      draw('M7 56L36 31L56 9L31 25L29 32Z',theme)
      draw('M12 53L44 25L31 41Z',depth)
      draw('M5 44L11 28L22 22ZM21 56L41 43L33 53ZM17 18L22 10L32 8Z',theme)
    }else if(index===2){
      shield()
      at(32,28,0,.85,star)
    }else if(index===3){
      draw('M2 41L37 24L29 19L59 14L43 36L42 29Z')
      draw('M7 52L40 37L36 49L59 29L51 47L32 56L35 47Z',theme)
      draw('M3 29L21 17L26 22ZM10 12L27 11L19 15Z')
    }else{
      repeat(6,j=>draw('M0 -29L2 -16L9 -19L2 -11L0 0L-2 -11L-9 -19L-2 -16Z',j%2?theme:ivory))
      at(32,32,0,1,star)
      draw('M7 36C0 45 27 47 52 35Q70 24 52 21Q65 25 47 34C26 42 8 43 7 36Z')
    }
  }else if(role==='knight'){
    if(index===0){
      at(32,32,.75,1.12,blade)
      draw('M7 32L11 18 29 13 13 24ZM32 57L44 52 52 33 41 46Z',theme)
    }else if(index===1){
      draw('M12 55Q40 30 29 5Q57 28 12 55ZM24 56Q50 38 49 17Q60 43 24 56Z')
      draw('M22 11L16 31 24 25 15 44Q40 26 22 11Z',theme)
    }else if(index===2){
      shield()
      at(32,29,-.72,.66,blade)
      at(46,14,0,.62,star)
    }else if(index===3){
      at(33,30,-.35,.97,flash)
      draw('M5 38L24 17 21 25ZM15 55L49 33 37 47Z')
    }else{
      at(32,30,Math.PI,.97,blade)
      draw('M6 22L22 37 14 35 26 52 11 43ZM58 22L42 37 50 35 38 52 53 43Z',theme)
    }
  }else if(role==='archer'){
    if(index===0){
      at(30,33,.85,1.16,arrow)
      draw('M10 14Q42 21 51 55L18 45Z',theme,2)
    }else if(index===1){
      for(let i=-2;i<=2;i++)at(32+8*i,32+Math.abs(i)*3,i*.34,1-Math.abs(i)*.13,arrow)
    }else if(index===2){
      at(32,38,0,.88,wing)
      at(32,38,0,.88,()=>{ctx.scale(-1,1);wing()})
      at(32,34,0,.89,arrow)
    }else if(index===3){
      draw('M4 27L21 10 19 21Q55 16 59 46Q46 26 18 33L22 43Z')
      draw('M23 38Q43 32 50 50Q39 41 23 46Z',theme)
    }else{
      for(const [x,y,s] of [[16,27,.68],[32,33,1],[49,29,.77]])at(x,y,-2.68,s,arrow)
      draw('M7 54L20 51 13 58ZM28 56L49 48 41 55Z')
    }
  }else if(role==='guardian'){
    if(index===0){
      at(30,35,.69,1,()=>{
        draw('M-21 -20L-15 -24 16 -24 21 -20 21 -7 14 -3 -14 -3 -21 -7ZM-3 -2H3V23H-3Z')
        draw('M0 -22L8 -14 0 -5 -8 -14Z',depth)
      })
    }else if(index===1){
      draw('M6 45L25 36 18 29 44 18 33 30 42 36 10 55ZM30 52L48 42 46 48ZM7 34L14 23 15 29Z')
      draw('M5 21Q34 0 58 16L39 15 32 10Z',theme,2)
    }else if(index===2){
      shield()
      draw('M19 28L28 21 32 25 40 17 47 31 39 29 32 39Z')
    }else if(index===3){
      draw('M18 14L37 10 57 32 37 54 18 50 35 33ZM6 22L17 21 29 33 18 43 6 42 15 32Z')
      draw('M29 17L40 32 29 46 51 32Z',depth)
    }else{
      draw('M6 46L10 22 18 34 17 17 26 10 27 32 34 4 43 25 41 36 53 16 57 45 32 56Z')
      draw('M13 39L26 45 32 29 37 44 52 38 32 52Z',depth)
    }
  }else{
    if(index===0){
      at(30,31,.74,1.04,blade)
      at(35,33,-.74,.98,blade)
    }else if(index===1){
      repeat(4,()=>draw('M0 -29L13 -10 7 -7 0 -4 -7 -10 -3 -10Z'))
      at(32,32,.8,.5,star)
    }else if(index===2){
      draw('M51 10A26 26 0 1 0 56 45Q16 44 51 10Z')
      at(41,27,.37,.85,star)
    }else if(index===3){
      at(30,30,0,1,arc)
      at(35,38,Math.PI,.9,arc)
      at(34,29,0,.6,star)
    }else{
      repeat(8,()=>draw('M0 -29Q9 -23 6 -9L1 -7Q5 -15 0 -29Z'))
      at(32,32,0,.81,star)
    }
  }
  return cv
}

export function skillIcons(role){
  if(!icons.has(role))icons.set(role,Array.from({length:5},(_,index)=>emblem(role,index)))
  return icons.get(role)
}
