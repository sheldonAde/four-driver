import { Game } from '../server/game'
import { rig, pad, shiftXY, leverY } from '../shared/rig'
import type { Role, Gear } from '../shared/protocol'
/** Test rig drives the same goal interface used by network input. */
export class Bench{
  readonly g=new Game()
  get c(){return this.g.car}
  get m(){return this.g.body.state.mech}
  get l(){return this.g.body.state.limbs}
  step(n=1){for(let i=0;i<n;i++)this.g.step()}
  aim(r:Role,x:number,y:number,ticks=24,hold=false,alt=false){
    this.g.body.goal(r,pad(r,x,y,hold,alt));this.step(ticks)
  }
  gas(y=.094,x:number=rig.gas.x,hold=true,n=27){this.aim(1,x,y,n,hold)}
  clutch(y=.179,n=30){this.aim(2,rig.clutch.x,y,n)}
  brake(y=.121,n=30){this.aim(2,rig.brake.x,y,n)}
  reach(x:number,y:number,n=24){this.aim(4,x,y,n)}
  grab(x:number,y:number,n=21,alt=false){this.aim(4,x,y,n,true,alt)}
  release(t=12){this.g.body.release(4);this.step(t)}
  start(){
    this.reach(rig.key.x,rig.key.y)
    this.grab(rig.key.x,rig.key.y,13)
    this.release()
  }
  lever(up:boolean){
    const p=rig.lever
    this.reach(p.x,leverY(this.m.lever.q),28)
    this.grab(p.x,leverY(this.m.lever.q),8,!up)
    this.grab(p.x,up?.089:-.09,27,!up)
    this.release()
  }
  knob(){
    const {gx:x,gy:y}=this.m
    this.reach(x,y,27);this.grab(x,y,9)
  }
  select(g:Gear){
    this.knob()
    if(this.c.gear!==0)this.grab(this.m.gx,0)
    const {x,y}=shiftXY(g)
    this.grab(x,0)
    this.grab(x,y)
    this.release(17)
  }
  first(){this.start();this.clutch();this.select(1)}
  free(){this.g.free()}
}
