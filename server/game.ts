import { center, heading, road, grade, atGate, bayOK, clamp, onRamp } from '../shared/track'
import type { Notice, Cue, Stats, Exam, Frame } from '../shared/protocol'
import { DriverBody } from './body'
import { Drivetrain, DT } from './drivetrain'
import { CourseWorld } from './world'

export const HOLD=.9
const emptyStats=():Stats=>({ms:0,collisions:0,stalls:0,resets:0,rollback:0,shifts:0})
const emptyExam=():Exam=>({stage:0,second:false,first:false,hold:0,gate:0,gateOpen:false,
  rollback:0,done:false,practice:false,cp:0,elapsed:0})

/** Server-side exam state machine. The client sends intent only. */
export class Game {
  readonly drive=new Drivetrain(e=>this.cue(e))
  private readonly world=new CourseWorld(e=>this.cue(e))
  get car(){return this.drive.car}
  stats=emptyStats()
  exam=emptyExam()
  tick=0
  epoch=1
  body=new DriverBody(e=>this.cue(e))
  private cues:Cue[]=[]
  private count=0
  private timer=false
  private beep=0
  private warning=false
  private movedBack=false
  private hillLaunched=false
  private gateStop=0
  private cue(type:Notice){
    if(type==='cone'||type==='hit'||type==='barrier')this.stats.collisions++
    if(type==='stall')this.stats.stalls++
    this.cues.push({type,n:++this.count,at:this.tick})
    if(this.cues.length>8)this.cues.shift()
  }
  fresh(hill=false){
    this.stats=emptyStats()
    this.exam=emptyExam()
    if(hill)Object.assign(this.exam,{practice:true,cp:2,stage:2,first:true,second:true})
    this.timer=false
    this.place()
    if(hill)this.cue('hill')
  }
  clear(){
    this.epoch++
    this.body.release()
  }
  private place(){
    const e=this.exam
    const s=[0,67,328,477,532,281,382][e.cp]
    this.clear()
    this.body=new DriverBody(e=>this.cue(e))
    this.cues.length=0
    this.drive.reset(s,center(s),heading(s))
    this.world.reset(this.car)
    this.warning=this.movedBack=this.hillLaunched=false
    this.gateStop=0
    this.beep=0
    e.hold=0; e.rollback=0; e.done=false
    e.gateOpen=e.cp===4
    e.gate=e.gateOpen?1:0
    if(e.cp===0){e.stage=0;e.first=false;e.second=false}
    if(e.cp===1){e.stage=1;e.second=false}
    if(e.cp===2||e.cp===5)e.stage=2
    if(e.cp===3||e.cp===6)e.stage=4
    if(e.cp===4)e.stage=5
  }
  reset(missed=false){
    if(this.exam.done)return
    this.stats.resets++
    this.place()
    this.cue(missed?'miss':'reset')
  }
  step(){
    if(this.exam.done)return
    this.tick++
    const v0=this.car.v,s0=this.car.s,g0=this.car.gear
    const {starter,horn}=this.body.step(this.car)
    const c=this.drive.step(this.body.state.mech,starter),e=this.exam
    if(starter&&c.engine)this.timer=true
    if(g0!==c.gear && c.gear)this.stats.shifts++
    if(horn&&e.stage===4){
      if(atGate(c.s)&&this.gateStop>=.28&&Math.abs(c.v)<.13&&Math.cos(c.yaw)>.75){
        this.cue('gate');e.gateOpen=true;e.stage=5;e.hold=0
      }else this.cue('unsafe')
    }
    this.world.step(c,e.gate)
    c.acc+=(clamp((c.v-v0)/DT,-18,8)-c.acc)*.21
    if(c.lug>.025&&!this.warning)this.cue('lug')
    this.warning=c.lug>.025
    if(this.timer||Math.abs(c.v)>.03){
      this.timer=true
      e.elapsed+=DT; this.stats.ms=Math.round(e.elapsed*1000)
    }
    if(e.gateOpen)e.gate=clamp(e.gate+DT*.85)
    const stopped=Math.abs(c.v)<.12
    if(grade(c.s)>.04 && (e.stage===2||e.stage===3)){
      if(s0>c.s){
        e.rollback+=s0-c.s
        this.stats.rollback=Math.max(this.stats.rollback,e.rollback)
        if(e.rollback>.15&&!this.movedBack){this.movedBack=true;this.cue('rollback')}
      }else if(c.v>.12){this.movedBack=false; e.rollback=0}
    }else {e.rollback=0;this.movedBack=false}
    if(Math.abs(c.x-center(c.s))>7.6 || c.s < -10 || c.s>579){
      this.reset();return
    }
    switch(e.stage){
      case 0:
        if(c.engine && c.gear===1&&!c.hand && c.v>.65 && c.clutch<.58) {
          e.first=true; e.stage=1; this.cue('start')
        }else if(c.s>40){this.reset(true);return}
        break
      case 1:
        if(!e.second && c.engine&&c.gear===2 && c.v>1.75 && c.clutch<.56){
          e.second=true; this.cue('second')
        }
        if(c.s>=67 && e.second)e.cp=1
        if(c.s>=road.bendEnd){
          if(!e.second){this.reset(true);return}
          e.stage=2;this.cue('step')
        }
        break
      case 2:
        if(c.s>=281)e.cp=5
        if(onRamp(c.s,c.x) && stopped && Math.cos(c.yaw)>.91){
          e.hold+=DT
          if(e.hold>=HOLD){
            e.hold=0;e.stage=3;e.cp=2;this.beep=1.1
            this.cue('bite')
          }
        }else e.hold=0
        // Missing the stop can be corrected in reverse over a short distance.
        if(c.s>road.stopB+8){this.reset(true);return}
        break
      case 3:
        if(c.engine&&c.gear===1&&c.v>.58&&c.clutch<.62&&!c.hand)this.hillLaunched=true
        if(!this.hillLaunched){
          this.beep-=DT
          if(this.beep<=0){this.beep=11;this.cue('beep')}
        }
        if(c.s<road.hill+8 || c.s>road.stopB+8&&!this.hillLaunched){this.reset(true);return}
        if(c.s>=road.crest && this.hillLaunched){
          e.stage=4; e.cp=6; this.cue('crest')
        }
        break
      case 4:
        if(c.s>=477)e.cp=3
        this.gateStop=stopped&&atGate(c.s)?this.gateStop+DT:0
        e.hold=this.gateStop
        if(c.s>road.boom+1){this.reset(true);return}
        break
      case 5:
        if(c.s>=532)e.cp=4
        if(stopped&&bayOK(c.s,c.x,c.yaw)){
          if(e.hold===0)this.cue('park')
          e.hold+=DT
          if(e.hold>=HOLD && c.gear===0 && c.hand){
            e.done=true
            this.cue('pass')
            this.clear()
          }
        }else e.hold=0
        break
    }
  }
  snapshot():Frame {
    return {tick:this.tick,epoch:this.epoch,car:{...this.car},stats:{...this.stats},exam:{...this.exam},
      body:structuredClone(this.body.state),cones:this.world.snapshot(this.car.s),cues:this.cues.filter(a=>this.tick-a.at<150)}
  }
  free(){this.world.free()}
}
