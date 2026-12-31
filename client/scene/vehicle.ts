import * as T from 'three'
import { bitmap, board, box, group, loadModel, part, rad, V, words } from './kit'
import { height,pitch } from '../../shared/track'
import type { Frame } from '../../shared/protocol'

const paint='#12675c'
const marking='#27282c'
const pivots=['WheelFL','WheelFR','WheelRL','WheelRR','CabinWheel']
function decorate(o:T.Object3D,distant=false){
  const shade=bitmap(256,384,(g,w,h)=>{
    g.translate(w/2,h/2)
    g.scale(w/2,h/2)
    const grad=g.createRadialGradient(0,0,.05,0,0,1)
    grad.addColorStop(0,'rgba(30,19,36,.84)')
    grad.addColorStop(.69,'rgba(30,20,32,.59)')
    grad.addColorStop(1,'rgba(30,20,32,0)')
    g.fillStyle=grad;g.fillRect(-1,-1,2,2)
  })
  board(o,shade,3.1,6.1,[0,.025,0],-Math.PI/2)
  const letters=words('榕湾驾校','',paint,4.1)
  const plate=words('榕 A·0404学','#ffc443',marking,4.26,10)
  const topper=words('教 练 车','#fffbe3','#db4c26',3.2,11)
  for(const j of [-1,1]){
    const angle=j===1?0:Math.PI
    board(o,plate,.573,.139,[0,j===1?.779:.537,j*2.176],0,angle)
    board(o,topper,.628,.163,[0,1.783,.18+j*.164],0,angle)
    board(o,letters,.733,.177,[j*.928,.828,-.16],0,j*Math.PI*.5)
    if(!distant)for(const z of [-1.372,1.16])board(o,shade,.78,1,[j*.772,.029,z],-Math.PI/2)
  }
}

export class Vehicle{
  readonly origin=group()
  readonly model=group(this.origin)
  private waiting!:T.Group
  private head!:T.Object3D
  private front!:T.Object3D[]
  private back!:T.Object3D[]
  private steer!:T.Object3D
  private lamps=new T.MeshBasicMaterial({color:'#ff3733'})
  private parked:T.Group[]=[]
  private bar!:T.Group
  private human!:T.Object3D
  private wheelZero=new T.Quaternion().setFromAxisAngle(V(1,0,0),rad(70))
  constructor(readonly world:T.Scene){world.add(this.origin)}
  async load(){
    const [vehicle,man,small]=await Promise.all([loadModel('sedan',pivots),loadModel('driver',['Head']),loadModel('parked',[])])
    decorate(vehicle)
    decorate(small,true)
    // Each parked vehicle shares vertex buffers, textures and materials.
    const addCar=(x:number,s:number,dir:number)=>{
      const clone=small.clone()
      clone.rotation.y=dir;clone.position.set(x,height(s),-s)
      this.world.add(clone);this.parked.push(clone)
    }
    for(const s of [-8.1,-1.3,2.1])addCar(13.08,s,Math.PI*.5)
    for(const s of [11.5,18.3,25.1])addCar(11.9,s,Math.PI*.5)
    for(const s of [563,569.3,575.6])addCar(-11.89,s,-Math.PI*.5)
    this.waiting=small.clone();this.world.add(this.waiting)
    this.model.add(vehicle)
    this.human=man;this.head=part(man,'Head')
    man.position.set(-.393,0,.19)
    this.model.add(man)
    this.steer=part(vehicle,'CabinWheel')
    this.front=['WheelFL','WheelFR'].map(id=>part(vehicle,id))
    this.back=['WheelRL','WheelRR'].map(id=>part(vehicle,id))
    this.bar=group(this.model)
    for(const j of [-1,1])box(this.bar,j*.692,.89,2.09,.23,.082,.031,this.lamps)
    box(this.bar,0,1.109,1.432,.36,.046,.056,this.lamps)
  }
  update(f:Frame|undefined,t:number,lobby:boolean){
    const c=f?.car
    const s=lobby?0:c!.s
    const x=lobby?0:c!.x
    const yaw=lobby?0:c!.yaw
    const r=lobby?0:f!.body.mech.wheel.q
    const spin=lobby?0:-c!.spin
    const steer=lobby?-.157:-c!.steer*.408
    this.origin.position.set(x,height(s),-s)
    this.origin.rotation.set(pitch(s)*Math.cos(yaw),-yaw,pitch(s)*Math.sin(yaw),'YXZ')
    this.model.rotation.x=lobby?0:f!.body.trunk.tilt*.27
    this.model.rotation.z=lobby?0:-f!.body.trunk.side*.25
    this.model.position.y=lobby?0:f!.body.trunk.lift*.53
    this.human.position.x=-.393+(lobby?0:f!.body.trunk.side)
    this.human.position.z=.19-(lobby?0:f!.body.trunk.fore)
    this.head.rotation.y=lobby?.29+Math.sin(t*.00093)*.091:-steer*.5
    this.head.rotation.x=Math.sin(t*.0023)*.021
    this.bar.visible=!lobby&&!!c&&(c.brake>.07||c.hand)
    for(const a of this.front)a.rotation.set(spin,steer,0,'YXZ')
    for(const a of this.back)a.rotation.set(spin,0,0)
    this.steer.quaternion.copy(this.wheelZero).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),-r))
    const hill=!!f&&!lobby&&(f.exam.stage===2||f.exam.stage===3)
    this.waiting.visible=hill&&s>312
    if(this.waiting.visible){
      const pos=s-9-Math.max(0,s-332)*.78
      this.waiting.position.set(0,height(pos),-pos)
      this.waiting.rotation.x=pitch(pos)
    }
    for(const ob of this.parked)ob.visible=Math.abs(-ob.position.z-s)<74
  }
}
