/**
 * V2 acceptance driver. This module has no import of the simulation or sockets.
 * It can see dashboard snapshots and issue only 2D hand/foot gestures, one limb
 * at a time. Durations are simulation ticks. The browser runner replays using
 * actual mouse and number key events, including all switches of active limb.
 */
import { type Frame, type Role, type Gear } from '../shared/protocol'
import { pad, rig, shiftXY, type Goal } from '../shared/rig'
import { center, clamp } from '../shared/track'
export type Motion={role:Role,goal:Goal,duration:number}
export type Readout=Pick<Frame,'car'|'exam'|'stats'|'tick'|'body'>
export class Pilot {
  phase='power'
  private until=0
  private queue:Motion[]=[]
  private wheelHeld=false
  private armAngle=0
  private easedOff=false
  constructor(public mistakes=true,public careful=false){}
  private move(r:Role,x:number,y:number,t=20,l=false,a=false){
    // In the careful itinerary the driver crosses the slot more slowly
    // and allows extra time to reach each switch. Brake handovers remain urgent.
    if(this.careful&&r===4&&x!==rig.lever.x)t=Math.round(t*1.6)
    this.queue.push({role:r,goal:pad(r,x,y,l,a),duration:t})
  }
  private left(p:'brake'|'clutch',y:number,t=23){this.move(2,rig[p].x,y,t)}
  private throttle(d:number,t=12){this.move(1,rig.gas.x,d,t)}
  private hand(x:number,y:number,t=19,l=false,a=false){this.move(4,x,y,t,l,a)}
  private pressKey(){
    const {x,y}=rig.key
    this.hand(x,y,26);this.hand(x,y,12,true);this.hand(x,y,7)
  }
  private gear(from:Gear,to:Gear){
    const a=shiftXY(from),b=shiftXY(to)
    this.hand(a.x,a.y,26);this.hand(a.x,a.y,9,true)
    if(from!==0)this.hand(a.x,0,18,true)
    if(a.x!==b.x)this.hand(b.x,0,21,true)
    if(to!==0)this.hand(b.x,b.y,20,true)
    this.hand(b.x,b.y,8)
  }
  private lever(up:boolean,reach=24){
    const {x,high,low}=rig.lever
    this.hand(x,up?low:high,reach)
    this.hand(x,up?low:high,8,up,!up)
    this.hand(x,up?.093:-.094,23,up,!up)
    this.hand(x,up?.093:-.094,8)
  }
  private steer(f:Readout){
    const c=f.car
    if(!this.wheelHeld||!f.body.limbs[3].grip){
      this.move(3,0,.19,17)
      this.move(3,0,.19,9,true)
      this.armAngle=0;this.wheelHeld=true
      return
    }
    const preview=clamp(c.v*1.26,6.7,11)
    const delta=Math.atan2(center(c.s+preview)-c.x,preview)-c.yaw
    const goal=clamp(2.75*delta-.20*c.steer,-.97,.97)
    const change=clamp(goal-this.armAngle,-.157,.157)
    this.armAngle+=change
    this.move(3,.19*Math.sin(this.armAngle),.19*Math.cos(this.armAngle),this.careful?9:3,true)
  }
  private releaseWheel(){
    this.move(3,0,.19,5)
    this.wheelHeld=false
  }
  private relay(){
    this.left('brake',.124,17)
    this.lever(true,14)
    this.left('brake',-.051,13)
    this.left('clutch',-.051,17)
    this.left('clutch',.178,23)
  }
  drive(f:Readout):Motion|undefined{
    const {car:c,exam:e,stats,tick}=f
    if(tick<this.until)return
    const next=(phase:string)=>this.phase=phase
    const stopping=(s:number)=>c.s+c.v*Math.abs(c.v)/15.8+Math.max(0,c.v)*.22>=s
    if(!this.queue.length)switch(this.phase){
      case 'power':
        this.pressKey()
        this.left('clutch',.174)
        this.gear(0,1)
        if(this.mistakes){this.left('clutch',-.047);next('stall')}
        else next('restart')
        break
      case 'stall':
        if(!c.engine&&stats.stalls===1)next('restart')
        break
      case 'restart':
        if(!c.engine){this.left('clutch',.176);this.pressKey()}
        this.lever(false)
        this.throttle(.059,19)
        this.left('clutch',-.046)
        next('accelerate')
        break
      case 'accelerate':
        if(c.s>14){
          this.left('clutch',.172)
          this.gear(1,2)
          this.throttle(this.careful?.008:.031,6)
          this.left('clutch',-.051,17)
          next('bend')
        }
        break
      case 'bend':
        if(c.s>278){
          this.releaseWheel();this.throttle(.058)
          this.left('brake',-.05)
          this.hand(.226,-.064,26)
          next('hillApproach')
        }else if(c.s>52)this.steer(f)
        break
      case 'hillApproach':
        if(c.s>=312){this.throttle(-.055,3);next('hillBraking')}
        break
      case 'hillBraking':
        if(stopping(328)||c.v<1.9){
          this.relay()
          this.gear(2,1)
          next('hillStop')
        }
        break
      case 'hillStop':
        if(e.stage===3){
          if(this.mistakes){this.lever(false);next('roll')}
          else next('hillLaunch')
        }
        break
      case 'roll':
        if(e.rollback>.56){
          this.lever(true,12);next('hillLaunch')
        }
        break
      case 'hillLaunch':
        if(!c.engine)this.pressKey()
        this.throttle(.064,26)
        this.left('clutch',.065,31)
        this.lever(false)
        this.left('clutch',-.05)
        next('over')
        break
      case 'over':
        if(this.careful&&!this.easedOff&&c.s>385){
          this.releaseWheel()
          this.throttle(.012)
          this.easedOff=true
        }
        if(c.s>342&&c.s<457)this.steer(f)
        else if(c.s>=457&&this.wheelHeld)this.releaseWheel()
        if(c.s>=468){
          this.throttle(-.052)
          this.left('brake',-.05)
          this.hand(.226,-.064,19)
          next('gateBraking')
        }
        break
      case 'gateBraking':
        if(stopping(497)){
          this.relay()
          this.gear(1,0)
          next('gateStop')
        }
        break
      case 'gateStop':
        if(e.hold>.46){
          this.move(3,0,0,19)
          this.move(3,0,0,14,false,true)
          this.move(3,0,0,7)
          this.gear(0,1)
          next('open')
        }
        break
      case 'open':
        if(e.gate>.96){
          this.lever(false)
          this.throttle(this.careful?.019:.043,22)
          this.left('clutch',-.047,24)
          next('park')
        }
        break
      case 'park':
        if(c.s>=549){
          this.releaseWheel()
          this.throttle(-.052,4)
          this.left('brake',-.05,19)
          this.hand(.226,-.064,17)
          next('parkBraking')
        }else this.steer(f)
        break
      case 'parkBraking':
        if(stopping(562)){
          this.relay()
          this.gear(1,0)
          next('finish')
        }
        break
    }
    const a=this.queue.shift()
    if(a)this.until=tick+a.duration
    return a
  }
}
