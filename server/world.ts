import RAPIER from '@dimforge/rapier3d-compat'
import { barriers, cones, road, clamp } from '../shared/track'
import type { Car, Knock, Notice } from '../shared/protocol'
import { DT, tune } from './drivetrain'

const yawQuat=(a:number)=>({x:0,y:-Math.sin(a/2),z:0,w:Math.cos(a/2)})
const groups={car:0x00010006,cone:0x0002000d,wall:0x00040003,ground:0x00080002}

/**
 * The rigid-body simulation is in road coordinates. The chassis is constrained
 * to the local tangent plane. Slope gravity is applied in the powertrain.
 * Independent cones have all 6 degrees of freedom and a physical contact floor.
 */
export class CourseWorld {
  private world=new RAPIER.World({x:0,y:-9.81,z:0})
  private events=new RAPIER.EventQueue(true)
  private chassis:RAPIER.RigidBody
  private carHandle:number
  private gate:RAPIER.Collider
  private bodies:RAPIER.RigidBody[]=[]
  private lookup=new Map<number,number>()
  private down=new Set<number>()
  private lastHit=-200
  private ticks=0
  private tell:(e:Notice)=>void

  constructor(tell:(e:Notice)=>void){
    this.tell=tell
    const r=RAPIER, w=this.world
    w.timestep=DT
    this.chassis=w.createRigidBody(r.RigidBodyDesc.dynamic().setTranslation(0,.71,0)
      .enabledTranslations(true,false,true).lockRotations().setCcdEnabled(true).setCanSleep(false))
    this.carHandle=w.createCollider(r.ColliderDesc.roundCuboid(.82,.48,1.91,.075).setMass(tune.mass)
      .setFriction(.18).setRestitution(.04).setCollisionGroups(groups.car)
      .setActiveEvents(r.ActiveEvents.COLLISION_EVENTS),this.chassis).handle
    const wall=(x:number,s:number,hx:number,hz:number,angle=0)=>w.createCollider(
      r.ColliderDesc.cuboid(hx,1,hz).setTranslation(x,1,-s).setRotation(yawQuat(angle))
      .setCollisionGroups(groups.wall).setFriction(.12).setRestitution(.04))
    for(const p of barriers) for(const side of [-1,1])wall(p.x+side*(road.width/2+.18),p.s,.16,p.length/2+.13,p.yaw)
    wall(0,-14,10,.3);wall(road.bayX,road.end,10,.3)
    this.gate=wall(0,road.boom,7,.12)
    w.createCollider(r.ColliderDesc.cuboid(46,.1,195).setTranslation(0,-.1,-168).setCollisionGroups(groups.ground))
    for(const [index,cone] of cones.entries()){
      const b=w.createRigidBody(r.RigidBodyDesc.dynamic().setTranslation(cone.x,.02,-cone.s)
        .setAngularDamping(.85).setLinearDamping(.52).setSleeping(true))
      this.bodies.push(b)
      const base=w.createCollider(r.ColliderDesc.cuboid(.193,.025,.193).setTranslation(0,.005,0)
        .setFriction(.88).setMass(.83).setCollisionGroups(groups.cone),b)
      const top=w.createCollider(r.ColliderDesc.cone(.335,.162).setTranslation(0,.36,0)
        .setFriction(.74).setMass(.39).setCollisionGroups(groups.cone),b)
      this.lookup.set(base.handle,index);this.lookup.set(top.handle,index)
    }
  }
  reset(c:Car){
    this.chassis.setTranslation({x:c.x,y:.71,z:-c.s},true)
    this.chassis.setRotation(yawQuat(c.yaw),true)
    this.chassis.setLinvel({x:0,y:0,z:0},true)
    this.gate.setEnabled(true)
    this.bodies.forEach((b,i)=>{
      if(!this.down.has(i))return
      b.setTranslation({x:cones[i].x,y:.02,z:-cones[i].s},false)
      b.setRotation(yawQuat(0),false)
      b.sleep()
    })
    this.down.clear()
    this.lastHit=-200
  }
  step(c:Car,gate:number){
    const b=this.chassis, cos=Math.cos(c.yaw), sin=Math.sin(c.yaw)
    if(this.gate.isEnabled()!==(gate<.72))this.gate.setEnabled(gate<.72)
    b.setRotation(yawQuat(c.yaw),true)
    b.setLinvel({x:c.v*sin,y:0,z:-c.v*cos},true)
    this.world.step(this.events)
    this.ticks++
    this.events.drainCollisionEvents((h1,h2,started)=>{
      if(!started || h1!==this.carHandle&&h2!==this.carHandle) return
      const other=h1===this.carHandle?h2:h1
      const index=this.lookup.get(other)
      if(index!==undefined){
        if(this.down.has(index)) return
        this.down.add(index)
        const cone=this.bodies[index], side=Math.sign(cone.translation().x-c.x)||1
        const v=clamp(Math.abs(c.v),1.8,8)
        cone.setLinvel({x:side*(.68+.15*v),y:.18*v,z:-.48*c.v},true)
        cone.setAngvel({x:-v,y:side*1.8,z:-side*4.5},true)
        this.tell('cone')
      }else if(this.ticks-this.lastHit>65 && Math.abs(c.v)>.46){
        this.lastHit=this.ticks
        this.tell(other===this.gate.handle?'barrier':'hit')
      }
    })
    const t=b.translation(), vel=b.linvel()
    c.x=t.x; c.s=-t.z||0
    c.sliding=vel.x*cos+vel.z*sin
    c.v=vel.x*sin-vel.z*cos
    if(Math.abs(c.v)<.008)c.v=0
  }
  snapshot(s:number) {
    const out:Knock[]=[]
    for(const i of this.down){
      const b=this.bodies[i],p=b.translation(),q=b.rotation()
      if(Math.abs(s+p.z)<165)out.push([i,p.x,p.y,p.z,q.x,q.y,q.z,q.w])
    }
    return out
  }
  free(){this.events.free();this.world.free()}
}
