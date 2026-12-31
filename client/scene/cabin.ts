import * as T from 'three'
import { gearName, type Car, type Frame } from '../../shared/protocol'
import { rig, footPick } from '../../shared/rig'
import { board, bitmap, clamp, font, loadModel, part, print, rad, studioLights, V } from './kit'
import { preferences } from '../controls'

const Y=V(0,1,0),normal=V(0,Math.sin(rig.wheelLean),Math.cos(rig.wheelLean))
const tmp=V()
/** Analytic two-link IK with an elbow/knee pole and a finite extension cap. */
export function hinge(a:T.Vector3,b:T.Vector3,l:number,r:number,pole:T.Vector3){
  const axis=b.clone().sub(a)
  const d=clamp(axis.length(),Math.abs(l-r)+.0001,l+r-.0001)
  axis.normalize()
  const along=(l*l-r*r+d*d)/(2*d)
  const h=Math.sqrt(Math.max(0,l*l-along*along))
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  return a.clone().addScaledVector(axis,along).addScaledVector(pole,h)
}
function aim(o:T.Object3D,a:T.Vector3,b:T.Vector3,length:number){
  o.position.copy(a)
  const axis=tmp.subVectors(b,a)
  o.scale.y=axis.length()/length
  o.quaternion.setFromUnitVectors(Y,axis.normalize())
}
const cockpitPivots=['Wheel','Cluster','GripL','GripR','Key','Knot','Shifter','Knob','Handbrake',
  'ArmL','ArmR','SleeveL','SleeveR','KneeL','KneeR']
const pedalPivots=['FootL','FootR','CalfL','CalfR','Clutch','Brake','Gas']
function openHand(g:T.Object3D,amount:number){
  g.traverse(o=>{if(o instanceof T.Mesh&&o.morphTargetInfluences)o.morphTargetInfluences[0]=amount})
}

function dial(p:T.Object3D,kind:'rpm'|'speed'|'gear'|'lock',x:number,y:number) {
  const big=kind==='rpm'||kind==='speed'
  const size=big?.131:.055
  const tex=bitmap(384,384,()=>{})
  tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
  const draw=board(p,tex,size,size,[x,y,big?.076:.072])
  draw.renderOrder=3
  const g=(tex.image as HTMLCanvasElement).getContext('2d')!
  const arc=(color:string,width:number,r:number,start:number,end:number)=>{
    g.beginPath();g.strokeStyle=color;g.lineWidth=width;g.arc(192,192,r,start,end);g.stroke()
  }
  let old=''
  return (c:Car)=>{
    const value=kind==='rpm'?Math.round(c.rpm/20)*20:kind==='speed'?Math.round(Math.abs(c.v)*36)/10:
      kind==='gear'?c.gear:+c.hand
    const flag=value+'-'+c.engine
    if(old===flag)return
    old=flag;tex.needsUpdate=true
    g.clearRect(0,0,384,384)
    const ink=c.engine?'#fff6d5':'#d5cbbc'
    g.fillStyle='#1d1d28';g.beginPath();g.arc(192,192,190,0,Math.PI*2);g.fill()
    arc('#56515c',4,183,0,Math.PI*2)
    if(!big){
      const k=kind==='gear'?c.gear<0?'#ffa94e':'#fff5d2':c.hand?'#ff6147':'#8a8a88'
      if(kind==='lock'){
        arc(k,17,125,0,Math.PI*2)
        arc(k,13,155,-.85,.85);arc(k,13,155,Math.PI-.85,Math.PI+.85)
      }
      print(g,kind==='gear'?gearName(c.gear):'P',k,kind==='gear'?234:161,192,187)
      return
    }
    const rpm=kind==='rpm',max=rpm?7:60,div=rpm?7:6,unit=rpm?1000:1
    const start=Math.PI*.775,end=Math.PI*2.226,sweep=end-start
    arc('#a3a0a1',3,166,start,end)
    if(rpm)arc('#ff5a36',12,161,start+sweep*5.4/max,end)
    for(let n=0;n<=div*5;n++){
      const a=start+sweep*n/(div*5),s=Math.sin(a),z=Math.cos(a)
      const bigTick=n%5===0
      g.lineWidth=bigTick?6:3
      g.strokeStyle=rpm&&n>26?'#ff6e40':ink
      g.beginPath();g.moveTo(192+z*166,192+s*166)
      const r=bigTick?140:151
      g.lineTo(192+z*r,192+s*r);g.stroke()
      if(bigTick){
        g.font=font(33);g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
        g.fillText(String(n/5*(rpm?1:10)),192+z*114,192+s*114)
      }
    }
    print(g,rpm?'× 1000':'km/h','#d0c7bc',22,192,128)
    const a=start+sweep*clamp(value/max/unit,0,1)
    g.save();g.translate(192,192);g.rotate(a)
    g.fillStyle='#ff7b33';g.beginPath();g.moveTo(-24,-7);g.lineTo(162,-1.9);g.lineTo(162,1.9);g.lineTo(-24,7);g.closePath();g.fill()
    g.restore();arc('#e26731',14,12,0,Math.PI*2)
  }
}
function memo(){
  return bitmap(320,286,(g,w,h)=>{
    g.translate(11,35)
    g.fillStyle='#ffe6aa';g.fillRect(4,7,291,235)
    g.fillStyle='#fff2be';g.fillRect(0,0,292,229)
    g.fillStyle='rgba(255,181,42,.85)';g.rotate(.072);g.fillRect(103,-29,80,54);g.rotate(-.072)
    g.save();g.translate(140,106);g.rotate(-.1)
    g.lineCap='round';g.lineJoin='round';g.lineWidth=7;g.strokeStyle='#bc4d27'
    g.beginPath();g.moveTo(-41,30);g.lineTo(-7,-54);g.lineTo(8,-54);g.lineTo(38,30)
    g.lineTo(52,32);g.lineTo(59,47);g.lineTo(-56,47);g.lineTo(-48,30);g.lineTo(34,30);g.stroke()
    for(let i=0;i<2;i++){g.beginPath();g.moveTo(-18-i*7,-18+20*i);g.lineTo(16+i*7,-18+20*i);g.stroke()}
    for(let i of [-1,1]){
      g.beginPath();g.moveTo(i*53,-26);g.lineTo(i*82,-50);g.moveTo(i*58,-8);g.lineTo(i*86,-11);g.stroke()
    }
    g.restore()
    print(g,'别撞我呀','#9f3e25',36,144,190)
  })
}

export class Cabin{
  readonly scene=new T.Scene()
  readonly cam=new T.PerspectiveCamera(rig.cockpitFov,16/9,.012,5)
  readonly feet=new T.Scene()
  readonly footCam=new T.PerspectiveCamera(34,348/170,.01,3)
  private dash!:T.Group
  private foot!:T.Group
  private n:Record<string,T.Object3D>={}
  private dials:((c:Car)=>void)[]=[]
  private sun:T.DirectionalLight
  private brakeAngle=.51
  private wheelZero=new T.Quaternion().setFromAxisAngle(V(1,0,0),rad(70))
  constructor(){
    this.sun=studioLights(this.scene,2.03,2.12)
    studioLights(this.feet,2.4,2.37)
    this.footCam.position.set(0,.715,.32);this.footCam.lookAt(0,.182,-.195)
    this.feet.background=new T.Color('#262b36')
  }
  async load(rear:T.Texture){
    const [shell,foot]=await Promise.all([loadModel('cockpit',cockpitPivots),loadModel('pedals',pedalPivots)])
    this.dash=shell;this.foot=foot;this.scene.add(shell);this.feet.add(foot)
    for(const id of [...cockpitPivots,'WristL','WristR','BrakeTip','KeyContact'])this.n[id]=part(shell,id)
    for(const id of [...pedalPivots,'ClutchSurface','BrakeSurface','GasSurface'])this.n[id]=part(foot,id)
    const pod=this.n.Cluster
    this.dials=[dial(pod,'rpm',-.106,0),dial(pod,'speed',.037,0),dial(pod,'gear',.149,.033),dial(pod,'lock',.149,-.036)]
    const mirror=board(shell,rear,.247,.063,[.006,1.385,-.279])
    mirror.renderOrder=2
    const wing=board(shell,rear,.195,.096,[-.935,1.071,-.384],0,.38)
    wing.renderOrder=2
    const paper=board(shell,memo(),.129,.119,[.283,.928,-.355],-.044,0,.074)
    paper.renderOrder=4
    const label=bitmap(100,100,(g)=>{g.strokeStyle='#fff4d4';g.lineWidth=8
      g.beginPath();g.arc(50,50,34,-1.04,Math.PI*1.33);g.stroke()
      g.beginPath();g.moveTo(50,8);g.lineTo(50,55);g.stroke()})
    board(this.n.Key,label,.031,.031,[0,0,.059])
  }
  private arm(tag:'L'|'R',shoulder:T.Vector3,pole:T.Vector3){
    const wrist=this.n['Wrist'+tag].getWorldPosition(V())
    const elbow=hinge(shoulder,wrist,tag==='L'?.313:.393,.318,pole)
    const fore=this.n['Arm'+tag]
    aim(fore,elbow,wrist,.320)
    const upper=this.n['Sleeve'+tag]
    const direction=elbow.clone().sub(shoulder)
    upper.position.copy(elbow)
    upper.quaternion.setFromUnitVectors(Y,direction.normalize())
    upper.scale.y=1.31
  }
  update(f:Frame,clock:number){
    const o=this.n,c=f.car,{limbs:l,trunk:t,mech:m}=f.body
    const activity=(c.engine?.00055:0)*Math.sin(clock*.111)
    const bob=preferences.bob
    this.cam.position.set(-.265+t.side*.40*bob,1.26+(t.lift*.45+activity)*bob,.38-t.fore*.38*bob)
    this.cam.rotation.set(-Math.PI/15+t.tilt*.12*bob,0,-t.side*.18*bob)
    this.sun.position.set(-5*Math.cos(c.yaw)-3*Math.sin(c.yaw),7,3*Math.cos(c.yaw)-5*Math.sin(c.yaw))
    for(const draw of this.dials)draw(c)
    o.Wheel.quaternion.copy(this.wheelZero).multiply(new T.Quaternion().setFromAxisAngle(Y,-m.wheel.q))
    o.Knot.rotation.set(clamp(-c.acc*.052,-.38,.38),0,clamp(t.side*4.4+Math.sin(clock*.003)*.022,-.4,.4))
    o.Key.position.z=-.254-m.key*.01
    const a=l[3],b=l[4],left=o.GripL,right=o.GripR
    const angle=Math.atan2(a.y,a.x)-2.889
    const wrist=clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-1.42,1.42)
    left.position.set(-.385+a.x,.985+a.y*.93969,-.135-a.y*.34202)
    left.position.addScaledVector(normal,.046*(1-a.close)-.018*m.horn)
    left.quaternion.setFromAxisAngle(normal,wrist*a.close)
    openHand(left,1-a.close)
    this.arm('L',V(-.579+t.side,1.016+t.lift,.355-t.fore),V(-1,-1.15,-.12))
    // The lever rotates about the floor pivot. The hand follows the live
    // knob only while constrained to it. Free travel lifts the palm.
    const y=Math.sqrt(.17*.17-m.gx*m.gx-m.gy*m.gy)
    o.Shifter.quaternion.setFromUnitVectors(Y,V(m.gx,y,-m.gy).normalize())
    this.brakeAngle=.16+m.lever.q*.383
    o.Handbrake.rotation.x=this.brakeAngle
    const grip=b.contact==='lever'?o.BrakeTip.getWorldPosition(V()):o.Knob.getWorldPosition(V())
    right.position.set(.008+b.x,.946+.10*b.y,-.202-b.y)
    if(b.contact==='key'){
      const key=o.KeyContact.getWorldPosition(V()).add(V(.018,-.005,.038))
      right.position.lerp(key,clamp(.38+m.key,0,1))
    }else{
      if(b.contact==='lever')grip.add(V(.004,.009,-.01))
      right.position.lerp(grip,b.close)
    }
    right.rotation.set(.069*(1-b.close),-.22*(1-b.close),b.contact==='lever'?.16:-.13*(1-b.close))
    openHand(right,1-b.close)
    this.arm('R',V(.018+t.side,1.021+t.lift,.34-t.fore),V(1,-.71,.16))
    for(const [key,id] of [['brake','Brake'],['gas','Gas'],['clutch','Clutch']] as const){
      o[id].rotation.x=m[key].q/.289
    }
    for(const i of [1,2] as const){
      const sign=i===1?1:-1,tag=sign===1?'R':'L',foot=o['Foot'+tag],e=l[i]
      const k=footPick(i,e.x)
      const surface=o[k.slice(0,1).toUpperCase()+k.slice(1)+'Surface'].getWorldPosition(V())
      const contact=e.contact===k
      const air=contact?0:Math.min(.084,Math.max(0,-e.y)*1.42)
      const stroke=contact?m[k].q:Math.max(-.05,e.y)
      foot.rotation.set(.603+.51*stroke+air*.8,clamp(-e.vx*.15,-.13,.13),0)
      const sole=V(0,-.083,-.217).applyQuaternion(foot.quaternion)
      foot.position.set(e.x,(contact?surface.y:.245)+air*.30,contact?surface.z:-.30-stroke+air)
      foot.position.sub(sole)
      const hip=V(sign*.125+t.side*.51,.29+t.lift*.48,.634-t.fore*.52)
      const knee=hinge(hip,foot.position,.39,.394,V(sign*.13,.94,.38))
      aim(o['Calf'+tag],knee,foot.position,.385)
      o['Knee'+tag].position.set(-.392+knee.x*.81,.647+(knee.y-.37)*.44,-.067+knee.z*.23)
    }
  }
}
