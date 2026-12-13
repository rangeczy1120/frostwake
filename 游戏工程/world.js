import * as T from 'three'

const TAU = Math.PI * 2, { sin, cos, abs, sqrt, min, max, pow, PI } = Math
function stream(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
}
function canvas(w,h=w) {
  const c = document.createElement('canvas')
  c.width=w; c.height=h
  return c.getContext('2d')
}
function texture(ctx, tiling = false) {
  const result = new T.CanvasTexture(ctx.canvas)
  result.colorSpace = T.SRGBColorSpace
  if (tiling) result.wrapS = result.wrapT = T.RepeatWrapping
  return result
}
function disc(c,x,y,r,color) {
  c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,TAU); c.fill()
}
function line(c,x1,y1,x2,y2,width,color) {
  c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2)
  c.strokeStyle=color; c.lineWidth=width; c.stroke()
}
function halo(c,x,y,r,color,midpoint=.3,midcolor='#0000') {
  const g = c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color); g.addColorStop(midpoint,midcolor); g.addColorStop(1,'#0000')
  c.fillStyle=g; c.fillRect(x-r,y-r,2*r,2*r)
}
function poly(c,points,fill,stroke,width=1) {
  c.beginPath()
  for (const [x,y] of points) c.lineTo(x,y)
  c.closePath()
  if(fill) {c.fillStyle=fill; c.fill()}
  if(stroke) {c.strokeStyle=stroke; c.lineWidth=width; c.stroke()}
}
function ring(c,x,y,r,color,width,start=0,end=TAU) {
  c.strokeStyle=color; c.lineWidth=width; c.beginPath()
  c.arc(x,y,r,start,end); c.stroke()
}

// A latitude/longitude painting. The curtains fold back over themselves in the
// azimuth direction. One stroke represents a column of light along a field line.
function nightSky(scene) {
  const rand=stream(5613), w=4096,h=1024, c=canvas(w,h)
  const sky=c.createLinearGradient(0,0,0,h)
  for (const [t,color] of [[0,'#04071e'],[.42,'#071538'],[.65,'#0c2953'],[.81,'#265a95'],[.94,'#918cbd'],[1,'#f3cbe3']])
    sky.addColorStop(t,color)
  c.fillStyle=sky; c.fillRect(0,0,w,h)
  c.globalCompositeOperation='lighter'
  const strip=canvas(4,320)
  const brush=strip.createLinearGradient(0,0,0,320)
  for(const [t,col] of [[0,'#37159300'],[.36,'#602c8235'],[.71,'#0ab68d80'],[.91,'#0cef95b7'],[.94,'#20ff9ae6'],[.965,'#10ca9648'],[1,'#1066af00']])
    brush.addColorStop(t,col)
  strip.fillStyle=brush; strip.fillRect(0,0,4,320)
  for(let j=0;j<3;j++){
    for(let i=0;i<w*2;i++){
      const u=i*PI/w-PI, a=4*u+j*4.4
      const fold=.95*sin(a*2+.74*cos(3*a))+.32*cos(7*a-.4)
      const x=i/2+30*fold, y=h-235-59*sin(a-.65)-76*j-34*cos(3*u)-28*sin(2*a+.46*fold)
      const size=173+67*j+62*sin(6*a)+55*rand()
      c.globalAlpha=(.04+.16*rand())*(.57+.38*sin(a*2.5)+.15*rand())/(1+j*.65)
      for(const p of [x,x<140?x+w:x-w]){
        if (p < -150 || p>w+150) continue
        c.setTransform(1,0,.34*cos(a)+.12,1,p,y)
        c.drawImage(strip.canvas,0,-size,3,size)
      }
    }
  }
  c.setTransform(1,0,0,1,0,0)
  for (let i=0;i<7700;i++) {
    const x=rand()*w,y=rand()*h
    if (rand()>sin(y/h*PI*.5)) continue
    const r=.23+pow(rand(),4)*1.12
    c.globalAlpha=.2+rand()*.64
    disc(c,x,y,r,'#dcf7ff')
    if (r>1.17){
      halo(c,x,y,11,'#a6edffab',.4,'#6cafff2e')
      line(c,x-3.2,y,x+3.2,y,.75,'#cefbff')
      line(c,x,y-5,x,y+5,.75,'#cefbff')
    }
  }
  c.globalAlpha=1
  const x=w*.520, y=h*.75, r=54
  c.translate(x,y); c.scale(1/cos(PI/8),1)
  halo(c,0,0,255,'#75d6ff',.34,'#1f549a7a')
  halo(c,0,0,120,'#e0faff',.61,'#6093ff66')
  c.globalCompositeOperation='source-over'
  const moon=c.createLinearGradient(0,-r,0,r)
  moon.addColorStop(0,'#fffef2');moon.addColorStop(1,'#abe7ff')
  disc(c,0,0,r,moon)
  c.save(); c.clip()
  for(let i=0;i<160;i++) {
    const u=(rand()*2-1)*r,v=(rand()*2-1)*r
    if (sin(u*.13)+cos(v*.21)+rand()>.63) disc(c,u,v,rand()*10,'#629feb1b')
  }
  c.restore()
  ring(c,0,0,r,'#fff',1.6)
  ring(c,0,0,r+10,'#effcff74',1)
  ring(c,0,0,r+15,'#effcff87',1.1,-.86,.55)
  ring(c,0,0,r+15,'#effcff87',1.1,2.28,3.69)
  for(const a of [0,PI,PI/2,-PI/2]) disc(c,cos(a)*(r+10),sin(a)*(r+10),2.1,'#fff')
  const map=texture(c)
  map.wrapS=T.RepeatWrapping
  const dome=new T.SphereGeometry(355,96,48)
  const uv=dome.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)-.25,uv.getY(i)*2-1)
  const skyMesh=new T.Mesh(dome,new T.MeshBasicMaterial({map,fog:false,side:T.BackSide,depthWrite:false}))
  skyMesh.renderOrder=50
  scene.add(skyMesh)
  return skyMesh
}

function paving(scene) {
  const S=2048,c=canvas(S),rand=stream(32321)
  c.fillStyle='#212f46'; c.fillRect(0,0,S,S)
  // Each block has a different chipped silhouette, then a bevel and veins.
  const grid=128
  for(let row=0;row<16;row++){
    const y=row*grid
    for(let col=0;col<16;){
      const count=rand()>.42&&col<15?2:1
      const x=col*grid, w=grid*count,h=grid
      col+=count
      c.save();c.translate(x,y)
      const chip=()=>1+pow(rand(),2)*16
      const shape=[[chip(),1],[w-chip(),1],[w-1,chip()],[w-1,h-chip()],[w-chip(),h-1],[chip(),h-1],[1,h-chip()],[1,chip()]]
      const g=c.createLinearGradient(0,0,w,h), l=34+rand()*8
      g.addColorStop(0,'hsl(215,28%,'+(l+9)+'%)')
      g.addColorStop(1,'hsl(219,31%,'+l+'%)')
      poly(c,shape,g)
      c.clip()
      poly(c,shape,null,'#273958b8',7)
      c.translate(2,2);poly(c,shape,null,'#d7faff96',3)
      for(let i=0;i<24;i++){
        const u=rand()*w,v=rand()*h,s=rand()*24
        poly(c,[[u,v],[u-s*1.5,v+rand()*8],[u-s,v-4]],rand()>.45?'#daedff0e':'#0e214113')
      }
      if (rand()>.49) {
        let u=rand()*w,v=rand()>.5?0:h,d=v?-1:1
        for(let i=0;i<5;i++){
          let a=u+(rand()-.57)*28,b=v+d*rand()*17
          line(c,u,v,a,b,3-i*.55,'#1b2d4f88')
          line(c,u+1,v+1,a+1,b+1,.9,'#defaff6b')
          u=a;v=b
        }
      }
      c.restore()
    }
  }
  // Inlaid brass track along each edge, and a faded direction rose.
  c.save()
  c.translate(S/2,S/2)
  for (const d of [-1,1]){
    c.save(); c.scale(d,1)
    for(const x of [697,709,745,752]) line(c,x,-S/2,x,S/2,4,'#ddc49193')
    for(let y=-S/2;y<=S/2;y+=128) {
      poly(c,[[727,y-40],[747,y],[727,y+40],[707,y]],'#3a5777','#e1ce9c93',3)
      poly(c,[[727,y-23],[735,y],[727,y+23],[719,y]],'#96cad8b0')
    }
    c.restore()
  }
  for(const r of [185,192,221,225]) ring(c,0,0,r,'#b9dae666',3)
  for(let i=0;i<8;i++){
    const s=i%2?125:280
    poly(c,[[0,-s],[28,-54],[0,-85],[-28,-54]],'#23385550','#b1d1e677',3)
    line(c,0,-s,0,-86,2,'#b1d1e687')
    c.rotate(PI/4)
  }
  for(const r of [25,34]) ring(c,0,0,r,'#b4d7ff82',3)
  c.restore()

  // Periodic layered noise for streaks of wind-blown snow.
  const frost=canvas(768),img=frost.createImageData(768,768)
  const layers=[4,8,16,32,64,256].map(n=>({n,a:Float32Array.from({length:n*n},()=>rand()-.5)}))
  function value(l,x,y){
    const {n,a}=l
    x*=n;y*=n
    const u=x|0,v=y|0,U=(u+1)%n,V=(v+1)%n
    x-=u;y-=v
    return (1-y)*((1-x)*a[v*n+u]+x*a[v*n+U])+y*((1-x)*a[V*n+u]+x*a[V*n+U])
  }
  for(let j=0,k=0;j<768;j++) for(let i=0;i<768;i++,k+=4){
    const x=i/768,y=j/768,edge=abs(x*2-1)
    let f=0,s=.69
    for(const l of layers){f+=s*value(l,x,y);s*=.75}
    f+=.185*rand()+max(0,edge-.4)*1.02
    img.data[k]=190; img.data[k+1]=224; img.data[k+2]=255
    img.data[k+3]=min(248,max(0,(f-.24)*406+(f>.51?93:13)))
  }
  c.globalCompositeOperation='source-over'
  frost.putImageData(img,0,0); c.drawImage(frost.canvas,0,0,S,S)
  for(let i=0;i<42000;i++) {
    const x=rand()*S,y=rand()*S
    c.fillStyle=rand()>.5?'#b0dbff55':'#22345529';c.fillRect(x,y,rand()*4,rand()*1.6)
  }
  for (const x of [0,S]) {
    for(let j=0;j<=4;j++)halo(c,x,j*S/4,264,'#0d1846e8',.5,'#13234a95')
    c.globalCompositeOperation='lighter'
    halo(c,x,S/2,500,'#ff8b38ba',.45,'#ff722957')
    c.globalCompositeOperation='source-over'
  }
  const map=texture(c,true); map.repeat.y=6;map.anisotropy=8
  const floor=new T.Mesh(new T.PlaneGeometry(20,120),new T.MeshPhongMaterial({map,shininess:16,specular:0x384979}))
  floor.rotation.x=-PI/2;scene.add(floor)
}

const snow=0xd5f3ff, deep=0x172441, rock=0x334c72, slate=0x57729b,
  gold=0xe5b678, brass=0xac7245
const rune=z=>z>0?0x64eaff:z<0?0xff7863:0xb1faff

function granite() {
  const rand=stream(110), c=canvas(512)
  c.fillStyle='#f4f8ff';c.fillRect(0,0,512,512)
  for(let i=0;i<18000;i++) {
    const x=rand()*512,y=rand()*512,n=pow(rand(),3)
    const a=n*14+2,b=n*3.5+1
    poly(c,[[x,y],[x+a,y+b],[x-a*.25,y+b*2]],rand()>.3?'#27457517':'#fff4')
  }
  for(let i=0;i<90;i++) {
    const x=rand()*512,y=rand()*512
    line(c,x,y,x+39*rand(),y+5*rand(),1.3,'#8398aa34')
  }
  return texture(c,true)
}

// Static architecture is batched by shader. Tapered blocks, pillars and braces
// write their faces directly into a single vertex stream.
function masonry(scene,material) {
  const p=[],c=[], palette=new Map(), lit=material.isMeshLambertMaterial,shades=new Map()
  function vertex(v,col){
    p.push(...v)
    let rgb=palette.get(col)
    if(!rgb){
      rgb=(col.isColor?col:new T.Color(col)).toArray()
      palette.set(col,rgb)
    }
    c.push(...rgb)
  }
  function tri(a,b,d,color,c1=color,c2=color) {
    vertex(a,color);vertex(b,c1);vertex(d,c2)
  }
  function quad(a,b,c,d,col,col2=col) {
    tri(a,b,c,col,col,col2); tri(a,c,d,col,col2,col2)
  }
  function hull(l,u,col,top,bottom=false){
    const n=l.length
    if(lit&&!shades.has(col))shades.set(col,new T.Color(col).multiplyScalar(.58))
    const base=lit?shades.get(col):col
    for(let i=0;i<n;i++) quad(l[i],l[(i+1)%n],u[(i+1)%n],u[i],base,col)
    for(let i=1;i<n-1;i++) {
      if(top) tri(u[0],u[i],u[i+1],top)
      if(bottom) tri(l[0],l[i+1],l[i],col)
    }
  }
  function box(x,y,z,w,h,d,col,W=w,D=d,dx=0,dz=0,top=col) {
    const row=(a,b,c,s,r)=>[[a-s/2,b,c+r/2],[a+s/2,b,c+r/2],[a+s/2,b,c-r/2],[a-s/2,b,c-r/2]]
    hull(row(x,y,z,w,d),row(x+dx,y+h,z+dz,W,D),col,top,true)
  }
  function pillar(x,y,z,r,h,t,col,n=8,top=col,dx=0,dz=0) {
    const a=[],b=[]
    for(let i=0;i<n;i++){
      const q=TAU*(i+.5)/n
      a.push([x+sin(q)*r,y,z+cos(q)*r])
      b.push([x+dx+sin(q)*t,y+h,z+dz+cos(q)*t])
    }
    if(!r||!t) {
      for(let i=0;i<n;i++){
        if(!t) tri(a[i],a[(i+1)%n],b[i],col)
        else tri(a[i],b[(i+1)%n],b[i],col)
      }
    } else hull(a,b,col,top,t>r)
  }
  function beam(a,b,w,col,r=w) {
    const diff=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)).normalize()
    const ax=new T.Vector3().crossVectors(diff,abs(diff.y)>.97?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
    const az=new T.Vector3().crossVectors(ax,diff)
    const row=(p,s)=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([u,v])=>
      new T.Vector3(...p).addScaledVector(ax,u*s*.5).addScaledVector(az,v*s*.5).toArray())
    hull(row(a,w),row(b,r),col,col)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    if(lit){
      g.computeVertexNormals()
      const uv=new Float32Array(p.length*2/3),normals=g.attributes.normal.array
      for(let i=0,k=0;i<p.length;i+=3,k+=2) {
        const x=p[i],y=p[i+1],z=p[i+2],nx=abs(normals[i]),ny=abs(normals[i+1]),nz=abs(normals[i+2])
        uv[k]=(nx>nz?z:x)*.43;uv[k+1]=(ny>nx&&ny>nz?z:y)*.43
        // Warm light falls on both the sides and the upper rims of the braziers.
        const dx=abs(x)-10.73,dy=y-2.9,dz=abs(z)%20-10
        const ambient=max(0,1-(dx*dx+dy*dy+dz*dz)*.072)
        if(ambient>0){
          c[i]+=.74*ambient**3;c[i+1]+=.224*ambient**3;c[i+2]+=.045*ambient**3
        }
      }
      g.setAttribute('uv',new T.BufferAttribute(uv,2))
    }
    const mesh=new T.Mesh(g,material);scene.add(mesh)
    return mesh
  }
  return {box,pillar,tri,quad,beam,finish}
}

function mountains(scene,stone,glow) {
  const rand=stream(594)
  const ranges=masonry(scene,new T.MeshBasicMaterial({fog:false,vertexColors:true,side:T.DoubleSide}))
  const {pillar}=stone
  // The two mountain ranges have separate atmospheric perspective, so the
  // playable lane can use denser fog without losing the distant silhouettes.
  for(let layer=0;layer<2;layer++) {
    const n=layer?34:46
    const mist=new T.Color(layer?0x638bbc:0x858fc7)
    const tint=new T.Color(layer?0x162f64:0x474a8e)
    for(let i=0;i<n;i++){
      const a=(i+rand()*.8)*TAU/n, dist=layer?126+rand()*24:198+rand()*23
      const x=sin(a)*dist, z=-cos(a)*dist
      const height=dist*(.065+rand()*.13+abs(sin(a))*(.21+rand()*.25))*(layer?.86:1)
      const r=dist*(.16+.12*rand())
      const tip=[x+(rand()-.5)*r*.44,height,z]
      const points=14, rings=[]
      const angles=Array.from({length:points},(_,k)=>TAU*(k+rand()*.3)/points)
      const sizes=angles.map(()=>.57+.51*rand())
      for(let j=0;j<4;j++) {
        const s=[.07,.27,.71,1.25][j]
        const ring=angles.map((q,k)=>{
          const rad=r*s*sizes[k]*(.78+.39*rand())
          return [tip[0]+(x-tip[0])*s+sin(q)*rad,height*(1-s*(.87+.44*rand()))-(j===3?80:0),z+cos(q)*rad]
        })
        rings.push(ring)
      }
      for(let j=0;j<4;j++)for(let k=0;k<points;k++){
        const m=(k+1)%points,A=j?rings[j-1][k]:tip,B=j?rings[j-1][m]:tip,C=rings[j][m],D=rings[j][k]
        const light=max(0,min(1,.46-.38*cos(1.1+angles[k])+rand()*.49-.24))
        const ice=rand()>.18+j*.26 || (light>.74 && j<3)
        const col=ice?
          new T.Color(layer?0x4b78ba:0x6b87c5).lerp(new T.Color(0xc2e4ff),pow(light,2)):
          tint.clone().lerp(new T.Color(0x708dcc),light*.72)
        const shaded=col.clone().lerp(mist,[.065,.23,.46,1][j])
        col.lerp(mist,[.02,.05,.16,.47][j])
        ranges.tri(A,C,D,col,shaded,shaded)
        if(j)ranges.tri(A,B,C,col,col,shaded)
      }
    }
  }
  ranges.finish()
  function pine(x,y,z,h) {
    for(let j=0;j<4;j++){
      const r=h*(.23-.033*j),a=y+h*j*.205
      pillar(x,a,z,r,h*.43,0,0x203d52,6)
      pillar(x,a+h*.064,z,r*.95,h*.39,0,snow,6)
    }
  }
  // Wooded cliffs, ice needles and distant hilltop villages.
  for(const d of [-1,1]) for(let i=0;i<17;i++){
    const x=d*(30+rand()*43),z=i*14-112+rand()*10, y=rand()*27-15
    const r=5+rand()*10
    pillar(x,-60,z,r*1.5,60+y,r,rock,7)
    pillar(x,y-.1,z,r+.48,1.2,r*.9,snow)
    for(let j=0;j<7;j++){
      const a=TAU*rand(),dx=cos(a),dz=sin(a),w=r*.37
      const u=x+r*dx,v=z+r*dz,b=y+rand()*9-9
      pillar(u,-49,v,r*.56,49+b,w,slate,5,snow,dx,dz)
      pillar(u+dx,b,v+dz,w*1.03,.72,w*.86,snow,5)
      pillar(u+dx*3,b-12,v+dz*3,0,12,w*.29,0x86d3ff,5)
    }
    for(let j=0;j<12;j++){
      const a=rand()*TAU,l=rand()*r*.82
      pine(x+l*sin(a),y+.7,z+l*cos(a),2+rand()*7)
    }
    if(i%3===0){
      for(let j=0;j<4;j++) {
        const u=x+(rand()-.5)*r,v=z+(rand()-.5)*r,h=4+rand()*18
        pillar(u,y,v,2.4,h,1.95,deep)
        pillar(u,y+h,v,2.65,.5,2.65,snow)
        pillar(u,y+h+.5,v,2.5,8,.27,deep)
        pillar(u,y+h+8.5,v,.47,1.5,0,gold)
        pillar(u,y+h-3.53,v,2.18,.4,2.1,slate)
        for(let k=-1;k<=1;k++){
          const p=-d*1.4+k*.78
          glow.box(u+1.86*sin(p),y+h-2.7,v+1.86*cos(p),.32,1.74,.32,0xffd190)
          if(h>9)glow.box(u+1.98*sin(p),y+h-8.2,v+1.98*cos(p),.19,3,.19,0xffc569)
        }
      }
    }
  }
}

// Tall stone pylons carry heavy sculpted fins and an inner shaft of light.
function pylon(rockwork,lights,x,y,z,h,d) {
  const {pillar,box,beam}=rockwork,s=h/11,c=rune(z)
  const post=(a,b,w,f,col,top)=>pillar(x,y+a*s,z,w*s,b*s,f*s,col,8,top)
  post(-8,9.6,2.9,2.4,rock)
  post(1.5,.32,2.7,2.8,deep); post(1.82,.36,2.67,2.18,slate,snow)
  post(2.15,4.62,1.88,1.35,rock)
  post(5.94,1,1.57,2.14,deep); post(6.8,.32,2.17,2.22,gold)
  post(7.12,.29,2.3,2.04,snow)
  post(7.37,.3,1.52,1.49,deep)
  lights.pillar(x,y+s*7.57,z,.65*s,2.8*s,.39*s,c,6)
  post(9.47,.5,1.82,1.26,brass); post(9.8,4.3,1.38,.1,deep)
  post(10.52,.16,1.24,1.18,gold)
  post(13.18,1.67,.42,0,gold)
  post(13.11,.22,.55,.55,gold)
  const lens=x-d*1.82*s
  box(x-d*1.48*s,y+3.55*s,z,.67*s,2.96*s,1.33*s,deep,.5*s,1.54*s,.13*d*s)
  lights.pillar(lens,y+s*4.51,z,0,.87*s,.39*s,c,5)
  lights.pillar(lens,y+s*5.38,z,.39*s,.87*s,0,c,5)
  for(const sign of [-1,1]){
    const v=z+sign*1.61*s
    box(x,y+s*2,v,.91*s,4.15*s,.7*s,deep,.55*s,.7*s,0,-sign*.37*s)
    lights.box(x,y+s*2.55,v+.36*sign*s,.14*s,3.25*s,.05*s,c,.14*s,.05*s,0,-sign*.29*s)
    for(const face of [-1,1]){
      const X=x+face*.86*s
      pillar(X,y+s*7.3,z+sign*.85*s,.33*s,2.64*s,.16*s,rock,5)
      box(X,y+s*6.2,v-.32*sign*s,.58*s,5.48*s,.85*s,slate,.2*s,.12*s,face*.74*s,1.2*sign*s)
      box(X,y+s*7.35,v-.04*sign*s,.7*s,.32*s,.79*s,brass)
      box(X+face*.56*s,y+s*10.35,v+.58*sign*s,.39*s,1.72*s,.38*s,gold,0,0,face*.22*s,.36*sign*s)
      const foot=[X,y+2.05*s,v],knee=[X+.64*face*s,y+3.25*s,v+.42*sign*s]
      beam(foot,knee,.47*s,slate,.38*s)
      beam(knee,[X+.44*face*s,y+6.82*s,v-.1*sign*s],.38*s,slate,.15*s)
      pillar(knee[0],knee[1],knee[2],.35*s,.22*s,.29*s,gold,5)
    }
    const p=[x-d*2.1*s,y+4*s,z],q=[x-d*1.71*s,y+5.48*s,z+sign*.76*s]
    beam(p,q,.26*s,gold)
    beam(q,[x-d*2*s,y+6.72*s,z],.25*s,gold)
  }
}

function citadels(stone,lights) {
  const {box,pillar,beam}=stone
  for(const d of [-1,1]){
    const z=68*d,c=rune(z)
    box(0,-12,d*64,25,12,9,rock,25,9,0,0,snow)
    box(0,-18,z,62,26,4,deep)
    box(0,8,z,62,.44,5,brass,62,5,0,0,snow)
    for(let i=-8;i<=8;i++) {
      box(i*3.55,8.4,z,2.4,1.26,3,rock,1.6,2.5,0,0,snow)
      lights.box(i*3.55,1.2,z-d*2,.5,4,.4,0xffbd77)
    }
    for (const side of [-1,1]) {
      pylon(stone,lights,side*7.2,0,z-d*2,14,side)
      pylon(stone,lights,side*20,0,z+3*d,21,side)
      const b=[side*5,5,z-d*3.86],u=[0,11.8,z-d*3.86]
      beam(b,u,2.16,rock)
      beam([side*5,4.5,z-d*5],[0,11.1,z-d*5],.27,gold)
      for(let i=0;i<4;i++){
        const x=side*(3+i*5.5),y=11+sin(i*3.66+.2)*4+6*i,v=d*(91+cos(i*4)*7)
        pillar(x,-25,v,8,25+y,4.1,rock)
        pillar(x,y,v,4.8,.75,4.93,gold,8,snow)
        pillar(x,y+.86,v,4.58,10,0,deep)
        lights.box(x,y-6,v-3.83*d,.71,4.8,.3,c)
      }
    }
    box(0,-2,z-d*3,9,7,2,0x111b37)
    box(0,5,z-d*3,9,6.3,2,0x111b37,0,2)
    for(const side of [-1,1]) {
      lights.beam([side*2.9,0,d*63.8],[side*2.9,4.75,d*63.8],.15,c)
      lights.beam([side*2.9,4.75,d*63.8],[0,8.8,d*63.8],.15,c)
    }
    for(let i=0;i<24;i++) {
      const point=j=>[4.2*sin(TAU*j/24),12.8+4.2*cos(TAU*j/24),d*62]
      beam(point(i),point(i+1),.38,gold)
      lights.beam(point(i),point(i+1),.42,c)
    }
    lights.pillar(0,10,d*62,0,2.8,1.15,c,5)
    lights.pillar(0,12.8,d*62,1.15,2.8,0,c,5)
  }
}

function bridge(scene,stone,lights) {
  const rand=stream(8859),{box,pillar,beam}=stone
  const fires=[],flags=[]
  for(const d of [-1,1]){
    const x=d*10.73
    box(x,-7,0,1.5,6.99,120,rock,1.5,120,0,0,snow)
    for(let z=-60;z<60;z+=5){
      const len=4.33,center=z+2.5
      const h=(abs(center)%20===2.5?.55:.83)+.1*rand()
      box(x,-.55,center,1.52,h+.52,len,rock,1.03,len)
      box(x,h-.17,center,1.31,.19,len,slate)
      box(x,h+.02,center,1.35,.165,len,snow,1.18,len-.16)
      box(x-d*.68,h-.19,center,.04,.059,len,gold)
      for(let j=-1;j<=1;j++){
        const f=center+j*1.25
        for(const side of [-1,1]){
          const b=[x-d*.57,h+.015,f+side*.44]
          beam(b,[x-d*.712,.12,f],.128,deep)
        }
        const shift=rand()*.54,size=.25+rand()*.3
        pillar(x-d*.66,h+.08-size,f+shift,0,size,.12,0xafeaff,4)
      }
      for(let j=0;j<10;j++){
        const v=center+(rand()-.5)*len,r=rand()*.105
        pillar(x-d*.69,h-.4-r*2.7,v,0,.48+r*2.66,r,0x9ad6f4,5)
      }
    }
    for(let z=-60;z<=60;z+=5) {
      const torch=abs(z)%20===10
      pillar(x,-6,z,1.39,6.22,1.02,deep)
      pillar(x,.18,z,.84,.78,.635,rock)
      pillar(x,.94,z,.74,.205,.82,deep)
      pillar(x,1.14,z,.8,.085,.8,brass)
      const p=x-.78*d
      for(const side of [-1,1]) {
        beam([p,.2,z],[p,.59,z+.3*side],.096,gold)
        beam([p,.59,z+.3*side],[p,.99,z],.096,gold)
      }
      lights.pillar(p-.02*d,.39,z,0,.22,.113,rune(z),4)
      lights.pillar(p-.02*d,.61,z,.113,.22,0,rune(z),4)
      if(!torch) pillar(x,1.22,z,.87,.18,.69,snow)
      else {
        pillar(x,1.21,z,.71,.37,.47,rock)
        pillar(x,1.56,z,.53,.17,.48,gold)
        pillar(x,1.73,z,.5,.46,.89,deep)
        pillar(x,2.14,z,.88,.14,.96,gold)
        lights.pillar(x,2.26,z,.81,.075,.73,0xff9722)
        for(let j=0;j<8;j++){
          const a=j*PI/4
          beam([x+.4*sin(a),1.64,z+.4*cos(a)],[x+sin(a),2.58,z+cos(a)],.2,brass,.05)
        }
        fires.push([x,z])
      }
    }
    for(const z of [-40,0,40]){
      pylon(stone,lights,d*13.13,0,z,z===0?10.5:8.3,d)
      for(const dir of [-1,1]){
        // A sagging suspension cable with brass bindings.
        const point=u=>[d*(12.25-u),1.4+4.3*pow(1-u,2),z+dir*(u*13+2)]
        for(let j=0;j<17;j++) {
          beam(point(j/17),point((j+1)/17),.122,deep)
          if(j%3===1)beam(point(j/17),point((j+.25)/17),.174,brass)
        }
      }
    }
    for(const z of [-55,-35,-15,15,35,55]) {
      const v=11.65*d
      pillar(v,-1,z,.56,3.35,.28,deep)
      pillar(v,2.14,z,.18,4.9,.128,brass)
      for (const h of [2.13,2.45,6.29,6.65]) pillar(v,h,z,.27,.13,.24,gold)
      pillar(v,6.99,z,.27,.97,0,gold,5)
      beam([v+.36*d,6.48,z-.17],[d*9.36,6.48,z+1.06],.133,gold)
      flags.push([d,z])
    }
    // Low drifts feather the edge of the pavement into the stonework.
    let last
    for(let i=0;i<=360;i++){
      const z=i/3-60,b=.5+.26*sin(z*1.7)+.23*sin(z*.61)+.33*rand()
      const cur=[[10.25*d,.15+rand()*.22,z],[(9.94-.25*b)*d,.052+.155*b,z],[(9.84-b)*d,-.02,z]]
      if(last)for(let j=0;j<2;j++)stone.quad(cur[j],last[j],last[j+1],cur[j+1],j?snow:0xbad6f5)
      if(rand()>.6)pillar((9.78-b)*d,0,z,.04+rand()*.28,.03+rand()*.115,.05,snow,5)
      last=cur
    }
  }
  return {fires,flags}
}

function hangingBanners(scene,flags,clock) {
  const c=canvas(512)
  for(let j=0;j<2;j++){
    c.save();c.translate(j*256,0)
    const fabric=c.createLinearGradient(0,0,256,0)
    for(let i=0;i<=32;i++){
      const light=32+sin(i*.55)*7+sin(i*.91)*4
      fabric.addColorStop(i/32,'hsl('+(j?197:347)+',80%,'+light+'%)')
    }
    const gold='#ffdfa4'
    poly(c,[[0,0],[256,0],[256,440],[128,512],[0,440]],fabric)
    poly(c,[[12,0],[244,0],[244,431],[128,497],[12,431]],null,gold,5)
    poly(c,[[28,0],[228,0],[228,391],[128,452],[28,391]],null,'#ffdd9088',2)
    c.translate(128,218)
    for (const d of [-1,1]){
      c.save(); c.scale(d,1)
      poly(c,[[0,-137],[19,-39],[87,-63],[56,-11],[26,-7],[0,89]],gold)
      poly(c,[[87,-15],[52,33],[30,39],[20,67],[57,51]],gold)
      poly(c,[[0,175],[42,83],[14,115],[0,101]],gold)
      c.restore()
    }
    poly(c,[[0,-61],[14,-10],[0,32],[-14,-10]],j?'#126596':'#982842')
    c.restore()
  }
  const mat=new T.MeshBasicMaterial({map:texture(c),side:T.DoubleSide,alphaTest:.36})
  const g=new T.PlaneGeometry(1,1,8,14)
  const pos=[],uv=[],idx=[]
  for(const [d,z] of flags){
    const start=pos.length/3
    for(let i=0;i<g.attributes.uv.count;i++) {
      const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i)
      pos.push(d*(11.48-1.79*u),2.96+3.54*v,z+.075+u*.84)
      uv.push((u+Number(z>0))*.5,v)
    }
    for (const i of g.index.array)idx.push(start+i)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.deleteAttribute('normal');g.setIndex(idx)
  mat.onBeforeCompile=shader=>{
    shader.uniforms.elapsed=clock
    shader.vertexShader='uniform float elapsed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float wind=position.z*3.9+position.y*1.8+elapsed*3.;
      transformed.z+=(1.-uv.y)*(.32+.25*sin(wind)+.16*sin(wind*.41));
      transformed.x+=.12*(1.-uv.y)*cos(wind);
      transformed.y+=.067*(1.-uv.y)*sin(wind*1.6);
    `)
  }
  scene.add(new T.Mesh(g,mat))
}

function pyres(scene,fires,clock) {
  const rand=stream(5098)
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const shapes=masonry(scene,mat)
  const glow=canvas(128)
  halo(glow,64,64,64,'#ffc456ff',.35,'#ff5f095a')
  const soft=texture(glow)
  const sprites=[]
  for(const [x,z] of fires) {
    const s=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
    s.position.set(x,2.96,z)
    scene.add(s); sprites.push(s)
    for(let i=0;i<14;i++){
      const a=i*2.4, r=.61*sqrt(i/14), h=(1-r)*1.3+.54*rand()
      const u=x+sin(a)*r,v=z+cos(a)*r
      shapes.pillar(u,2.32,v,.16+rand()*.18,h,0,i%2?0xff8416:0xffaa16,5,null,.3,.14)
      shapes.pillar(u,2.34,v,.21,h*.72,0,0xffec8a,5,null,.07,-.1)
      shapes.pillar(u,3.1+rand()*1.47,v,.032,.13,0,0xffdb73,3)
    }
  }
  mat.onBeforeCompile=shader=>{
    shader.uniforms.elapsed=clock
    shader.vertexShader='uniform float elapsed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float h=position.y-2.32;
      float u=position.z*3.2+position.x*5.+elapsed*5.;
      transformed.x+=h*(.1*sin(u)+.07*sin(u*2.31));
      transformed.y+=h*(.15*sin(u*.78)+.16*sin(u*1.81));
    `)
  }
  shapes.finish()
  return t=>{
    sprites.forEach((s,i)=>{
      const w=5.5+.18*sin(13*t+i)+.26*cos(8*t+2.3*i)
      s.scale.set(w,w*1.09,1)
    })
  }
}

export function createWorld(scene) {
  scene.fog=new T.FogExp2(0x709bce,.0133)
  const sun=new T.DirectionalLight(0xffeee3,1.56),rim=new T.DirectionalLight(0x86e4ff,1.15)
  sun.position.set(-5,7,4); rim.position.set(3,1,-5)
  scene.add(new T.HemisphereLight(0xe4f2ff,0x8792cb,1.94),sun,rim)
  const sky=nightSky(scene)
  paving(scene)
  const stone=masonry(scene,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:granite()}))
  const lights=masonry(scene,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
  mountains(scene,stone,lights)
  citadels(stone,lights)
  const {fires,flags}=bridge(scene,stone,lights)
  stone.finish();lights.finish()
  const clock={value:0}
  hangingBanners(scene,flags,clock)
  const updateFires=pyres(scene,fires,clock)
  return function updateWorld(t,dt,camPos) {
    sky.position.copy(camPos)
    clock.value=t
    updateFires(t)
  }
}
