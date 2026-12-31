import { roles, type Role, type Frame, type Notice } from '../../shared/protocol'
import { rig, contacts, approachLabel, type End } from '../../shared/rig'
import { road, atGate, onRamp, bayOK, center, heading } from '../../shared/track'
import type { Controls } from '../controls'

export type Tip={who:Role|0,line:string,target?:'key'|'knob'|'lever'|'gas'|'clutch'|'brake'|'wheel'|'horn'}
const info=(who:Tip['who'],line:string,target?:Tip['target']):Tip=>({who,line,target})
const grip=()=>info(4,'握住挡把，先向左再向上挂一挡','knob')
const unlock=()=>info(4,'右键抓住手刹，向下拖到底','lever')
const hold=()=>info(4,'左键抓住手刹，向上拉紧','lever')
const declutch=()=>info(2,'左脚对准离合，向前推到底','clutch')
const neutral=()=>info(4,'抓挡把，竖直退回中间横槽后松手','knob')
const ignition=()=>info(4,'把手移到点火开关，按住左键','key')

export function lesson(f:Frame):Tip{
  const {car:c,exam:e,body:{mech:m},stats}=f
  const speed=Math.abs(c.v), still=speed<.14
  const onHill=e.stage===2||e.stage===3,going=c.v>.6
  const ready=onRamp(c.s,c.x)
  const handoff=(e.stage===2&&ready||e.stage===4&&atGate(c.s)||e.stage===5&&bayOK(c.s,c.x,c.yaw))&&speed<1.62
  if(c.v<-.22&&onHill&&c.gear!==-1&&!c.hand)return info(4,'正在溜坡！立刻上拉手刹','lever')
  const left=f.body.limbs[2]
  if(left.block&&Math.abs(left.x-left.goal.x)>.081&&left.goal.y>.008)
    return info(2,'侧缘挡脚，按住右键抬脚横移')
  if(c.lug>.13||c.engine&&c.grace>0&&c.gear){
    if(!c.hand&&c.brake>.15&&c.grace>1.3)return hold()
    return info(2,'发动机快熄火了，赶快踩满离合','clutch')
  }
  if(!c.engine){
    if(!c.hand&&speed<1.4&&c.gear!==0)return hold()
    if(c.gear&&c.clutch<.82)return info(2,'已熄火，踩满离合再让右手点火','clutch')
    if(stats.stalls&&!c.rpm)return info(4,'按住点火，稳油后再缓抬离合','key')
    return ignition()
  }
  if(m.jam)return c.clutch<.82?info(2,'离合未分离，踩到底再重新挂挡','clutch'):info(4,'先松开挡把卸力，再沿槽重挂','knob')
  if(handoff){
    if(!c.hand)return hold()
    if(c.gear&&c.clutch<.82)return declutch()
    if(e.stage===5&&c.gear)return neutral()
    if(e.stage===2&&still)return info(0,'保持停车，手刹接住再换脚')
  }
  if(e.stage===5&&bayOK(c.s,c.x,c.yaw)){
    if(!still)return info(2,'踩刹车，在绿框内停稳','brake')
    if(!c.hand)return hold()
    if(c.gear&&c.clutch<.82)return declutch()
    if(c.gear)return neutral()
    return info(0,'保持空挡，等待考官确认')
  }
  if(e.stage===4&&atGate(c.s)){
    if(!still)return info(2,'踩下中间刹车，在道闸前停稳','brake')
    if(c.gear&&c.clutch<.82)return declutch()
    if(e.hold<.28)return info(0,'保持停车，等车身停稳')
    return info(3,'右键按住方向盘中心鸣笛','horn')
  }
  const hillStart=e.stage===3&&c.s<344
  if(e.stage===0||still||hillStart&&!going||c.hand||c.gear===0&&speed<2.1){
    if(c.gear!==1&&c.clutch<.82)return declutch()
    if(c.gear!==1)return c.gear===0?grip():neutral()
    if(c.gas<(onHill?.55:.31))return info(1,'对准油门，前推至约六成','gas')
    if(onHill&&c.hand&&c.clutch>.48)return info(2,'慢慢抬脚，离合保留约四成','clutch')
    if(c.hand)return onHill&&c.bite>.2?info(4,'车头抬起了！右键抓手刹下压','lever'):unlock()
    if(c.clutch>.17)return info(2,'缓慢抬离合，车动后完全收脚','clutch')
    if(c.brake>.03)return info(2,'松开刹车，右键收脚','brake')
    if(m.lever.q>.02)return unlock()
    return info(1,'让转速稳住，保持给油','gas')
  }
  if(e.stage===1){
    if(!e.second){
      if(c.gear===2)return info(2,'缓抬离合，接上二挡动力','clutch')
      if(c.s<14&&c.gear===1&&speed<4.3)return info(1,'保持直行，准备升二挡','gas')
      if(c.clutch<.82)return info(2,'准备升二挡，离合踩到底','clutch')
      if(c.gear===0)return info(4,'挡把沿横槽到左端，向下挂二挡','knob')
      return info(4,'抓紧挡把，从一挡竖直拉到二挡','knob')
    }
    if(c.gas>.53&&c.s<248)return info(1,'把油门收至三成，好转弯','gas')
    if(c.clutch>.22)return info(2,'左脚收回，准备转踩刹车','brake')
    if(c.s>236)return info(3,'出弯提前回正，沿虚线上坡','wheel')
    return info(3,'握轮缘沿圆弧拖，出弯提前松手','wheel')
  }
  if(e.stage===2){
    if(c.s>road.stopB)return info(0,'越过停车区，倒回黄框或回检查点')
    if(ready&&Math.abs(Math.cos(c.yaw))<.91)return info(3,'车身摆正，朝向坡顶再停车','wheel')
    if(c.s<312)return info(1,c.gas<.4?'上坡前稳住六成油，别太早收':'快到黄框再收油，准备脚刹','gas')
    if(c.gas>.13)return info(1,'右键收油，准备坡道定点','gas')
    if(!ready&&speed<3)return info(1,'还没进黄框，慢慢补油到位','gas')
    if(ready&&speed<1.6)return hold()
    if(ready||c.s+c.v*c.v/15>322)return info(2,'踩中间刹车，快停时喊右手接力','brake')
    return info(2,'抬脚横移至刹车，进黄框再踩','brake')
  }
  if(e.stage===3)return info(1,'稳住一挡，给足油通过坡顶','gas')
  if(e.stage===4){
    if(c.s<414)return info(2,'下坡准备脚刹，先抬脚再横移','brake')
    if(c.s<449)return info(1,'减速带！左键支住脚跟稳油门','gas')
    if(c.s<472)return info(0,'准备到道闸，蓝框内停车鸣笛')
    if(c.s>road.gateB)return info(0,'已过蓝框，倒回或按退格回检查点')
    if(c.gas>.07)return info(1,'收油，准备在蓝框停车','gas')
    return info(2,c.s<488?'到蓝框再踩中间刹车':'踩下中间刹车，手刹接力停车','brake')
  }
  if(e.gate<.86)return info(0,'道闸抬起中，稍候再出发')
  if(c.s>road.parkB)return info(0,'越过车位，倒回绿框或回检查点')
  if(c.s<549)return info(3,'稍向右靠，摆正车身进绿框','wheel')
  if(Math.abs(c.x-road.bayX)>1.82||Math.cos(c.yaw)<.935)return info(3,'修正方向，沿车位中线停放','wheel')
  if(c.gas>.14)return info(1,'松开油门，准备停车','gas')
  return info(2,'在绿框内停稳，交给右手拉手刹','brake')
}
export function contact(f:Frame,i:Controls){
  const id=i.role,b=f.body,e=b.limbs[id]
  if(i.observed)return '观察中'
  if(e.slip)return id===1?'已滑脱':'已脱手'
  const what=e.contact?contacts[e.contact]:approachLabel(id,e,b.mech)
  if(e.block&&id===4&&b.mech.jam)return '顶住了'
  if(e.block&&id===2&&Math.abs(e.x-e.goal.x)>.07)return '侧缘挡脚'
  if(e.grip)return id===1?'支跟 · '+what:'握住'+what
  if(id===2&&e.goal.hold)return '微调 · '+what
  if(e.contact==='hub'&&e.goal.alt)return '鸣笛'
  if(e.contact==='key'&&e.goal.hold)return '点火'
  if(e.block&&e.load>.85)return '抵住'+what
  if(e.contact)return '接触'+what
  return what==='悬空'?'悬空':'靠近'+what
}

const alerts:Partial<Record<Notice,[string,boolean?,number?]>>={
  ignite:['发动机启动'],needClutch:['带挡点火前请踩满离合',true],speed:['车速不合适，退回空挡再试',true],
  stall:['熄火了！先驻车，踩满离合再按点火',true,3300],
  grind:['打齿了！卸力，踩满离合后重挂',true],
  gate:['收到鸣笛，道闸抬起'],handOn:['手刹已拉起'],handOff:['手刹已放下'],
  beep:['后车催你了，先别松手刹！'],cone:['碰倒锥桶  −3 分',true],hit:['擦碰路沿  −3 分',true],
  reset:['已回到最近检查点，需要重新点火'],hill:['坡起练习 · 从驻车开始'],second:['二挡接合，前方连续弯道'],
  miss:['错过必考点，已回到上一检查点',true],bite:['定点成功！拉紧手刹，准备坡起'],
  barrier:['碰到道闸  −3 分',true],crest:['通过坡顶，注意下坡车速'],park:['车身入位，记得空挡和手刹'],
  unsafe:['在蓝框内停稳后再鸣笛',true],
  step:['前方黄框停车，手刹准备接力'],start:['起步成功，直线升到二挡'],
  slip:['鞋底滑了！先收脚再对准中线',true],pawl:['棘轮锁住了，用右键抓住下压',true],
  wall:['挡槽挡住了，先沿横槽推到端点',true],wheelSlip:['手臂拉太远，松开再握',true],
  running:['发动机已启动']
}
export function message(a:Notice,f:Frame,id:Role){
  if((a==='wall'||a==='pawl'||a==='running')&&id!==4||a==='slip'&&id!==1||a==='wheelSlip'&&id!==3)return
  const row=alerts[a]
  if(!row)return
  let text=row[0]
  if(a==='stall'){
    const c=f.car
    text=c.hand?'手刹拉着，离合松得太快！踩离合再点火':
      c.gas<.1?'给油不足熄火！拉手刹、踩离合再点火':'转速太低熄火！踩满离合再点火'
  }
  return {text,warn:!!row[1],life:row[2]??1600}
}
