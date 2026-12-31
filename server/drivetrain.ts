import { clamp, grade, smooth } from '../shared/track'
import type { Car, Gear, Notice } from '../shared/protocol'
import type { Controls } from '../shared/rig'
import { rig } from '../shared/rig'

export const tune={
  step:1/60, idle:960, limit:5750, gearMin:.82, open:.72, biteEnd:.18,
  reverseMax:.82, stallRPM:575, stallTime:.60, brakeGrace:2.05,
  wheelbase:2.54, steering:.47, gearRPM:[1310,0,925,548,386],
  mass:1250, clutchTorque:189, redline:6260, maxBrake:7.8
}
export const DT=tune.step
export const safeGear=(g:Gear,v:number)=>g===0 || (
  (g>0?v>=-2.5:Math.abs(v)<=tune.reverseMax)&&Math.abs(v)*tune.gearRPM[g+1]<tune.redline)
export function spawnCar(s=0,x=0,yaw=0):Car{
  return {s,x,yaw,v:0,steer:0,gas:0,brake:0,clutch:0,
    rpm:0,engine:false,gear:0,hand:true,bite:0,load:0,grace:0,
    start:0,lug:0,acc:0,spin:0,sliding:0}
}
export class Drivetrain {
  car=spawnCar()
  private canCatch=false
  constructor(private cue:(key:Notice)=>void){}
  reset(s:number,x:number,yaw:number){
    this.car=spawnCar(s,x,yaw);this.canCatch=false
  }
  /** Only mechanical readings cross this boundary. */
  step(m:Controls,starter:boolean) {
    const c=this.car, dt=DT
    c.gas=clamp(m.gas.q/rig.gas.travel)
    c.brake=clamp(m.brake.q/rig.brake.travel)
    c.clutch=clamp(m.clutch.q/rig.clutch.travel)
    c.steer=m.wheel.q/rig.wheel.max
    c.gear=m.gear;c.hand=m.lever.q>.20
    if(starter){
      if(c.engine)this.cue('running')
      else if(c.gear && c.clutch<tune.gearMin)this.cue('needClutch')
      else {c.engine=true;c.rpm=1080;c.lug=0;c.start=.39;this.cue('ignite')}
    }
    c.start=Math.max(0,c.start-dt)
    const dir=Math.sign(c.gear), ratio=tune.gearRPM[c.gear+1]
    const contact=clamp((tune.open-c.clutch)/(tune.open-tune.biteEnd))
    c.bite=c.gear?Math.pow(contact,1.85):0
    const wheelRPM=c.v*dir*ratio
    const slip=c.rpm-wheelRPM
    // Bounded clutch torque with compliant engagement near synchronous speed.
    const capacity=tune.clutchTorque*c.bite
    const coupling=clamp(slip*.29,-capacity,capacity)
    c.load=c.engine?coupling/tune.clutchTorque:0
    let wheelForce=0
    if(c.engine){
      if(c.v>2.4)this.canCatch=true
      if(this.canCatch&&c.v<1.55&&(c.brake>.08||c.hand)){
        c.grace=tune.brakeGrace;this.canCatch=false
      }
      c.grace=Math.max(0,c.grace-dt)
      if(c.clutch>.53||!c.gear)c.grace=0
      // Below idle under clutch load the idle controller cannot supply launch torque.
      const governor=clamp((tune.idle-c.rpm)*.17,0,48)*(c.rpm<780&&c.bite>.67&&c.gas<.07?.22:1)
      const torque=c.gas*(131+18*Math.sin(Math.PI*clamp(c.rpm/tune.limit)))*
          (1-smooth((c.rpm-5100)/650))
      const drag=(c.rpm-tune.idle)*(.007+.018*(1-c.bite)) + Math.max(0,c.rpm-4700)*.018
      const net=governor+torque-drag-coupling
      c.rpm=clamp(c.rpm+dt*32*net,c.grace>0?420:90,6350)
      wheelForce=coupling*ratio*.0406*dir
      const lugging=c.bite>.28 && (c.rpm<tune.stallRPM ||
          (c.bite>.70 && wheelRPM<630 && (c.rpm<685 || c.gas<.09&&c.rpm<850)))
      c.lug=clamp(c.lug+(lugging&&c.grace<=0?dt:-dt*4),0,tune.stallTime+.02)
      if(c.lug>=tune.stallTime){
        c.engine=false;c.rpm=0;c.lug=0;c.start=0;this.canCatch=false;this.cue('stall')
      }
    }else{
      c.rpm=c.lug=c.grace=0
    }
    const slope=grade(c.s)*Math.cos(c.yaw)
    const drive=wheelForce/tune.mass-9.81*slope/Math.sqrt(1+slope*slope)
    const friction=.105+.006*c.v*c.v+c.brake*tune.maxBrake+clamp(m.lever.q*1.16)*7.1+
      (!c.engine?c.bite*2.35:0)
    const free=c.v+drive*dt
    c.v=Math.sign(free)*Math.max(0,Math.abs(free)-friction*dt)
    if(Math.abs(c.v)<.009&&Math.abs(drive)<friction+.045)c.v=0
    c.yaw+=dt*c.v*Math.tan(c.steer*tune.steering/(1+.041*Math.abs(c.v)))/tune.wheelbase
    c.spin+=c.v*dt/.335
    return c
  }
}
