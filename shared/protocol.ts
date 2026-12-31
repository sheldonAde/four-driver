export type Role = 1|2|3|4
export type Gear = -1|0|1|2|3
export type Phase = 'lobby'|'driving'|'paused'|'result'
export type Stage = 0|1|2|3|4|5
export const roles = [
  {id:1, name:'油门', desc:'点火、稳住转速', color:'#ffb329', keys:'W 油门　I 点火　Shift 细调'},
  {id:2, name:'刹车', desc:'制动、控制离合', color:'#ff765d', keys:'S 刹车　空格 离合　Shift 慢放'},
  {id:3, name:'方向盘', desc:'绕锥桶、鸣笛', color:'#54d6bb', keys:'A / D 转向　H 鸣笛'},
  {id:4, name:'挂挡', desc:'选挡、收放手刹', color:'#90bafe', keys:'拖动挡把　1 / 2 / 3 / N / R 切挡　B 手刹'}
] as const
export const gearName = (g:number) => g<0?'R':g===0?'N':String(g)
export const gearLabel = (g:number) => ['倒挡','空挡','一挡','二挡','三挡'][g+1]
export const gearSlot = (g:number) => g===0?[0,0]:[g===1||g===2?-1:1,g===1||g===3?-1:1]
export const clockText = (ms:number) => [Math.floor(ms/60000), Math.floor(ms/1000)%60].map(n=>(''+n).padStart(2,'0')).join(':')
export interface Pedals {
  gas:boolean, brake:boolean, clutch:boolean, left:boolean, right:boolean, fine:boolean, slow:boolean
}
export const emptyPedals = ():Pedals=>({gas:false,brake:false,clutch:false,left:false,right:false,fine:false,slow:false})
export const owners:Record<keyof Pedals,Role>={gas:1, fine:1, brake:2, clutch:2, slow:2, left:3, right:3}
export const actionRoles = {ignite:1,horn:3,gear:4,hand:4} as const
export type Control = keyof typeof actionRoles
export type Command = Control|'reset'|'hill'|'pause'
export type Action = {seq:number, kind:Command, gear?:Gear, epoch:number}
export type Input = {seq:number, held:Partial<Pedals>, epoch:number}
export type Seat = {id:number,role:Role|0,ready:boolean,online:boolean,until:number}
export type Lobby = {solo:boolean, phase:Phase, seats:Seat[], code:string, epoch:number, round:number}
export type Notice = 'ignite'|'stall'|'lug'|'needClutch'|'speed'|'handBusy'|'handOn'|'handOff'|'grind'|
  'clash'|'gear'|'horn'|'beep'|'cone'|'hit'|'reset'|'hill'|'second'|'miss'|'bite'|'barrier'|
  'gate'|'crest'|'park'|'rollback'|'pass'|'start'|'unsafe'|'step'|'gearOne'|'slip'|'running'
export type Cue = {type:Notice,n:number,at:number}
export type Stats = {ms:number,stalls:number,rollback:number,collisions:number,resets:number,shifts:number}
export type Car = {
  s:number,x:number,yaw:number,v:number,steer:number,gas:number,brake:number,clutch:number,foot:number,
  rpm:number,engine:boolean,gear:Gear,hand:boolean,reach:number,conflict:boolean,bite:number,load:number,
  start:number,lug:number,acc:number,spin:number,sliding:number
}
export type Exam = {
  stage:Stage,second:boolean,first:boolean,hold:number,gate:number,gateOpen:boolean,
  rollback:number,done:boolean,practice:boolean,cp:number,elapsed:number
}
export type Knock = [number,number,number,number,number,number,number,number]
export type Frame = {
  tick:number,epoch:number,car:Car,exam:Exam,stats:Stats,cones:Knock[],cues:Cue[]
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
