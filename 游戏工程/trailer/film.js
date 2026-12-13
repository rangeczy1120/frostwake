import * as T from 'three'
import { makeShots } from './shots.js'
import { finish } from './titles.js'
const W=innerWidth,H=innerHeight
const out=document.createElement('canvas')
out.width=W;out.height=H
const ctx=out.getContext('2d',{alpha:false})
ctx.setTransform(W/1920,0,0,H/1080,0,0)
ctx.imageSmoothingQuality='high'
const renderer=new T.WebGLRenderer({alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
renderer.setSize(W,H,false)
renderer.autoClear=false
const scene=new T.Scene(),cam=new T.PerspectiveCamera(59,16/9,.11,464)
const advance=makeShots(scene,cam)
const film=new T.WebGLRenderTarget(W,H,{
  samples:4,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,
  colorSpace:T.SRGBColorSpace
})
const post=new T.Scene(), screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
const shader=new T.ShaderMaterial({
  uniforms:{source:{value:film.texture},moment:{value:0},pull:{value:0},wild:{value:0}},
  vertexShader:'varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:[
  'uniform sampler2D source;',
  'uniform float moment, pull, wild;',
  'varying vec2 uv0;',
  'vec3 halo(vec2 u,float scale){vec3 v=textureLod(source,u,scale).rgb;return v*smoothstep(.32,.91,max(v.r,max(v.g,v.b)));}',
  'void main(){',
  ' vec2 d=uv0-.5;float r=dot(d,d);float a=r*pull;',
  ' vec2 u=.5+d*(.999-a*.165);',
  ' vec2 offset=d*(.00145+.018*a+.007*wild);',
  ' vec3 rgb=texture(source,u).rgb;',
  ' rgb.r=texture(source,u+offset).r;rgb.b=texture(source,u-offset).b;',
  ' if(pull>.025){',
  '   vec3 streak=vec3(0.);',
  '   for(int i=0;i<7;i++)streak+=texture(source,u-d*a*.044*float(i)).rgb;',
  '   rgb=mix(rgb,streak/7.,.73*pull);',
  ' }',
  ' vec3 glow=halo(u,3.3)*.16+halo(u,4.75)*.17+halo(u,6.1)*.18;',
  ' float Y=dot(rgb,vec3(.2126,.7152,.0722));',
  ' rgb=mix(vec3(Y),rgb,1.14);',
  ' rgb=pow(max(rgb,vec3(0.)),vec3(1.04,1.06,1.03))*vec3(1.055,1.005,.985);',
  ' rgb+=vec3(.001,.004,.011)*(1.-smoothstep(.0,.26,Y));',
  ' rgb+=glow*(1.-.7*rgb);',
  ' rgb*=1.-.46*smoothstep(.09,.44,r);',
  ' rgb+=wild*vec3(.015,.078,.095);',
  ' gl_FragColor=linearToOutputTexel(vec4(rgb,1.));',
  '}'].join('\n')
})
post.add(new T.Mesh(new T.PlaneGeometry(2,2),shader))
const pulls=[4,8,12,14,16,18,21,24,26,26.52,29,30,32,34,37,40,42,42.52,45,48,50,51,53,56,60,62.7,64,66.5,70,72,74,78,80,82,84,86,88,90,92,94,96,98,100,102,104,105,108]
const pulse=(t,a,d)=>Math.exp(-Math.abs(t-a)/d)
window.render=(t,dt,skip=false)=>{
  t=Number(t.toFixed(6))
  const card=t>=108||t>=16&&t<56&&(t-16)%8<2
  let shot
  if(!card)shot=advance(t,dt,skip)
  if(skip)return
  if(!card){
    renderer.setRenderTarget(film)
    renderer.clear();renderer.render(scene,cam)
    if(shot.eye){
      renderer.clearDepth()
      renderer.render(shot.hands.scene,shot.hands.camera)
    }
    renderer.setRenderTarget(null)
    const u=shader.uniforms
    u.moment.value=t
    u.pull.value=Math.max(...pulls.map(a=>pulse(t,a-.031,.071)))*.84
    u.wild.value=pulse(t,74,.26)*1.1+pulse(t,105,.23)*.8
    renderer.clear();renderer.render(post,screen)
    ctx.drawImage(renderer.domElement,0,0,1920,1080)
    const overlay=shot.after()
    if(overlay)ctx.drawImage(overlay,0,0,1920,1080)
  }
  finish(ctx,t,!!shot?.eye,!!shot?.useHud)
  return out
}
