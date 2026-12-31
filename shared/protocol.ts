import type { BodyState, Goal } from './rig'

export type Role = 1|2|3|4
export type Gear = -1|0|1|2|3
export type Phase = 'lobby'|'driving'|'paused'|'result'
export type Stage = 0|1|2|3|4|5
export const roles = [
  {id:1, name:'右腿', tool:'油门', desc:'稳住脚跟，控制转速', color:'#ffba35', keys:'前推给油　左键支跟　右键收脚'},
  {id:2, name:'左腿', tool:'离合 / 刹车', desc:'抬脚换踏板，找半联动', color:'#52e2bd', keys:'前推踩下　左键微调　右键抬脚横移'},
  {id:3, name:'左臂', tool:'方向盘', desc:'抓轮缘转向，按盘心鸣笛', color:'#72c7ff', keys:'左键抓轮缘　右键压盘心鸣笛'},
  {id:4, name:'右臂', tool:'挡把 / 手刹', desc:'点火、挂挡和手刹接力', color:'#ff8b68', keys:'左键抓握 / 点火　右键解锁下压手刹'}
] as const
export const gearName = (g:number) => g<0?'R':g===0?'N':String(g)
export const gearLabel = (g:number) => ['倒挡','空挡','一挡','二挡','三挡'][g+1]
export const gearSlot = (g:number) => g===0?[0,0]:[g===1||g===2?-1:1,g===1||g===3?1:-1]
export const clockText = (ms:number) => [Math.floor(ms/60000), Math.floor(ms/1000)%60].map(n=>(''+n).padStart(2,'0')).join(':')
export type Command='reset'|'hill'|'pause'|'release'|'slow'|'retract'
export type Action={seq:number,kind:Command,role?:Role,epoch:number}
export type Input={seq:number,role:Role,goal:Goal,epoch:number}
export type Seat={id:number,role:Role|0,ready:boolean,online:boolean,until:number}
export type Lobby={solo:boolean,phase:Phase,seats:Seat[],code:string,epoch:number,round:number,slow:boolean}
export type Notice='ignite'|'stall'|'lug'|'needClutch'|'speed'|'handOn'|'handOff'|'grind'|
  'gear'|'horn'|'beep'|'cone'|'hit'|'reset'|'hill'|'second'|'miss'|'bite'|'barrier'|
  'gate'|'crest'|'park'|'rollback'|'pass'|'start'|'unsafe'|'step'|'slip'|'running'|
  'rattle'|'wall'|'wheelSlip'|'bump'|'shoe'|'grip'|'pawl'|'release'|'gearOne'
export type Cue={type:Notice,n:number,at:number}
export type Stats={ms:number,stalls:number,rollback:number,collisions:number,resets:number,shifts:number}
export type Car={
  s:number,x:number,yaw:number,v:number,steer:number,gas:number,brake:number,clutch:number,
  rpm:number,engine:boolean,gear:Gear,hand:boolean,bite:number,load:number,
  start:number,lug:number,acc:number,spin:number,sliding:number,grace:number
}
export type Exam={
  stage:Stage,second:boolean,first:boolean,hold:number,gate:number,gateOpen:boolean,
  rollback:number,done:boolean,practice:boolean,cp:number,elapsed:number
}
export type Knock=[number,number,number,number,number,number,number,number]
export type Frame={
  tick:number,epoch:number,car:Car,exam:Exam,stats:Stats,body:BodyState,cones:Knock[],cues:Cue[]
}
export const rating = (t:Stats) => Math.max(0,100-t.stalls*5-t.collisions*3-Math.ceil(t.rollback*2)*2-t.resets*5)
export function comment(t:Stats) {
  if (t.rollback>=2) return '后车说它看过你的车尾了，下次坡起不用再送过来。'
  if (t.stalls>=3) return '起动机今天也参加了考试，辛苦它了。'
  if (t.collisions>=3) return '驾照可以再练，锥桶申请调去隔壁考场。'
  if (t.resets>0) return '能把车救回正轨，这一趟就没白练。'
  if (t.rollback>0.15) return '坡上那一下有点悬，好在手刹有人记得拉。'
  if (t.stalls) return '熄火没慌，离合踩得及时。下回试试一口气过。'
  if (t.collisions) return '车进库了，回去顺手把碰倒的东西扶好。'
  if (t.ms<155000) return '换挡干净，坡起利落。明天来替我带班！'
  return '手脚终于商量好了。准予毕业，驾照轮流保管！'
}
