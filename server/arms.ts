import { rig, length2, leverY, shiftXY, type BodyState, type End, type Controls, type Point } from '../shared/rig'
import type { Car, Gear } from '../shared/protocol'
import { cfg, dampSlider, limit, pursue, type Emit } from './motion'
import { clamp, approach } from '../shared/track'
import { safeGear, tune } from './drivetrain'

export class Wheel {
  private phase=0
  private strain=0
  private honked=false
  step(b:BodyState,c:Car,dt:number,tell:Emit,fire:()=>void){
    const e=b.limbs[3],m=b.mech,w=m.wheel,g=e.goal,q=cfg.wheel,sp=rig.wheel
    if(!g.hold||g.alt){e.grip=false;this.strain=0;if(!g.hold)e.slip=false}
    const f=clamp(Math.abs(c.v)*.38,.16,1)
    let torque=-w.q*(q.return+Math.abs(c.v)*q.speedReturn)*f
    if(!e.grip){
      pursue(3,e,b.trunk,dt)
      const radius=Math.hypot(e.x,e.y)
      const onRim=Math.abs(radius-sp.r)<sp.rim+sp.palm
      e.contact=onRim?'rim':radius<sp.hub?'hub':''
      if(g.hold&&!g.alt&&onRim&&!e.slip&&length2(e,g.x,g.y)<.075&&Math.abs(Math.hypot(g.x,g.y)-sp.r)<.088){
        this.phase=Math.atan2(e.y,e.x)+w.q
        e.grip=true;e.contact='rim';tell('grip')
      }
    }
    if(e.grip){
      // Static friction at a material point on the rim; only tangential
      // force contributes torque, excess radial tension breaks the grip.
      const a=this.phase-w.q,s=Math.sin(a),co=Math.cos(a)
      const goal=limit(3,g,b.trunk)
      const tangent=(goal.x-e.x)*s-(goal.y-e.y)*co
      torque+=sp.r*clamp(tangent*q.torqueArm,-q.force,q.force)
    }
    dampSlider(w,torque,q.moment,e.grip?q.holdDrag:q.drag,dt,-sp.max,sp.max,q.omegaMax)
    if(!e.grip&&Math.abs(w.q)<.003&&Math.abs(w.v)<.009)w.q=w.v=0
    if(e.grip){
      const a=this.phase-w.q
      e.x=Math.cos(a)*sp.r;e.y=Math.sin(a)*sp.r
      e.vx=w.v*e.y;e.vy=-w.v*e.x
      const stretch=limit(3,e,b.trunk)
      e.reach=stretch.ratio
      const tension=length2(g,e.x,e.y)+Math.max(0,e.reach-.926)*.83
      e.load=clamp(tension/q.slip);e.block=tension>.037
      this.strain=clamp(this.strain+(tension>q.slip?dt:-3*dt),0,.5)
      if(this.strain>q.slipTime||stretch.ratio>1.017){
        e.grip=false;e.slip=true;e.block=true;this.strain=0;tell('wheelSlip')
      }
    }
    const press=e.contact==='hub'&&g.alt&&!e.grip
    m.horn=approach(m.horn,press?1:0,dt*14)
    if(!this.honked&&m.horn>.85){this.honked=true;tell('horn');fire()}
    if(!g.alt)this.honked=false
    e.close=approach(e.close,e.grip?1:0,dt*9)
  }
}

/** Gated linkage. Velocity can only occupy one free axis at a time. */
export class Console {
  private axis:'rail'|'cross'='cross'
  private corner=false
  private speed=0
  private starter=false
  private scrape=false
  private strain=0
  private lastRatchet=rig.lever.teeth as number

  private gate(m:Controls,e:End|undefined,c:Car,dt:number,tell:Emit){
    const S=rig.slot, X=S.x,Y=S.y,k=cfg.console
    const desired=e?.goal??shiftXY(m.gear)
    const cx=m.gx,cy=m.gy
    const clutch=m.clutch.q/rig.clutch.travel
    const motion=(q:number,target:number,max:number,sign=0)=>{
      const f=(target-q)*k.spring
      const detent=Math.abs(q)>.75*max&&sign?sign*k.detent:0
      this.speed=clamp(this.speed+dt*(f+detent-k.drag*this.speed)/.34,-k.speed,k.speed)
      return clamp(q+this.speed*dt,-max,max)
    }
    let wall=false
    const jam=(speed=false)=>{
      if(!m.jam)tell(speed?'speed':'grind')
      m.jam=true;this.speed=0;wall=true
    }
    if(!e&&m.gear===0&&Math.abs(cy)<.004){
      this.axis='cross';m.gy=0;m.jam=false
    }
    if(this.axis==='cross'){
      m.gy=0
      if(Math.abs(desired.y)<.032)this.corner=true
      // An early diagonal push hits the web between the two vertical rails.
      const diag=Math.abs(desired.y)>.037 && Math.abs(cx)<X-S.corner
      if(diag){this.corner=false;wall=!!e}
      const aim=diag?clamp(desired.x,-X+.019,X-.019):desired.x
      m.gx=motion(cx,aim,X)
      if(!e&&Math.abs(m.gx)<.0018)m.gx=this.speed=0
      if(Math.abs(m.gx)>=X-S.corner&&Math.abs(desired.x)>X-.028&&this.corner){
        if(Math.abs(desired.y)>.012){
          this.axis='rail';m.gx=Math.sign(m.gx)*X;this.speed=0;this.corner=false
        }
      }else if(Math.abs(desired.y)>.015)wall=true
    }else{
      const wrongLane=Math.abs(desired.x-cx)>.035
      const aligned=Math.abs(desired.y)<.017
      // To turn the corner the hand must physically unload the linkage.
      if(m.jam && ((!m.gear&&aligned)||!e||(m.gear&&Math.abs(desired.y-cy)<.016)))m.jam=false
      if(m.gear && e && clutch<tune.gearMin && Math.abs(desired.y-cy)>.025){
        jam()
      }else if(wrongLane&&e&&!aligned&&Math.abs(cy)>.015){
        wall=true
        const stop=clamp(Math.abs(cy),.018,.036)
        m.gy=motion(cy,Math.sign(cy)*stop,Y)
        if(m.gear&&Math.abs(m.gy)<Y*.61&&clutch>=tune.gearMin){
          m.gear=0;tell('gear')
        }
      }else{
        if(wrongLane&&e)wall=true
        const requested:Gear=cx<0?(desired.y>0?1:2):(desired.y>0?3:-1)
        const allowed=clutch>=tune.gearMin && safeGear(requested,c.v)
        const entered=!!m.gear
        const target=!e&&entered?shiftXY(m.gear).y:
          m.jam&&entered?cy:wrongLane||aligned?0:desired.y
        const next=motion(cy,target,Y,Math.sign(cy))
        if(!entered&&Math.abs(next)>.029&&(!allowed||m.jam)){
          m.gy=Math.sign(next)*.029;jam(clutch>=tune.gearMin)
        }else{
          m.gy=next
          if(entered&&Math.abs(m.gy)<Y*.63&&clutch>=tune.gearMin){m.gear=0;tell('gear')}
          if(!m.gear&&Math.abs(m.gy)>Y*S.detent&&allowed&&!m.jam){
            m.gear=cx<0?(m.gy>0?1:2):(m.gy>0?3:-1)
            tell('gear')
          }
        }
        if(!m.gear&&Math.abs(m.gy)<.008&&(aligned||!e)){
          this.axis='cross';this.corner=true;m.gy=this.speed=0;m.jam=false
        }
      }
      if(!e&&m.gear!==0&&Math.abs(Math.abs(m.gy)-Y)<.002){
        m.gy=shiftXY(m.gear).y;this.speed=0
      }
    }
    if(wall&&!this.scrape&&!m.jam)tell('wall')
    this.scrape=wall
    if(e){
      e.x=m.gx;e.y=m.gy;e.vx=(m.gx-cx)/dt;e.vy=(m.gy-cy)/dt
      e.block=wall||m.jam||Math.abs(desired.y)>Y+.015
    }
  }
  private brake(m:Controls,e:End|undefined,dt:number,tell:Emit){
    const l=m.lever,s=rig.lever
    const prev=l.q
    const unlocked=!!e?.goal.alt
    const dy=(s.high-s.low)
    const low=unlocked?0:m.latched/s.teeth
    const target=e?clamp((e.goal.y-s.low)/dy):low
    const force=(target-l.q)*108
    dampSlider(l,force,.39,10.3,dt,low,1,5.7)
    if(unlocked)m.latched=Math.floor(l.q*s.teeth+.002)
    const notch=Math.floor(l.q*s.teeth+.003)
    if(!unlocked && notch>m.latched)m.latched=notch
    if(notch>this.lastRatchet)tell('rattle')
    this.lastRatchet=notch
    if(prev<=.20&&l.q>.20)tell('handOn')
    if(prev>.20&&l.q<=.20)tell('handOff')
    if(e){
      e.x=s.x;e.y=leverY(l.q);e.vx=0;e.vy=l.v*dy
      e.block=target<low-.04||Math.abs(e.goal.x-e.x)>.026
      if(!unlocked&&e.block&&e.goal.y<e.y-.029&&prev===l.q&&!this.pawl){tell('pawl');this.pawl=true}
    }else this.pawl=false
  }
  private pawl=false
  step(b:BodyState,c:Car,dt:number,tell:Emit,fire:()=>void){
    const m=b.mech,e=b.limbs[4],g=e.goal
    if(!g.hold&&!g.alt){e.grip=false;e.slip=false;this.starter=false;this.strain=0}
    if(e.contact!=='lever'&&!g.hold)e.grip=false
    if(!e.grip){
      pursue(4,e,b.trunk,dt)
      const touch=(p:Point)=>length2(e,p.x,p.y)<=cfg.console.grab
      e.contact=touch(rig.key)?'key':touch({x:m.gx,y:m.gy})?'gear':
        touch({x:rig.lever.x,y:leverY(m.lever.q)})?'lever':''
      if(!e.slip&&((g.hold&&e.contact==='gear'&&length2(g,m.gx,m.gy)<.064)||
          ((g.hold||g.alt)&&e.contact==='lever'&&length2(g,rig.lever.x,leverY(m.lever.q))<.064))){
        e.grip=true;tell('grip')
      }
    }
    const press=(!e.grip&&e.contact==='key'&&g.hold&&length2(g,rig.key.x,rig.key.y)<.052)
    m.key=approach(m.key,press?1:0,dt*14)
    if(m.key>.88&&!this.starter){this.starter=true;fire()}
    this.gate(m,e.grip&&e.contact==='gear'?e:undefined,c,dt,tell)
    this.brake(m,e.grip&&e.contact==='lever'?e:undefined,dt,tell)
    if(e.grip){
      const a=limit(4,e,b.trunk)
      e.reach=a.ratio
      const load=length2(e,g.x,g.y)
      e.load=clamp(load/.13)
      this.strain=clamp(this.strain+(load>cfg.console.pull?dt:-2*dt),0,.5)
      if(a.ratio>1.006||this.strain>.25){e.slip=true;e.grip=false;this.strain=0}
    }
    e.close=approach(e.close,e.grip?1:0,dt*10)
  }
}
