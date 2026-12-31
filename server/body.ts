import { type Car, type Notice, type Role } from '../shared/protocol'
import { type Goal, pad, roleList } from '../shared/rig'
import { DT } from './drivetrain'
import { cfg, initialBody, Legs, retract, Torso } from './motion'
import { Console, Wheel } from './arms'

/** Network input -> finite-mass limb endpoints -> spring and gate constraints.
 * The rigid body receives only mechanical deflections and contact edges. */
export class DriverBody {
  readonly state=initialBody()
  private legs=new Legs()
  private console=new Console()
  private wheel=new Wheel()
  private torso=new Torso()
  private throttle=new Map<Notice,number>()
  private time=0
  constructor(private onEvent:(e:Notice)=>void){}
  private tell=(e:Notice)=>{
    const since=this.time-(this.throttle.get(e)??-9)
    if(since<({grip:.14,shoe:.12,wall:.43,grind:.42} as Partial<Record<Notice,number>>)[e]!)return
    this.throttle.set(e,this.time);this.onEvent(e)
  }
  goal(r:Role,p:Goal){
    if(!roleList.includes(r)||!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return
    this.state.limbs[r].goal=pad(r,p.x,p.y,p.hold===true,p.alt===true)
  }
  release(r?:Role){retract(this.state,r)}
  step(c:Car){
    const b=this.state
    this.time+=DT
    let starter=false,horn=false
    for(let i=0;i<cfg.sub;i++){
      const dt=DT/cfg.sub
      this.torso.step(b.trunk,c,dt,this.tell)
      this.legs.step(1,b,dt,this.tell)
      this.legs.step(2,b,dt,this.tell)
      this.wheel.step(b,c,dt,this.tell,()=>horn=true)
      this.console.step(b,c,dt,this.tell,()=>starter=true)
    }
    return {starter,horn}
  }
}
