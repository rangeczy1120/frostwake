import * as THREE from 'three'

// A shared untextured mesh for each moving part of each uniform. The fourth
// vertex colour channel controls the glow of the enchanted inlays.
const parts = new Map()
const sides = [-1, 1]
const V = (...v) => new THREE.Vector3(...v)
const dye = (hex, glow = 0) => [...new THREE.Color(hex).toArray(), glow]
const uniforms = [
  [dye(0x058dd3,.18), dye(0x13c6ef,.23), dye(0x154774), dye(0x5affff,.85), dye(0xe9ffff,1)],
  [dye(0xe2214b,.24), dye(0xfa404d,.29), dye(0x891642), dye(0xff913c,.98), dye(0xffefd5,1)],
]
// In the arrival close-up the hero wears their own colours. Team colours
// remain the identifier for all units on the bridge during play.
const regalia={
  mage: uniforms[0],
  knight:[dye(0xa82419,.08),dye(0xf05820,.22),dye(0x51142b),dye(0xff9528,.9),dye(0xfff1ac,1)],
  archer:[dye(0x0d805e,.14),dye(0x2ddca2,.15),dye(0x0d474d),dye(0x6dffaf,.82),dye(0xeaffee,1)],
  guardian:[dye(0xac581d,.06),dye(0xf7b83a,.18),dye(0x473037),dye(0xffcf54,.76),dye(0xfff6ce,1)],
  rogue:[dye(0x542199,.11),dye(0xb178ec,.21),dye(0x2a134a),dye(0xe18bff,.8),dye(0xffeaff,1)]
}
const night = dye(0x151a30), iron = dye(0x354663), mist = dye(0x7e99b1)
const snow = dye(0xcad9e6), fur = dye(0xfff1dc), gold = dye(0xe4a145,.09)
const brass = dye(0x885031), sun = dye(0xffdb7b,.12), shade = dye(0x0a0e21)

function material(team) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide })
  mat.customProgramCacheKey=()=>team===0?'ally-fade':'foe'
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance += vColor.rgb * vColor.a;'
    )
    // When a teammate dashes across the camera, fade their closest surfaces
    // with a screen-space pattern so the targets behind remain visible.
    if(team===0)shader.fragmentShader=shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
       if (gl_FragCoord.w > 0.5) {
         float mask = fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711,0.00584))));
         if (mask > smoothstep(0.52,2.0,1.0/gl_FragCoord.w)) discard;
       }`
    )
  }
  return mat
}

// Model in joint coordinates. Rings provide a common vocabulary for folded
// fabric, cast metal and bevels, without a draw call per embellishment.
function sculpt(draw) {
  const xyz = [], rgba = []
  function tri(c, a,b,d, value = 1) {
    xyz.push(...a,...b,...d)
    for (let i=0;i<3;i++) rgba.push(c[0]*value,c[1]*value,c[2]*value,c[3])
  }
  function quad(c, a,b,d,e, value) {
    tri(c,a,b,d,value)
    tri(c,a,d,e,value)
  }
  function fan(c, rim, peak) {
    rim.forEach((p,i) => tri(c,p,rim[(i+1)%rim.length],peak,i%2 ? .87 : 1.08))
  }
  // Rows = [height, half-width, half-depth, horizontal offset, depth offset].
  function loft(c, rows, n = 8) {
    const rings = rows.map(([y,w,d=w,x=0,z=0]) => Array.from({length:n},(_,i) => {
      const a = (i+.5)*Math.PI*2/n, k = 1/Math.cos(Math.PI/n)
      return [x+w*k*Math.sin(a),y,z-d*k*Math.cos(a)]
    }))
    rings.forEach((ring,j) => {
      if (!j || j===rings.length-1) {
        const [y,,,x=0,z=0] = rows[j]
        fan(c,ring,[x,y,z])
      }
      if (j) ring.forEach((p,i) => {
        const k=(i+1)%n
        quad(c,rings[j-1][i],p,ring[k],rings[j-1][k],.76+.3*j/(rows.length-1))
      })
    })
  }
  function bar(c,a,b,r,s=r,n=5) {
    const dir=V(...b).sub(V(...a)).normalize()
    const u=V(0,1,0)
    if (Math.abs(dir.y)>.99) u.set(1,0,0)
    u.cross(dir).normalize()
    const v=V().crossVectors(dir,u)
    const ring=(p,w)=>Array.from({length:n},(_,i)=>{
      const t=i*Math.PI*2/n
      return V(...p).addScaledVector(u,Math.cos(t)*w).addScaledVector(v,Math.sin(t)*w).toArray()
    })
    const lower=ring(a,r)
    if (!s) return fan(c,lower,b)
    const upper=ring(b,s)
    lower.forEach((p,i)=>{
      const k=(i+1)%n
      quad(c,p,lower[k],upper[k],upper[i])
    })
    fan(c,lower,a)
    fan(c,upper,b)
  }
  function gem(c,x,y,z,w,h=w,d=w) {
    const rim=[[x+w,y,z],[x,y+h,z],[x-w,y,z],[x,y-h,z]]
    fan(c,rim,[x,y,z-d])
    fan(c,rim,[x,y,z+d])
  }
  function oval(c,x,y,z,w,h=w,d=w,n=8) {
    loft(c,[[-1,.42],[-.44,.95],[.4,1],[1,.55]].map(([i,r])=>[y+h*i,w*r,d*r,x,z]),n)
  }
  draw({tri,quad,fan,loft,bar,gem,oval})
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgba,4))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

export function createActor(role, team) {
  const [base,bright,dark,rune,light] = team==='featured'?regalia[role]:uniforms[team]
  const big=role==='guardian', knight=role==='knight', mage=role==='mage'
  const rogue=role==='rogue', archer=role==='archer', caster=role==='caster'
  const small=caster || role==='minion'
  const heavy=big || knight
  const root=new THREE.Group(), body=new THREE.Group()
  root.name=role
  root.add(body)
  const mat=material(team)
  const scale=big?1.13:knight?1.03:1
  body.scale.setScalar(scale)
  function piece(name,parent,x,y,z,draw) {
    const key=role+team+name
    if (!parts.has(key)) parts.set(key,sculpt(draw))
    const mesh=new THREE.Mesh(parts.get(key), mat)
    mesh.name=name
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  const torso = piece('coat',body,0,0,0,({loft,gem,fan,bar,oval})=>{
    if (small) {
      loft(base,[[-.16,.26,.21],[.03,.20,.17],[.25,.255,.17],[.34,.16,.12]])
      loft(gold,[[-.17,.27,.22],[-.138,.27,.22]])
      loft(dark,[[.247,.28,.182],[.352,.245,.21]])
      gem(sun,0,.23,-.20,.083,.096,.038)
      if(caster) {
        loft(dark,[[-.29,.175,.16],[-.16,.24,.19]])
        gem(rune,0,-.30,0,.125,.105,.12)
      }
      return
    }
    const w = big?.345:heavy?.29:.24, d=big?.25:.19
    // Inner coat, long diamond-pointed tabard, waist belt.
    loft(dark,[[-.18,w*1.06,d],[.02,w,d],[.25,w*.83,d*.86],[.63,w,d]])
    const drop = mage?-.64:rogue?-.23:-.36
    for(const s of sides){
      const z=s*(d+.03)
      fan(base, [[-.164,.11,z],[.164,.11,z],[.14,drop+.11,z*1.16],
        [0,drop,z*1.21],[-.14,drop+.11,z*1.16]],[0,-.12,z*1.28])
      gem(sun,0,drop+.135,z*1.22,.046,.09,.032)
    }
    loft(iron,[[.058,w+.02,d+.045],[.19,w+.016,d+.028]])
    loft(gold,[[.059,w+.03,d+.05],[.088,w+.029,d+.049]])
    gem(gold,0,.13,-d-.049,.116,.108,.035)
    gem(rune,0,.13,-d-.079,.05,.068,.025)
    // High gorget and nested chevrons on the breastplate.
    loft(heavy?iron:base,[[.19,w*.82,d*.87],[.48,w*1.21,d*1.12],[.63,w*1.3,d*1.05],[.75,w*.72,d*.74]])
    for(const s of sides){
      const panel = (c,h,depth)=>fan(c,
        [[0,h-.22,depth],[s*w,h-.07,depth*.78],[s*w*1.24,h+.078,depth*.62],
          [s*w*.74,h+.08,depth*.94],[0,h,depth]],
        [s*w*.45,h-.04,depth*1.13])
      panel(gold,.516,-d*1.18)
      panel(heavy?mist:dark,.552,-d*1.21)
      panel(bright,.638,-d*1.245)
      if(heavy){
        loft(iron,[[-.174,w*.34,d*.89,s*w],[-.12,w*.36,d*.87,s*w],[.054,w*.21,d*.82,s*w*.89]],6)
        bar(gold,[s*w,-.04,-d*.91],[s*w*1.14,.024,-d*.86],.034)
      }
    }
    loft(shade,[[.67,.18,.16],[.89,.15,.14]])
    if(mage){
      loft(dark,[[.61,.25,.16,0,.036],[.88,.385,.193,0,.144],[.95,.375,.146,0,.222]])
      loft(sun,[[.923,.382,.154,0,.213],[.955,.388,.151,0,.22]])
    } else if(rogue || archer) {
      loft(bright,[[.62,.244,.225,0,-.045],[.715,.317,.274],[.818,.224,.216]])
    } else {
      for(let i=0;i<9;i++) {
        const a=i*.63-.95
        gem(fur,.292*Math.cos(a),.736,.228*Math.sin(a),.134,.147,.119)
      }
    }
    gem(gold,0,.585,-d-.097,.117,.153,.061)
    gem(rune,0,.591,-d-.148,.075,.107,.046)
    gem(light,0,.61,-d-.185,.022,.049,.016)
    if(archer) {
      bar(brass,[-.179,.075,.26],[.283,.703,.3],.11,.149,8)
      bar(gold,[.244,.647,.3],[.294,.723,.3],.165,.165,8)
      for(let i=0;i<4;i++) {
        const a=[.304,.684,.205+i*.064], b=[.52+i*.034,.933+i*.021,.2+i*.064]
        bar(gold,a,b,.014)
        gem(base,...b,.032,.093,.043)
      }
    }
    if(big) oval(iron,0,.535,.235,.4,.229,.132)
  })
  const head=piece('helm',torso,0,small?.50:.976,small?-.035:-.061,
    ({loft,fan,gem,bar,oval})=>{
      const w=small?.276:big?.229:.21
      const d=small?.23:.206
      const hood=mage || rogue || archer || caster
      const metal = big?iron:mist
      // Recessed midnight visor, lit eyes beneath a sculpted brow.
      oval(shade,0,-.017,-.036,w*.93,.192,d)
      loft(hood?base:metal,[[-.17,w*.91,d*.83,0,.074],[.05,w*1.09,d*1.01,0,.05],
        [.185,w*.93,d*.9],[.26,w*.54,d*.42,0,.05]])
      loft(hood?bright:base,[[.058,w*1.045,d*1.22],[.161,w*.97,d*1.03],[.266,.072,.09,0,.034]])
      loft(hood?sun:gold,[[.038,w*1.068,d*1.241],[.074,w*1.063,d*1.234]])
      for (const s of sides){
        const eyeW=small?.044:.028
        if(small) gem(light,s*.092,-.032,-d-.037,eyeW,.063,.015)
        else{
          fan(rune,[[s*.024,-.03,-.251],[s*.157,.021,-.204],[s*.127,-.038,-.226],[s*.049,-.065,-.251]],[s*.093,-.019,-.248])
          gem(light,s*.082,-.022,-.247,.022,.028,.012)
        }
        fan(hood?dark:metal, [[s*w*1.05,.1,-.105],[s*w*1.025,-.187,-.095],
          [s*w*.69,-.217,-.197],[s*w*.665,-.075,-.212],[s*w*.81,.057,-.203]],
          [s*w*.94,-.068,-.214])
        if (big) {
          bar(gold,[s*.16,.094,0],[s*.353,.153,-.047],.102,.077)
          bar(sun,[s*.353,.151,-.047],[s*.374,.339,-.208],.079,0)
        }
        if(knight || archer) {
          for(let j=0;j<3;j++) {
            bar(j===1?sun:fur,[s*.195,.09-j*.044,-.032],[s*(.309-j*.026),.31-j*.099,.198+j*.04],.048,0,4)
          }
          gem(gold,s*.221,.04,-.083,.053,.082,.066)
        }
        if(mage){
          bar(gold,[s*.135,.113,-.093],[s*.327,.352,.042],.094,0,4)
          bar(sun,[s*.182,.064,-.124],[s*.373,.185,-.057],.054,0,4)
          gem(rune,s*.209,.19,-.066,.037,.079,.037)
          gem(light,s*.27,.381,.017,.033,.058,.028)
        }
        if(rogue) {
          const tip=[s*.292,.419,.122]
          fan(night,[[s*.093,.191,-.101],tip,[s*.222,.039,-.112]],[s*.192,.16,.115])
          fan(bright,[[s*.093,.191,-.101],tip,[s*.222,.039,-.112]],[s*.192,.162,-.11])
          gem(gold,s*.208,.187,-.085,.043,.068,.045)
        }
      }
      if(!small){
        fan(heavy?mist:dark, [[-.14,-.075,-.205],[0,-.047,-.269],[.14,-.075,-.205],
          [.112,-.184,-.214],[0,-.232,-.208],[-.112,-.184,-.214]],[0,-.141,-.272])
        if(heavy) {
          for (let i=-1;i<=1;i++) bar(shade,[.049*i,-.099,-.26+Math.abs(i)*.015],[.038*i,-.18,-.244+Math.abs(i)*.011],.009)
          gem(gold,0,.021,-.25,.035,.143,.024)
        }
      }
      gem(gold,0,.116,-d-.032,.079,.124,.046)
      gem(rune,0,.121,-d-.071,.036,.069,.017)
      if(knight || (small&&!caster)) {
        const h=small?.335:.427
        loft(bright,[[.18,.05,.062,0,-.082],[.284,.067,.147],[h,.035,.123,0,.157]],6)
        bar(base,[0,h-.049,.15],[0,h-.136,.393],.082,0)
      } else if(caster) {
        loft(base,[[.153,.194,.186],[.31,.154,.132,0,.1],[.438,.05,.055,0,.19]])
        gem(sun,0,.435,.186,.056)
      } else if(mage) {
        gem(sun,0,.254,-.192,.065,.19,.045)
        gem(rune,0,.273,-.224,.041,.115,.027)
      }
    })

  const cape=!small && piece('mantle',torso,0,.706,big?.274:.21,({fan,quad,gem})=>{
    if(rogue) {
      for(const s of sides) {
        const a=[s*.035,0,0], b=[s*.18,.02,0], c=[s*.334,-.216,.371], d=[s*.14,-.296,.328]
        quad(bright,a,b,c,d)
        fan(base,[d,c,[s*.718,-.38,.962],[s*.564,-.705,.837]],[s*.446,-.437,.685])
        quad(gold,[s*.718,-.38,.962],[s*.564,-.705,.837],[s*.5,-.642,.792],[s*.611,-.341,.835])
      }
      return
    }
    const h=mage?1.38:archer?.863:1.069
    const w=big?.56:mage?.54:.435
    for(const s of sides) {
      const a=[0,0,.046], b=[s*w*.61,0,-.073], c=[s*w,-h*.831,.202]
      const d=[s*w*.86,-h*.95,.214],e=[0,-h,.356]
      fan(base,[a,b,c,d,e],[s*w*.52,-h*.62,.29])
      quad(bright,b,c,[s*w*.76,-h*.815,.253],[s*w*.43,-.02,.058])
      quad(gold,c,d,e,[s*w*.758,-h*.877,.25])
      quad(sun,[0,-.48,.266],[s*.179,-.303,.216],[s*.172,-.378,.238],[0,-.545,.29])
    }
    gem(gold,0,-.31,.212,.122,.16,.072)
    gem(rune,0,-.308,.269,.074,.115,.035)
  })
  const legs=sides.map(s=>{
    if(caster) return null
    const thigh=piece('leg',body,s*(small?.136:big?.214:.167),0,0,({loft,oval})=>{
      if(small){
        loft(iron,[[-.153,.105,.091],[.044,.10,.089]],6)
        loft(night,[[-.374,.112,.163,0,-.034],[-.249,.106,.158,0,-.034],[-.182,.09,.073]],6)
        loft(bright,[[-.21,.114,.115],[-.137,.105,.099]],6)
      }else{
        const w=heavy?.153:.13
        loft(night,[[-.409,w*.67,.109],[-.195,w,.145],[.033,w,.126]])
        loft(heavy?mist:dark,[[-.303,w*.95,.145],[-.24,w,.156],[-.137,w,.144]])
        oval(iron,0,-.405,0,.114,.101,.11,6)
      }
    })
    const shin=!small && piece('greave',thigh,0,-.411,0,({loft,gem})=>{
      const w=big?.16:knight?.144:.118
      loft(iron,[[-.451,w*.72,.11],[-.17,w,.131],[-.019,w*.83,.116]])
      loft(heavy?mist:base,[[-.341,w*.82,.116],[-.11,w*1.06,.149],[-.039,w,.118]])
      gem(heavy?snow:gold,0,-.014,-.109,w,.154,.062)
      gem(bright,0,-.011,-.153,w*.72,.094,.041)
      loft(gold,[[-.39,w*.92,.132],[-.352,w*.956,.128]])
    })
    const foot=!small && piece('boot',shin,0,-.411,0,({loft})=>{
      const w=big?.16:knight?.144:.118
      loft(night,[[-.099,w,.184,0,-.067],[-.005,w,.187,0,-.077],[.054,w*.74,.136,0,-.017]])
    })
    return {thigh,shin,foot}
  })
  const arms=sides.map(s=>{
    const left=s<0
    // The smaller units use single-piece arms, including their equipment.
    if(small){
      return piece('mitten'+s,torso,.238*s,.234,0,({bar,gem,oval,loft})=>{
        bar(bright,[0,0,0],[.096*s,-.155,-.162],.104,.101,6)
        oval(iron,.095*s,-.161,-.208,.093,.091,.083,6)
        if(caster) {
          if(!left) {
            bar(gold,[.104,-.473,-.2],[.104,.254,-.258],.029)
            gem(sun,.104,.245,-.258,.118,.091,.055)
            gem(rune,.104,.363,-.266,.087,.155,.088)
          }
        }else if(left){
          bar(gold,[-.09,-.113,-.39],[-.09,-.113,-.313],.219,.204,8)
          bar(base,[-.09,-.113,-.412],[-.09,-.113,-.39],.175,.177,8)
          gem(light,-.09,-.113,-.413,.064,.111,.03)
        }else{
          bar(brass,[.099,-.302,-.176],[.099,.193,-.32],.034)
          loft(snow,[[.011,.046,.085,.099,-.41],[.145,.053,.145,.099,-.409],[.238,.041,.116,.099,-.451]],6)
          gem(base,.129,.138,-.4,.044,.082,.088)
        }
      })
    }
    const shoulder=piece('sleeve'+s,torso,s*(big?.476:knight?.411:.364),.605,0,({loft,bar,gem})=>{
      const w=big?.242:knight?.19:.143
      loft(iron,[[-.367,w*.625,.095],[-.224,w*.763,.121],[.024,w*.72,.117]])
      loft(gold,[[-.196,w,.157],[-.14,w*1.084,.196],[-.087,w*1.079,.192]])
      loft(heavy?mist:dark,[[-.159,w*1.09,.201],[.042,w*1.04,.217],[.163,w*.51,.115]])
      loft(bright,[[-.074,w*1.106,.212],[.049,w*1.048,.228],[.169,w*.59,.136]])
      loft(sun,[[.019,w*1.08,.228],[.048,w*1.066,.232]])
      if(big) {
        for(let j=-1;j<=1;j++){
          bar(rune,[s*.094,.094,j*.099],[s*(.301-Math.abs(j)*.041),.369-Math.abs(j)*.1,j*.162],.084,0,4)
        }
      } else if(mage) gem(sun,s*.062,.108,-.01,.086,.153,.086)
      else if(knight) gem(snow,s*.086,.086,0,.085,.173,.123)
    })
    const cuff=piece('cuff',torso,0,0,0,({loft,gem,oval})=>{
      const w=big?.178:heavy?.136:.108
      loft(heavy?iron:dark,[[-.31,w*.672,.082],[-.132,w,.119],[-.025,w*.856,.096]])
      loft(heavy?mist:base,[[-.235,w*.817,.117],[-.114,w*1.036,.14],[-.064,w*1.023,.118]])
      loft(gold,[[-.267,w*.906,.121],[-.226,w*.905,.123]])
      oval(night,0,-.339,0,w*.891,.113,.104,6)
      if(big || mage) gem(rune,0,-.166,-.126,.068,.107,.047)
    })
    const tool=(!left || rogue || knight || mage || big) && piece('relic'+s,torso,0,0,0,
      ({bar,loft,fan,gem,quad,oval})=>{
        if(knight && left) {
          // Convex shield with a deep chevron and a leading ridge.
          for(const d of sides) {
            const panel=(c,w,h,z)=>fan(c,[[0,h,z],[d*w,h*.64,z+.116],[d*w*.835,-h*.44,z+.127],[0,-h*1.11,z]],
              [d*w*.48,.009,z-.018])
            panel(sun,.346,.435,-.196)
            panel(base,.313,.387,-.227)
            quad(bright,[0,-.027,-.256],[d*.258,.145,-.182],[d*.248,.05,-.195],[0,-.15,-.253])
          }
          gem(gold,0,.012,-.26,.137,.182,.055)
          gem(rune,0,.012,-.3,.091,.141,.031)
        }else if(knight || rogue) {
          const h=rogue?.677:1.212
          bar(night,[0,-.211,0],[0,.168,0],.044)
          gem(sun,0,-.202,0,.064,.097,.064)
          for(const d of sides) {
            bar(gold,[0,.158,0],[d*(rogue?.137:.262),.253,0],.068,0)
            const blade=(c,w,j,z)=>fan(c,[[0,.172,z],[d*w,.282,z],[d*w*.72,h*.784,z],[0,h+j,z]],[0,h*.55,z-.064])
            blade(snow,rogue?.081:.106,0,0)
            blade(bright,rogue?.043:.062,-.088,-.027)
          }
          gem(gold,0,.202,0,.104,.168,.072)
          gem(rune,0,.21,-.06,.055,.105,.036)
        }else if(big && left) {
          loft(iron,[[-.199,.154,.179],[.112,.214,.197],[.216,.146,.139]])
          for(let j=-1;j<=1;j++){
            oval(snow,j*.13,.035,-.168,.059,.139,.055,6)
            gem(rune,j*.13,.073,-.228,.039,.061,.025)
          }
        }else if(big) {
          bar(brass,[0,-.319,0],[0,.854,0],.059)
          gem(sun,0,-.301,0,.104,.129,.107)
          bar(iron,[0,.814,-.343],[0,.814,.343],.236,.236,8)
          for(const d of sides) {
            bar(gold,[0,.814,d*.21],[0,.814,d*.287],.278,.282,8)
            bar(mist,[0,.814,d*.287],[0,.814,d*.423],.261,.195,8)
            gem(rune,0,.814,d*.419,.156,.156,.089)
            gem(sun,d*.217,.814,0,.055,.167,.17)
            gem(bright,d*.257,.814,0,.033,.116,.116)
          }
        }else if(archer) {
          for(const d of sides) {
            bar(brass,[0,0,0],[0,d*.341,-.081],.034,.053)
            bar(base,[0,d*.339,-.081],[0,d*.622,.081],.075,.042)
            bar(sun,[0,d*.615,.073],[0,d*.832,.144],.056,0)
            bar(rune,[0,d*.805,.124],[0,0,.285],.007)
            gem(gold,0,d*.341,-.121,.089,.142,.068)
            gem(rune,0,d*.341,-.18,.049,.088,.048)
            bar(snow,[0,d*.341,-.121],[0,d*.627,-.209],.059,0,4)
          }
        }else if(mage && left) {
          gem(rune,0,.21,-.104,.097,.174,.096)
          gem(light,0,.226,-.17,.039,.104,.036)
        }else if (mage){
          bar(gold,[0,-.874,0],[0,.549,0],.029,.047,7)
          gem(sun,0,-.847,0,.053,.116,.053)
          gem(sun,0,.524,0,.096,.136,.095)
          for(const d of sides) {
            bar(gold,[0,.508,0],[.198*d,.763,0],.027,.056,4)
            bar(sun,[d*.198,.763,0],[.095*d,1.011,0],.055,0,4)
            gem(light,d*.204,.759,0,.034,.088,.061)
          }
          gem(rune,0,.788,0,.113,.215,.11)
          gem(light,0,.808,-.072,.054,.144,.052)
        }
      })
    return {s,shoulder,cuff,tool}
  })
  // Pole-constrained elbow solve keeps both hands on their action paths as
  // the torso twists. All vectors are per actor and reused between frames.
  const target=V(), axis=V(), pole=V()
  function direct(part,dir) {
    part.rotation.set(Math.atan2(-dir.z,-dir.y),0,Math.asin(THREE.MathUtils.clamp(dir.x,-1,1)),'XZY')
  }
  function reach({s,shoulder,cuff,tool},x,y,z,pitch=0,yaw=0,roll=0) {
    target.set(x,y,z)
    axis.subVectors(target,shoulder.position)
    const dist=Math.min(.693,axis.length())
    axis.normalize()
    target.copy(shoulder.position).addScaledVector(axis,dist)
    pole.set(s*.34,-.72,.91)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    cuff.position.copy(shoulder.position).addScaledVector(axis,dist*.5)
      .addScaledVector(pole,Math.sqrt(.348**2-dist*dist*.25))
    direct(shoulder,axis.subVectors(cuff.position,shoulder.position).normalize())
    direct(cuff,axis.subVectors(target,cuff.position).normalize())
    if(tool){
      tool.position.copy(target)
      tool.rotation.set(pitch,yaw,roll,'YXZ')
    }
  }
  let phase=root.id*2.399, run=0
  const offset=phase%6.283
  function animate(t,dt,speed,attack,hurt,dead) {
    if(dead)return
    const {sin,cos}=Math
    run+=(THREE.MathUtils.clamp(speed,0,1)-run)*(1-Math.exp(-dt*14))
    phase+=dt*(small?15:big?10:rogue?14:12)*(.45+.55*run)
    const stride=sin(phase)*run, breath=sin(t*3.46+offset), hover=sin(t*4.72+offset)
    const a=attack>0?sin(Math.PI*(.08+.92*Math.sqrt(1-Math.min(1,attack)))):0
    const h=small?(caster?.501+hover*.049:.379-.042*stride*stride+.01*breath):
      .908+(rogue?-.074:0)+.011*breath-run*.038-stride*stride*.107-.036*a
    mat.emissive.setRGB(.82*hurt,.46*hurt,.32*hurt)
    torso.position.y=h
    torso.rotation.set(-.145*run-(rogue?.158:0)-.105*a+.154*hurt-.019*breath,
      .114*stride+(archer?.304:mage?-.21:.081)+a*(archer?.061:mage?-.18:.416),
      -.031*stride+hurt*.079,'YXZ')
    head.rotation.set(.101*run+.013*hover-.067*hurt,-torso.rotation.y*.73,.029*stride)
    if(cape) cape.rotation.set(-.093-.544*run-.042*hover-.122*a,.118*stride,.05*breath)
    for(let i=0;i<2;i++) {
      const s=sides[i]
      if(!caster) {
        const {thigh,shin,foot}=legs[i]
        thigh.position.y=h
        if(small) {
          thigh.rotation.x=s*stride*.7
          thigh.position.y+=Math.max(0,-s*stride)*.075
        }
        else{
          const z=s*(.092+.381*stride)
          const lift=run*Math.max(0,-s*cos(phase))
          const y=h-.104-.259*lift
          const bend=Math.acos(Math.min(1,Math.hypot(z,y)/.822))
          const lean=Math.atan2(-z,y)
          thigh.rotation.x=lean+bend
          thigh.rotation.z=s*(big?.115:.051)
          shin.rotation.x=-2*bend
          foot.rotation.x=bend-lean-lift*(.56+.54*s*stride)
        }
      }
      if(small) arms[i].rotation.set(.082+.31*stride*s+(s>0?-.944:.272)*a,0,s*.124)
    }
    if(small) return
    const [l,r]=arms, bob=.023*breath, swing=.143*stride*(1-a)
    if(archer) {
      reach(r,.154,.499+bob+.105*a,-.582-.061*a,-.05,-.15,-.575+.416*a)
      reach(l,.108-.083*a,.493+bob+.12*a,-.281+.277*a)
    }else if(mage){
      reach(r,.533,.241+bob-.052*a,-.326-swing,-.05-.246*a,-.09,-.13)
      reach(l,-.459+.176*a,.314+.271*a+bob,-.383-.302*a+swing*.45,-.11-a*.851)
    }else if(rogue){
      reach(r,.58-.382*a,.23+.337*a+bob,-.25-.443*a-swing,-.812-.747*a,.152,-.868+.983*a)
      reach(l,-.566,.253+.065*a+bob,-.295+.401*a+swing,-1.824-.61*a,-.211,.913)
    }else{
      reach(r,(big?.713:.6)-.347*a,.209+.336*a+bob,-.247-.426*a-swing,
        -.231-.164*stride-1.375*a,.236-.547*a,-.279+.368*a)
      reach(l,(big?-.643:-.41)-.194*a,.28+.055*a+bob,-.415+.198*a+swing*.48,.071,-.195,.078)
    }
  }
  animate(0,0,0,0,0,false)
  return {root,animate}
}
