import { clamp, approach, road, smooth } from '../shared/track'
import { initialGoals, released, rig, roleList, type BodyState, type End,
  type Slider, type Goal, type Joint, type Point, type Trunk } from '../shared/rig'
import type { Car, Notice, Role } from '../shared/protocol'

/** Mechanical properties, SI where possible. 3 substeps keep light pedals stable. */
export const cfg={
  sub:3,
  foot:{mass:.84, spring:1030, damp:49, max:151, speed:1.04},
  hand:{mass:.51, spring:620, damp:30, max:100, speed:1.63},
  legs:{max:.797,sideLip:.010,slip:.043,slipTime:.113,edgeForce:15.8,braced:.14},
  wheel:{moment:.060,drag:.445,return:.63,speedReturn:.107,holdDrag:1.24,
    torqueArm:318,force:30,slip:.163,slipTime:.205,omegaMax:6.7,reach:.694},
  console:{reach:.750,grab:.041,drag:18,spring:488,speed:.88,detent:2.1,pull:.19},
  torso:{spring:103,drag:16,heaveSpring:242,heaveDrag:16,foreMax:.079,sideMax:.064},
  bump:{half:.49,wheelbase:2.54,force:17.4}
} as const
export type Emit=(key:Notice)=>void
export const slider=(q=0):Slider=>({q,v:0})
export function initialBody():BodyState{
  const goals=initialGoals()
  const end=(goal:Goal):End=>({goal,x:goal.x,y:goal.y,vx:0,vy:0,contact:'',grip:false,
    load:0,reach:0,block:false,slip:false,close:0})
  return {
    limbs:{1:end(goals[1]),2:end(goals[2]),3:end(goals[3]),4:end(goals[4])},
    mech:{gas:slider(),clutch:slider(),brake:slider(),wheel:slider(),lever:slider(1),
      gx:0,gy:0,gear:0,latched:6,jam:false,key:0,horn:0},
    trunk:{fore:0,side:0,lift:0,bump:0,tilt:0}
  }
}
export function retract(b:BodyState,role?:Role){
  for(const r of roleList)if(!role||role===r){
    const e=b.limbs[r]
    e.goal=released(r,e.goal)
  }
}
export class Torso {
  private vx=0;private vy=0;private vz=0;private onBump=false
  step(t:Trunk,c:Car,dt:number,tell:Emit) {
    const p=cfg.torso, b=cfg.bump
    const lateral=c.v*c.v*Math.tan(c.steer*.47/(1+Math.abs(c.v)*.041))/2.54
    const d=[-1,1].map(sign=>Math.abs(c.s+sign*b.wheelbase/2-road.bump))
    const wave=Math.max(...d.map(x=>x<b.half?Math.cos(x/b.half*Math.PI*.5)**2:0))
    if(wave>.06&&!this.onBump&&c.s<road.bump)tell('bump')
    this.onBump=wave>.06
    const jolt=wave*clamp(Math.abs(c.v)/6,.08,1.6)
    this.vx+=dt*(-lateral*.83-p.spring*t.side-p.drag*this.vx)
    this.vy+=dt*(-c.acc*1.13-p.spring*t.fore-p.drag*this.vy)
    this.vz+=dt*(b.force*jolt-p.heaveSpring*t.lift-p.heaveDrag*this.vz)
    t.side=clamp(t.side+this.vx*dt,-p.sideMax,p.sideMax)
    t.fore=clamp(t.fore+this.vy*dt,-.049,p.foreMax)
    t.lift=clamp(t.lift+this.vz*dt,-.036,.062)
    t.bump=jolt
    const torque=c.hand&&c.gear===1?Math.max(0,c.load)*.06:0
    t.tilt=approach(t.tilt,clamp(torque-c.acc*-.002,-.025,.046),dt*.22)
  }
}
/** Anchor in the local operation plane plus the perpendicular shoulder/hip
 * offset. The belt moves all four anchors, never the submitted mouse targets. */
export function anchor(r:Role,t:Trunk,handX=0){
  if(r<=2)return {x:(r===1?.172:-.166)+t.side*.54,y:-.498+t.fore*.57,z:.411+t.lift*.42,max:cfg.legs.max}
  if(r===3)return {x:-.149+t.side,y:.031+t.lift-t.fore*.34,z:.502-t.fore,max:cfg.wheel.reach}
  // The console flattens two mechanical planes into one mouse pad. Up on
  // the shifter is forward. Up on the parking brake pulls back toward the
  // seat, so a forward-moving shoulder uses up reach on that side instead.
  const pull=smooth((handX-.11)/.085)
  return {x:-.172+t.side,y:-.487+t.fore*(1-2*pull),z:.163+t.lift,max:cfg.console.reach}
}
export function limit(r:Role,p:Point,t:Trunk){
  const a=anchor(r,t,p.x)
  const x=p.x-a.x,y=p.y-a.y
  const f=Math.min(1,Math.sqrt(Math.max(.01,a.max*a.max-a.z*a.z)/(x*x+y*y+1e-10)))
  return {x:a.x+x*f,y:a.y+y*f,ratio:Math.hypot(x,y,a.z)/a.max}
}
export function pursue(r:Role,e:End,t:Trunk,dt:number,addY=0,addX=0){
  const cfgE=r<=2?cfg.foot:cfg.hand
  const goal=limit(r,e.goal,t)
  const force=(d:number,v:number,bias:number)=>clamp(d*cfgE.spring-v*cfgE.damp+bias,-cfgE.max,cfgE.max)
  const fx=force(goal.x-e.x,e.vx,addX),fy=force(goal.y-e.y,e.vy,addY)
  e.vx+=fx*dt/cfgE.mass; e.vy+=fy*dt/cfgE.mass
  const k=Math.min(1,cfgE.speed/Math.max(.0001,Math.hypot(e.vx,e.vy)))
  e.vx*=k;e.vy*=k
  e.x+=e.vx*dt;e.y+=e.vy*dt
  const actual=limit(r,e,t)
  e.x=actual.x;e.y=actual.y;e.reach=actual.ratio
  e.block=goal.ratio>1.003
  e.load=clamp(Math.hypot(e.x-e.goal.x,e.y-e.goal.y)/.16)
}
export function dampSlider(d:Slider,force:number,m:number,drag:number,dt:number,min:number,max:number,speed=2){
  d.v=clamp(d.v+(force-drag*d.v)*dt/m,-speed,speed)
  d.q+=d.v*dt
  if(d.q<=min){d.q=min;d.v=Math.max(d.v,0)}
  if(d.q>=max){d.q=max;d.v=Math.min(d.v,0)}
}
export class Legs {
  private edgeTime=0
  private contacts=[false,false]
  step(r:1|2,b:BodyState,dt:number,tell:Emit){
    const e=b.limbs[r],t=b.trunk
    const keys:Joint[]=r===1?['gas']:['clutch','brake']
    const lastX=e.x
    // Free pedal spring. Collisions below can only transmit compressive impulses.
    for(const name of keys){
      const d=b.mech[name],spec=rig[name]
      dampSlider(d,-d.q*spec.k,spec.m,spec.d,dt,0,spec.travel)
      if(d.q<.000025&&Math.abs(d.v)<.004){d.v=d.q=0}
    }
    const support=r===1&&e.goal.hold?cfg.legs.braced:1
    const inertia=(t.bump*39-t.lift*217+t.fore*93)*support
    pursue(r,e,t,dt,inertia,t.side*121*support)
    if(e.y<-.007||e.goal.y<-.019){e.slip=false;this.edgeTime=r===1?0:this.edgeTime}
    e.grip=r===1&&e.goal.hold
    const old=e.contact
    e.contact=''
    for(const name of keys){
      const d=b.mech[name],s=rig[name],w=s.half+rig.sole
      const oldDX=lastX-s.x
      // A shoe already beneath a pedal lip cannot teleport through its side.
      if(e.y>d.q+.002&&Math.abs(oldDX)>w&&Math.abs(e.x-s.x)<w){
        e.x=s.x+Math.sign(oldDX)*(w+.001);e.vx=0;e.block=true
      }
      if(r===2&&old===name&&d.q>cfg.legs.sideLip&&e.y>.008){
        const q=clamp(e.x,s.x-s.half+.009,s.x+s.half-.009)
        if(q!==e.x){e.x=q;e.vx=0;e.block=true}
      }
      if(e.slip||Math.abs(e.x-s.x)>w||e.y<d.q-.00005)continue
      // Inelastic normal impulse and position projection for two finite masses.
      const footMass=cfg.foot.mass
      const v=(footMass*e.vy+s.m*d.v)/(footMass+s.m)
      const q=(footMass*e.y+s.m*d.q)/(footMass+s.m)
      e.y=d.q=clamp(q,0,s.travel)
      if(e.vy>d.v)e.vy=d.v=q>=s.travel?Math.min(v,0):v
      e.contact=name
      const force=Math.max(0,(e.goal.y-e.y)*cfg.foot.spring)
      e.load=clamp((force+s.k*d.q)*.016)
      e.block||=e.goal.y-e.y>.016
      if(e.y>=s.travel-.0002&&!this.contacts[r-1]){tell('shoe');this.contacts[r-1]=true}
      if(r===1){
        const edge=Math.abs(e.x-s.x)-cfg.legs.slip
        if(edge>0&&force>cfg.legs.edgeForce*(e.grip?1.25:1)&&d.q>s.travel*.35)this.edgeTime+=dt
        else this.edgeTime=0
        if(this.edgeTime>=cfg.legs.slipTime){
          e.slip=true;e.contact=''
          e.vx=Math.sign(e.x-s.x)*.83;this.edgeTime=0;tell('slip')
        }
      }
      break
    }
    if(!e.contact||e.y<.018)this.contacts[r-1]=false
    if(e.slip&&r===1){
      e.x=rig.gas.x+(Math.sign(e.x-rig.gas.x)||1)*Math.max(Math.abs(e.x-rig.gas.x),.095)
      e.block=true
    }
  }
}
