import * as T from 'three'
import {group, mesh, glow, V} from './shapes.js'

const {sin,cos,PI,pow}=Math
const turn=PI*2
const mix=T.MathUtils.lerp
const dye=(color,shine=0)=>[...new T.Color(color).toArray(),shine]
const night=dye(0x111c4d), violet=dye(0x52369f), sea=dye(0x1262a2)
const indigo=dye(0x252677), pearl=dye(0x92f0ff,.16), ice=dye(0x527acc)
const teal=dye(0x00cfe7,.41), gold=dye(0xfbb351,.25), amber=dye(0x9a4e1c)
const shine=dye(0xffed9a,1), star=dye(0x91ffff,1), arc=dye(0x36dfff,.85)
const blend=(a,b,f)=>a.map((n,i)=>mix(n,b[i],f))

// A section gives the distance from the shoulders, half breadth, height of
// the back and height of the keel. All armour markings follow this surface.
const hull=[
  [-8.7,.025,-.09,-.15],[-8.58,.69,.21,-.59],[-8.25,1.31,.54,-1.05],
  [-7.55,1.99,1.14,-1.52],[-6.53,2.44,1.59,-1.91],[-5.35,2.78,1.99,-2.23],
  [-4,3,2.32,-2.41],[-2.4,3.09,2.48,-2.45],[-1,2.98,2.45,-2.38],
  [.5,2.8,2.33,-2.17],[2,2.47,2.05,-1.89],[3.5,2.14,1.78,-1.52],
  [5,1.74,1.48,-1.17],[6.5,1.29,1.15,-.88],[8,.9,.89,-.7],
  [9.24,.64,.65,-.58],[10.25,.53,.52,-.47],[11.17,.68,.32,-.27],[11.67,.036,.02,-.01]
]
function skin(z,a,offset=0){
  let i=1
  while(i<hull.length-1&&z>hull[i][0])i++
  const prev=hull[i-1],next=hull[i]
  const f=(z-prev[0])/(next[0]-prev[0])
  const w=mix(prev[1],next[1],f)
  const top=mix(prev[2],next[2],f),bottom=mix(prev[3],next[3],f)
  return [(w+offset)*cos(a),(top+bottom)*.5+((top-bottom)*.5+offset)*sin(a),z]
}
function palette(y){
  if(y<-.39)return blend(ice,pearl,(-y-.39)/.61)
  if(y<-.29)return blend(ice,teal,(y+.39)*10)
  if(y<0)return blend(teal,sea,(y+.29)/.29)
  if(y<.45)return blend(sea,night,y/.45)
  return blend(night,indigo,(y-.45)/.55)
}

// One indexed surface for the body, eyes, fins and gold filigree. The fourth
// colour channel selects the glowing veins independently of the skin.
function sculpt(){
  const xyz=[],colors=[],indices=[]
  function sheet(uCount,vCount,sample){
    const start=xyz.length/3,row=vCount+1
    for(let i=0;i<=uCount;i++){
      for(let j=0;j<=vCount;j++){
        const [pos,col]=sample(i/uCount,j/vCount,i,j)
        xyz.push(...pos)
        colors.push(...col)
        if(i&&j){
          const p=start+i*row+j
          indices.push(p-row-1,p-row,p,p-row-1,p,p-1)
        }
      }
    }
  }
  function thread(points,width,col,sides=5){
    const path=points.map(p=>V(...p))
    let previous=V(0,1,0)
    const rings=path.map((point,i)=>{
      const tangent=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize()
      if(Math.abs(tangent.dot(previous))>.99)previous=V(1,0,0)
      const a=V().crossVectors(tangent,previous).normalize()
      const b=V().crossVectors(a,tangent).normalize()
      previous=b
      const r=typeof width==='number'?width:width[i]
      return v=>point.clone().addScaledVector(a,r*sin(turn*v)).addScaledVector(b,r*cos(turn*v)).toArray()
    })
    sheet(path.length-1,sides,(u,v,i)=>[rings[i](v),col])
  }
  function orb([x,y,z],w,h,d,col,n=10){
    sheet(n,n,(u,v)=>{
      const a=PI*(u-.5),b=turn*v
      return [[x+w*cos(a)*sin(b),y+h*sin(a),z+d*cos(a)*cos(b)],col]
    })
  }
  function lineOnSkin(side,z1,z2,curve,r,col,n=21){
    const points=[]
    for(let i=0;i<=n;i++){
      const u=i/n
      const p=skin(mix(z1,z2,u),curve(u),r*.52)
      p[0]*=side
      points.push(p)
    }
    thread(points,r,col,4)
  }
  sheet(hull.length-1,48,(u,v,i)=>{
    const a=turn*v
    return [skin(hull[i][0],a),palette(sin(a))]
  })

  // Pleats on the throat narrow and meet at the keel.
  for(let j=-6;j<=6;j++){
    lineOnSkin(1,-8.45,3.8-Math.abs(j)*.64,u=>-PI/2+j*.163*(1-.83*u*u),.032,j%2?ice:pearl)
  }
  for(const side of [-1,1]){
    const jaw=u=>-.018-.37*sin(u*PI*.92)-.15*u
    lineOnSkin(side,-8.68,-3.05,jaw,.084,night)
    lineOnSkin(side,-8.66,-3.08,u=>jaw(u)-.073,.038,shine)
    lineOnSkin(side,-8.68,-4.91,u=>.08+.184*u+.079*sin(u*PI),.085,gold)
    lineOnSkin(side,-7.99,-3.48,u=>.05+.29*u+.06*sin(u*PI),.046,arc)
    // A dark almond and nested gold, ice and obsidian rings form the eye.
    const [x,y,z]=skin(-4.8,-.05,.02)
    orb([side*x,y,z],.15,.39,.68,night)
    orb([side*(x+.096),y,z],.14,.294,.367,gold)
    orb([side*(x+.156),y,z-.03],.142,.241,.28,star)
    orb([side*(x+.23),y,z-.05],.092,.185,.095,night)
    orb([side*(x+.315),y+.083,z-.105],.044,.052,.052,star,6)
    lineOnSkin(side,-5.13,-1.65,u=>.079+.44*u*u,.083,gold)
    lineOnSkin(side,-4.27,3.04,u=>.015+.32*u+.068*sin(turn*u),.038,star)
    lineOnSkin(side,-3.45,8.19,u=>-.24+.18*sin(u*PI*1.48),.065,arc,30)
    lineOnSkin(side,-2.8,7.41,u=>-.318+.17*sin(u*PI*1.48),.033,shine,30)
    // Chevron scales run in three staggered rows along the mantle.
    for(let row=0;row<3;row++){
      for(let j=0;j<8;j++){
        const a=.45+row*.31,z=-3.08+j*1.31+row*.64
        lineOnSkin(side,z,z+1.29,u=>a+.18*Math.abs(u*2-1),.046,row===2?gold:teal,4)
        const p=skin(z+.61,a+.138,.046)
        p[0]*=side
        orb(p,.056,.075,.124,(row+j)%3?arc:shine,5)
      }
    }
    // Ceremonial tusks above the brow, arched toward the dorsal crest.
    for(let j=0;j<3;j++){
      const d=side*(1.3+j*.56),z=-6.3+j*.54
      const base=[d,1.1-j*.12,z],mid=[d*1.19,2.39-j*.31,z+.94]
      const elbow=[d*1.31,3.16-j*.37,z+2.19],tip=[d*1.38,3.79-j*.49,z+4.13-j*.27]
      thread([base,mid,elbow,tip],[.32,.235,.13,.008],j===1?indigo:gold,7)
      thread([base,mid,elbow,tip].map(([x,y,z])=>[x+side*.04,y+.16,z]),[.07,.08,.049,.003],j===1?arc:shine)
    }
    // Each fin has an elliptical section, gold leading edge, luminous
    // membrane and a curved trailing edge with an azure pinstripe.
    function fin(rows,baseColor,tipColor){
      sheet(rows.length-1,14,(u,v,i)=>{
        const [x,y,z,chord,thickness]=rows[i]
        const f=(1-cos(turn*v))/2
        const pos=[side*x,y+sin(turn*v)*thickness-f*.23*(1-u),z+f*chord]
        const color=blend(baseColor,tipColor,Math.max(f*.94,u**2))
        return [pos,color]
      })
      thread(rows.map(([x,y,z])=>[side*x,y,z]),rows.map(row=>.017+row[4]*.31),gold)
      thread(rows.map(([x,y,z,c],i)=>[side*x,y-.23*(1-i/(rows.length-1)),z+c]),.036,star)
      for(const face of [-1,1]){
        const seam=rows.map(([x,y,z,c,h],i)=>[side*x,y+face*h*.87-.055*(1-i/(rows.length-1)),z+.236*c])
        thread(seam,.045,arc)
      }
    }
    fin([[2.32,-.35,-2.25,3.24,.49],[3.43,-.33,-1.83,3.61,.42],[4.93,-.15,-1.46,3.92,.389],
      [6.68,.34,-.82,3.26,.31],[8.15,.8,.29,2.68,.21],[9.62,1.22,1.94,1.67,.128],
      [10.63,1.73,3.78,.65,.067],[11.14,1.98,5.2,.03,.01]],indigo,teal)
    for(let j=0;j<3;j++){
      const x=6.84-j*1.36,y=.38-j*.48,z=1.07+j*.09
      fin([[x-1.51,y-.33,z,1.28,.21],[x,y,z+.41,1.67,.198],[x+1.01,y+.15,z+1.36,1.68,.169],
        [x+1.71,y+.32,z+2.75,1.19,.104],[x+2.34,y+.44,z+4.81-j*.39,.03,.012]],violet,arc)
    }
    // Flukes curve forward at the centre and trail into long hooked tips.
    fin([[.02,.06,9.98,1.76,.32],[.79,0,10.08,2.34,.36],[1.91,.09,10.16,2.31,.34],
      [3.26,.42,10.49,2.02,.28],[4.71,.86,11.4,1.84,.179],[5.66,1.32,12.49,1.29,.1],
      [6.5,1.75,14.67,.04,.01]],indigo,teal)
    lineOnSkin(side,3.2,10.53,u=>.23+.74*u,.049,gold)
  }
  // Central crest and faceted forehead jewel.
  thread([[0,1,-7.45],[0,1.78,-6.83],[0,2.89,-5.88],[0,3.72,-4.23]],[.34,.46,.25,.014],gold,6)
  orb([0,1.67,-6.99],.24,.49,.28,star,6)
  const ridge=[[0,1.56,2],[0,2.49,3.4],[0,3.41,4.94],[0,3.4,5.99],[0,3.06,6.9]]
  sheet(4,10,(u,v,i)=>{
    const [x,y,z]=ridge[i]
    const f=.5+.5*cos(v*turn)
    return [[x+.4*(1-u)*sin(v*turn),y-f*(1-u)*2.43,z+f*(1-u)*2.94],blend(violet,sea,f)]
  })
  thread(ridge,[.104,.12,.104,.065,.01],gold)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

const motion=`
  uniform float whaleTime;
  vec3 swim(vec3 p){
    float tail=max(0.,p.z-0.3);
    float phase=1.79*whaleTime;
    float wave=phase-.26*min(tail,11.);
    p.y+=tail*.21*sin(wave);
    p.x+=tail*.064*sin(.71*phase-tail*.23);
    if(abs(p.x)>3.1 && p.z<8.){
      float span=abs(p.x)-3.1;
      float angle=.31*sin(phase-.18*span-.06*p.z)-.08;
      p.x=sign(p.x)*(3.1+span*cos(angle));
      p.y+=span*sin(angle);
    }
    return p;
  }
`

function skinMaterial(time){
  const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:21,specular:0x5a477a})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.whaleTime=time
    shader.vertexShader=motion+'varying float waveLight;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      vec3 transformed=swim(position);
      waveLight=0.67+0.33*sin(position.z*1.36-whaleTime*3.32+abs(position.x)*.35);
    `)
    shader.fragmentShader='varying float waveLight;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      totalEmissiveRadiance+=vColor.rgb*vColor.a*(.55+waveLight)+edge*vec3(.043,.183,.252);
    `)
  }
  return mat
}

export function createWhale(parent){
  const root=group(parent)
  const time={value:0}
  const body=mesh(root,sculpt(),skinMaterial(time))
  body.frustumCulled=false
  for(const side of [-1,1])glow(root,0x5afaff,3.27*side,-.22,-4.88,1.94,.49)
  glow(root,0x46fffe,0,1.92,-7.25,3.55,.8)
  return {root,time}
}
