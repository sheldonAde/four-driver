import * as T from 'three'
import { center, height, road } from '../../shared/track'
import { batch, bitmap, box, group, lump, mesh, post, rng, rod, tau, type Parent, type XYZ } from './kit'

/** All roadside buildings and the road share one elevation profile. */
export function ribbon(p:Parent,from:number,to:number,left:number,right:number,y:number,k:string|T.Material,repeat=1){
  const positions:number[]=[],uv:number[]=[],indices:number[]=[]
  const n=Math.ceil((to-from)/1.6)
  for(let i=0;i<=n;i++){
    const s=from+(to-from)*i/n, h=height(s)+y, x=center(s)
    positions.push(x+left,h,-s,x+right,h,-s)
    uv.push(0,s/repeat,(right-left)/repeat,s/repeat)
    const j=i*2
    if(i<n)indices.push(j,j+1,j+2,j+1,j+3,j+2)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  const o=mesh(p,geo,k)
  o.castShadow=false
  return o
}

function tar(){
  const rand=rng(810)
  const map=bitmap(768,768,(c,w,h)=>{
    c.fillStyle='#928e8d';c.fillRect(0,0,w,h)
    for(let i=0;i<51000;i++){
      const v=rand()
      c.fillStyle=v>.5?'rgba(255,241,209,.13)':'rgba(58,58,75,.14)'
      const d=.22+rand()*2.4
      c.fillRect(rand()*w,rand()*h,d,d*.6)
    }
    c.lineCap='round'
    for(let i=0;i<11;i++){
      c.strokeStyle='rgba(45,45,62,.09)';c.lineWidth=rand()+.6
      let x=rand()*w,y=rand()*h
      c.beginPath();c.moveTo(x,y)
      for(let j=0;j<4;j++){x+=rand()*30-13;y+=7+rand()*28;c.lineTo(x,y)}
      c.stroke()
    }
    for(let i=0;i<180;i++){
      const x=rand()*w,y=rand()*h,r=3+rand()*83
      c.fillStyle=rand()>.5?'rgba(220,177,155,.041)':'rgba(70,60,89,.029)'
      c.beginPath();c.ellipse(x,y,r,r*.22,rand()*tau,0,tau);c.fill()
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  return new T.MeshLambertMaterial({map})
}
export function makeSky(scene:T.Scene){
  const rand=rng(500)
  const sky=new T.Mesh(new T.SphereGeometry(440,32,24),new T.ShaderMaterial({
    vertexShader:`varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;void main(){
      vec3 d=normalize(dir);
      float h=clamp(d.y*1.65,0.,1.);
      vec3 color=mix(vec3(.95,.84,.66),vec3(.14,.695,.97),smoothstep(-.036,.18,h));
      color=mix(color,vec3(.038,.36,.79),smoothstep(.10,.82,h));
      float scatter=pow(max(0.,dot(d,normalize(vec3(-.72,.42,-.59)))),7.);
      gl_FragColor=vec4(color+vec3(.64,.32,.085)*scatter,1.);
      #include <colorspace_fragment>
    }`,
    side:T.BackSide, depthWrite:false,fog:false
  }))
  sky.renderOrder=-100
  const horizon=group(scene)
  horizon.add(sky)
  const clouds=group(horizon)
  for(let j=0;j<43;j++){
    const a=j*tau/43,r=120+rand()*110,x=Math.cos(a)*r,z=Math.sin(a)*r,y=17+rand()*30
    const w=6+rand()*9
    for(let i=-2;i<=2;i++){
      const t=w*(1-Math.abs(i)*.2)*(.7+rand()*.35)
      lump(clouds,[x+i*w*.77*Math.sin(a),y+t*.28,z-i*w*.77*Math.cos(a)],[t*1.1,t*.58,t*.83],'#fffdf0',1,rand())
    }
  }
  batch(clouds)
  clouds.traverse(m=>{
    if(m instanceof T.Mesh){
      m.castShadow=false;m.receiveShadow=false
      m.material=new T.MeshLambertMaterial({vertexColors:true,fog:false,emissive:'#817c77'})
    }
  })
  // Two rows of distant faceted hills in parallax.
  for(let tier=0;tier<2;tier++){
    const row=group(horizon)
    for(let i=0;i<42;i++){
      const a=(i+.31*tier)*tau/42,r=151-tier*52+rand()*9
      const hh=17+rand()*17-tier*10
      lump(row,[Math.sin(a)*r,-8,Math.cos(a)*r],[29+rand()*19,hh,31+rand()*13],
        (tier?['#4e967a','#589961','#7dac6e']:['#7ba9b1','#81b8b0','#6aa8b4'])[i%3],1,rand()*3)
    }
    batch(row)
    row.traverse(o=>{o.castShadow=o.receiveShadow=false})
  }
  return horizon
}
export function terrain(scene:T.Scene){
  const ground=box(scene,0,-.39,-281,900,.68,1180,'#a0bd68')
  ground.castShadow=false
  const asphalt=tar()
  ribbon(scene,-27,610,-road.width/2,road.width/2,0,asphalt,9)
  for(const side of [-1,1]){
    const min=road.width/2
    for(const [a,b] of [[-29,282],[282,487],[487,603]]){
      const l=side>0?min:-min-(a===282?2.7:9)
      const h=side>0?min+(a===282?2.7:9):-min
      ribbon(scene,a,b,l,h,-.028,a===282?'#a0b565':asphalt,9)
    }
  }
  // Sloped earth and concrete retaining walls under the elevated section.
  const bank=group(scene)
  for(let i=292;i<481;i+=2){
    const h=height(i+1)
    if(h<.015)continue
    const low=Math.min(height(i),height(i+2))
    box(bank,0,low/2-.143,-i-1,16.82,low+.13,2.01,'#ccaf85')
    for(const side of [-1,1]){
      const t=box(bank,side*(8.19+h*.75),h/2-.19,-i-1,h*1.98,.55,2.03,'#9fbb5a')
      t.rotation.z=-side*.57
    }
  }
  batch(bank)
}

const leaves=['#83b53e','#93bd42','#67aa4d','#779d31','#589441','#a0c54f','#86b447']
export function tree(p:Parent,x:number,y:number,z:number,h:number,r:()=>number){
  const k=h/6
  const wood=r()>.5?'#93664c':'#936246'
  const top=2.6*k
  rod(p,[x,y,z],[x+.14*k,y+top+.5*k,z],.197*k,wood,7,.62)
  for(let j=0;j<3;j++){
    const a=2.094*j+x
    rod(p,[x+.09*k,y+top*.65,z],[x+1.06*k*Math.cos(a),y+top+.86*k,z+1.06*k*Math.sin(a)],.107*k,wood,6,.4)
  }
  const shade=Math.floor(r()*leaves.length)
  for(let i=0;i<7;i++){
    const a=i*2.4+x, q=i===0?0:(.67+r()*.77)*k
    const t=(i===0?1.76:1.12+r()*.67)*k
    const tone=i===0?leaves[(shade+1)%leaves.length]:leaves[shade]
    lump(p,[x+Math.cos(a)*q,y+h-(i===0?.92:2.17+r()*.73)*k,z+Math.sin(a)*q],[t,t*(i===0?.81:1.03),t],tone,i%2===0?1:0,r()*4)
  }
  if(r()>.62)for(let j=0;j<4;j++){
    const a=5*j+x
    lump(p,[x+Math.cos(a)*1.85*k,y+3.8*k,z+Math.sin(a)*1.85*k],[.74*k,.77*k,.76*k],'#a2c641',0,r()*2)
  }
}
export function bush(p:Parent,x:number,y:number,z:number,scale:number,r:()=>number,flower=false){
  const col=leaves[Math.floor(r()*leaves.length)]
  for(let i=0;i<4;i++){
    const d=(.41+r()*.44)*scale
    const a=i*2.1
    lump(p,[x+Math.sin(a)*d*.77,y+.33*scale,z+Math.cos(a)*d*.87],[d,d*.85,d],col,0,a)
    if(flower){
      lump(p,[x+Math.sin(a)*d*1.12,y+d*.97,z+Math.cos(a)*d*1.12],[d*.38,d*.35,d*.37],i%2?'#ff8476':'#fa5b68',0,a)
    }
  }
}
export function lamp(p:Parent,x:number,y:number,z:number,side:number){
  post(p,x,y+.34,z,.154,.68,'#668080',9)
  post(p,x,y+3.75,z,.077,7.5,'#d4ded6',9,.71)
  rod(p,[x,y+7.48,z],[x-side*.55,y+7.98,z],.062,'#d6ded2')
  rod(p,[x-side*.55,y+7.98,z],[x-side*1.8,y+7.98,z],.061,'#d6ded2')
  box(p,x-side*1.81,y+7.98,z,.99,.115,.323,'#d7dbcc')
  box(p,x-side*1.91,y+7.90,z,.76,.064,.272,'#fff1bc')
}
export function pole(p:Parent,x:number,z:number){
  post(p,x,4.46,z,.145,8.92,'#9c9284',10,.65)
  box(p,x,8.41,z,1.71,.108,.14,'#655955')
  for(let i=-1;i<=1;i++)post(p,x+i*.666,8.53,z,.068,.212,'#455354',6)
  for(let i=0;i<4;i++)post(p,x,.31+i*.28,z,.148,.278,i%2?'#45404a':'#ffb839',10)
}
export function cable(p:Parent,x:number,s:number,x2:number,s2:number){
  for(let side=-1;side<=1;side++){
    const pts:XYZ[]=Array.from({length:9},(_,i)=>[x+side*.666+(x2-x)*i/8,8.61-1.32*Math.sin(Math.PI*i/8),-(s+(s2-s)*i/8)])
    for(let i=1;i<pts.length;i++)rod(p,pts[i-1],pts[i],.019,'#5b565e',4)
  }
}
