import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const V=(...v)=>new T.Vector3(...v)
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
const paints=new Map()
export function paint(color,lit=true){
  const k=color+'-'+lit
  if(!paints.has(k)) paints.set(k,lit?new T.MeshPhongMaterial({color,flatShading:true,shininess:26,specular:0x35364b}):new T.MeshBasicMaterial({color}))
  return paints.get(k)
}
export function mesh(g,geo,m,x=0,y=0,z=0){
  const o=new T.Mesh(geo,typeof m==='number'?paint(m):m)
  o.position.set(x,y,z)
  g.add(o)
  return o
}
export function drum(g,m,y,rt,rb,h,n=12,x=0,z=0) {
  return mesh(g,new T.CylinderGeometry(rt,rb,h,n),m,x,y,z)
}
export function rod(g,m,a,b,r,r2=r,n=8) {
  const d=V(...b).sub(V(...a))
  const o=drum(g,m,0,r2,r,d.length(),n)
  o.position.copy(V(...a).addScaledVector(d,.5))
  o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())
  return o
}
export function ball(g,m,x,y,z,w,h=w,d=w,n=12){
  const o=mesh(g,new T.SphereGeometry(1,n,8),m,x,y,z)
  o.scale.set(w,h,d)
  return o
}
export function hoop(g,m,r,tube,y=0){
  const o=mesh(g,new T.TorusGeometry(r,tube,6,40),m,0,y)
  o.rotation.x=Math.PI/2
  return o
}
export function jewel(g,m,x,y,z,w,h=w,d=w){
  const o=mesh(g,new T.OctahedronGeometry(),m,x,y,z)
  o.scale.set(w,h,d)
  return o
}
// Bake static lit parts and luminous inlays into two vertex-coloured draws.
export function bake(g){
  const buckets=[[],[]]
  g.updateWorldMatrix(true,true)
  const inverse=g.matrixWorld.clone().invert()
  g.traverse(o=>{
    if(!o.isMesh)return
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    geo.deleteAttribute('uv')
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
    const colors=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3) o.material.color.toArray(colors,i)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    buckets[o.material.isMeshBasicMaterial?1:0].push(geo)
  })
  g.clear()
  buckets.forEach((geos,i)=>{
    if(!geos.length)return
    const mat=paint(0xffffff,!i).clone()
    mat.vertexColors=true
    mesh(g,mergeGeometries(geos),mat)
  })
  return g
}
let softMap
export function glow(g,color,x,y,z,size,opacity=.7){
  if(!softMap){
    const c=document.createElement('canvas')
    c.width=c.height=128
    const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
    for(const [p,v] of [[0,1],[.12,.78],[.34,.29],[.62,.08],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+v+')')
    ctx.fillStyle=grad
    ctx.fillRect(0,0,128,128)
    softMap=new T.CanvasTexture(c)
  }
  const s=new T.Sprite(new T.SpriteMaterial({map:softMap,color,opacity,depthWrite:false,blending:T.AdditiveBlending,transparent:true,fog:false}))
  s.position.set(x,y,z)
  s.scale.set(size,size,1)
  g.add(s)
  return s
}
