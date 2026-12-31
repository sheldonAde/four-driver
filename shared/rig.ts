import type { Gear, Role } from './protocol'
import { clamp } from './track'

export type Goal={ x:number,y:number,hold:boolean,alt:boolean }
export type GoalSet=Record<Role,Goal>
export type Point={x:number,y:number}
export type Joint='gas'|'clutch'|'brake'
export type Contact=Joint|'rim'|'hub'|'gear'|'lever'|'key'|''
export const contacts:Record<Contact,string>={
  '':'悬空',gas:'油门',brake:'刹车',clutch:'离合',rim:'轮缘',hub:'盘心',gear:'挡把',lever:'手刹',key:'点火开关'
}
export type End=Point&{
  vx:number,vy:number,goal:Goal,contact:Contact,grip:boolean,load:number,reach:number,
  block:boolean,slip:boolean,close:number
}
export type Slider={q:number,v:number}
export type Trunk={fore:number,side:number,lift:number,bump:number,tilt:number}
export type Controls={
  gas:Slider,clutch:Slider,brake:Slider,wheel:Slider,lever:Slider,
  gx:number,gy:number,gear:Gear,latched:number,jam:boolean,key:number,horn:number
}
export type BodyState={limbs:Record<Role,End>,mech:Controls,trunk:Trunk}
export const roleList=[1,2,3,4] as const
// Coordinates in metres. Feet push toward +y; the wheel plane and console
// are independent local bases, with +y at the twelve-o'clock/top end.
export const rig={
  gas:{x:.212,half:.049,travel:.081,k:116,d:6.4,m:.28},
  clutch:{x:-.245,half:.063,travel:.134,k:157,d:9.1,m:.38},
  brake:{x:.005,half:.065,travel:.056,k:435,d:14.4,m:.35},
  sole:.036,
  freeY:-.042,
  wheel:{r:.19,max:1.76,rim:.019,palm:.026,hub:.058},
  slot:{x:.064,y:.068,wall:.011,corner:.012,detent:.81},
  lever:{x:.226,low:-.064,high:.065,teeth:6},
  key:{x:-.204,y:.042},
  handRadius:.041,
  wheelHub:[-.385,.985,-.135],wheelLean:20*Math.PI/180,
  stick:[.008,.892,-.202],column:[-.128,.89,-.203],
  eye:[-.265,1.26,.38],cockpitFov:56,
  bounds:{
    1:[.102,.39,-.079,.145],2:[-.403,.103,-.079,.193],
    3:[-.292,.294,-.273,.265],4:[-.277,.309,-.128,.146]
  }
} as const
export const pad=(role:Role,x:number,y:number,hold=false,alt=false):Goal=>{
  const [a,b,c,d]=rig.bounds[role]
  return {x:clamp(x,a,b),y:clamp(y,c,d),hold,alt}
}
export const initialGoals=():GoalSet=>({
  1:pad(1,rig.gas.x,rig.freeY),2:pad(2,rig.clutch.x,rig.freeY),
  3:pad(3,-.184,.048),4:pad(4,.039,-.018)
})
export function released(role:Role,prev:Goal){
  if(role<3)return pad(role,prev.x,rig.freeY)
  return pad(role,prev.x,prev.y)
}
export const leverY=(q:number)=>rig.lever.low+(rig.lever.high-rig.lever.low)*q
export const shiftXY=(gear:Gear)=>({
  x:gear===0?0:gear===1||gear===2?-rig.slot.x:rig.slot.x,
  y:gear===0?0:gear===1||gear===3?rig.slot.y:-rig.slot.y
})
export const length2=(a:Point,x:number,y:number)=>Math.hypot(a.x-x,a.y-y)
export const footPick=(role:1|2,x:number):Joint=>role===1?'gas':x<-.12?'clutch':'brake'
export const approachLabel=(r:Role,e:End,m:Controls)=>{
  if(r<=2){
    const k=footPick(r as 1|2,e.x)
    return Math.abs(e.x-rig[k].x)<=rig[k].half+rig.sole?contacts[k]:'踏板外'
  }
  if(r===3)return Math.abs(Math.hypot(e.x,e.y)-rig.wheel.r)<.046?'轮缘':Math.hypot(e.x,e.y)<.06?'盘心':'轮外'
  return length2(e,m.gx,m.gy)<.048?'挡把':length2(e,rig.lever.x,leverY(m.lever.q))<.049?'手刹':
    length2(e,rig.key.x,rig.key.y)<.045?'点火开关':'悬空'
}
