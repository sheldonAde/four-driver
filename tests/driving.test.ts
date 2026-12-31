import { test } from 'node:test'
import assert from 'node:assert/strict'
import RAPIER from '@dimforge/rapier3d-compat'
import { Bench } from './bench'
import { rig, pad, initialGoals } from '../shared/rig'
import { DriverBody } from '../server/body'
import { spawnCar } from '../server/drivetrain'
import { road } from '../shared/track'
await RAPIER.init()
function setup(t:{after:(f:()=>void)=>void},hill=false){
  const b=new Bench()
  b.g.fresh(hill)
  t.after(()=>b.free())
  return b
}
const fmt=(n:number)=>+n.toFixed(4)
test('01 同样从 −4 厘米推至 +9.6 厘米，正踩有驱动力，踩空没有，离开会回弹',t=>{
  const a=setup(t),b=setup(t)
  for(const z of [a,b]){z.first();z.lever(false)}
  a.aim(1,.212,-.04);b.aim(1,.354,-.04)
  a.gas(.096,.212);b.gas(.096,.354)
  a.clutch(-.04,100);b.clutch(-.04,100)
  console.info('油门行程 / 车速 m/s · 正踩 / 踩空',fmt(a.c.gas),fmt(a.c.v),fmt(b.c.gas),fmt(b.c.v))
  assert.ok(a.c.gas>.88&&a.c.v>1.7)
  assert.equal(b.c.gas,0)
  assert.ok(a.c.v>b.c.v+1.4)
  a.gas(-.04);a.step(33);assert.ok(a.c.gas<.005)
})
test('02 左脚压离合横拖受侧缘限制，收脚后才可踩刹车',t=>{
  const b=setup(t)
  b.clutch();b.brake(.175,60)
  console.info('横拖后 · 左脚横坐标 / 离合 / 刹车',fmt(b.l[2].x),fmt(b.c.clutch),fmt(b.c.brake))
  assert.ok(b.c.clutch>.90&&b.c.brake===0&&b.l[2].block)
  b.clutch(-.054);b.brake(-.054);b.brake()
  assert.ok(b.c.clutch<.01&&b.c.brake>.94)
})
test('03 轮缘切向拉动有效，抓空和悬手无效，放手回正',t=>{
  const a=setup(t),b=setup(t)
  a.aim(3,-.19,0,18,true);a.aim(3,-.158,.111,25,true)
  b.aim(3,.0,-.036);b.aim(3,0,-.036,18,true);b.aim(3,.041,.075,25,true)
  console.info('轮盘角 rad · 握住 / 抓空',fmt(a.m.wheel.q),fmt(b.m.wheel.q))
  assert.ok(a.m.wheel.q>.29&&a.l[3].grip)
  assert.ok(Math.abs(b.c.steer)<.005)
  const initial=a.c.steer
  a.aim(3,-.15,.16,220,false)
  assert.ok(a.c.steer<initial*.54)
})
test('04 二挡斜拉三挡被挡住，经过中性槽能挂入',t=>{
  const b=setup(t),s=rig.slot
  b.clutch();b.select(2)
  assert.equal(b.c.gear,2)
  b.knob()
  b.grab(s.x,s.y,42)
  console.info('直接斜拉 · 实际挡杆 x/y / 受阻 / 挡位',fmt(b.m.gx),fmt(b.m.gy),b.l[4].block,b.c.gear)
  assert.ok(b.l[4].block && Number(b.c.gear)!==3 && b.m.gx<0)
  b.grab(-s.x,0);b.grab(s.x,0);b.grab(s.x,s.y)
  assert.equal(b.c.gear,3)
  console.info('过横槽 · 实际挡杆 x/y / 挡位',fmt(b.m.gx),fmt(b.m.gy),b.c.gear)
})
test('05 6 m/s 等速台架过两轴减速带，支跟时油门峰峰值更小',()=>{
  // A prescribed speed sweep isolates the suspension from the drivetrain.
  const measure=(hold:boolean)=>{
    const b=new DriverBody(()=>{}),c=spawnCar()
    c.v=6
    b.goal(1,pad(1,rig.gas.x,.045,hold))
    const y:number[]=[]
    for(let i=0;i<220;i++){
      c.s=road.bump-14+i*.1;b.step(c)
      if(i>=91)y.push(b.state.mech.gas.q/rig.gas.travel)
    }
    return Math.max(...y)-Math.min(...y)
  }
  const braced=measure(true),free=measure(false)
  console.info('油门峰峰值 · 支跟 / 悬脚',fmt(braced),fmt(free))
  assert.ok(free>.035&&braced<free*.45)
})
test('油门边缘大力踩踏会滑落，收脚挪正可恢复',t=>{
  const b=setup(t)
  b.aim(1,.275,-.05)
  b.gas(.143,.275,false,63)
  assert.ok(b.l[1].slip&&b.c.gas<.02)
  b.gas(-.06);b.gas(.09)
  assert.ok(!b.l[1].slip&&b.c.gas>.8)
})
test('非触点握拳无效，点火开关要手掌实际到位',t=>{
  const b=setup(t)
  b.aim(4,-.10,.122,51,true)
  assert.equal(b.c.engine,false)
  b.start();assert.equal(b.c.engine,true)
  b.gas(.09);b.step(105)
  assert.ok(b.c.rpm>4200&&Math.abs(b.c.v)<.001)
})
test('离合不足拒绝入挡，不能带着阻力强推，回中后才能重试',t=>{
  const b=setup(t)
  b.knob();b.grab(-.064,0);b.grab(-.064,.078)
  assert.ok(b.m.jam&&b.c.gear===0)
  b.clutch()
  assert.ok(b.m.jam&&b.c.gear===0)
  b.grab(-.064,0);b.grab(-.064,.070)
  assert.equal(b.c.gear,1)
})
test('手刹单向棘爪、解锁下压、右手互斥',t=>{
  const b=setup(t)
  b.reach(.226,.065);b.grab(.226,.065);b.grab(.226,-.09)
  assert.equal(b.m.lever.q,1)
  b.grab(.226,-.092,28,true);assert.ok(!b.c.hand)
  b.grab(.0,.0,4,true);assert.equal(b.l[4].contact,'lever')
  assert.equal(b.c.gear,0)
  b.release();b.lever(true);assert.equal(b.c.hand,true)
})
test('低转速憋熄火，要踩离合才能重新点火',t=>{
  const b=setup(t)
  b.first();b.clutch(-.048,126)
  assert.ok(!b.c.engine&&b.g.stats.stalls===1)
  b.start();assert.ok(!b.c.engine)
  b.clutch();b.start();assert.ok(b.c.engine)
  b.lever(false);b.gas();b.clutch(-.046,180)
  assert.ok(b.c.v>3&&b.g.exam.stage===1)
})
test('高速时倒挡锁止',t=>{
  const b=setup(t)
  b.first();b.lever(false);b.gas();b.clutch(-.04,214)
  b.clutch();b.select(-1)
  assert.ok(b.c.v>2&&b.c.gear===0)
})
test('手刹坡道驻车、溜坡、脚刹接力及一挡半联动救回',t=>{
  const b=setup(t,true)
  b.first();b.step(100)
  assert.equal(b.c.s,328);assert.equal(b.g.exam.stage,3)
  b.lever(false);b.step(69)
  assert.ok(b.g.stats.rollback>.52&&b.c.s<327.5)
  b.lever(true);b.step(30)
  assert.equal(b.c.v,0)
  b.gas(.062);b.clutch(.067,38)
  assert.ok(b.c.bite>.21&&b.c.bite<.62)
  b.lever(false);b.clutch(-.04,180)
  assert.ok(b.c.engine&&b.c.v>1.5)
})
test('直冲弯道锥桶倾倒，重置不跳关且清除手脚和车辆状态',t=>{
  const b=setup(t)
  b.first();b.lever(false);b.gas();b.clutch(-.05,1250)
  assert.ok(b.g.stats.collisions>=1&&b.g.snapshot().cones.length>0)
  const epoch=b.g.epoch
  b.g.reset()
  assert.ok(b.g.epoch>epoch)
  assert.equal(b.g.snapshot().cones.length,0)
  assert.equal(b.g.exam.stage,0)
  assert.equal(b.g.exam.second,false)
  assert.equal(b.g.exam.gateOpen,false)
  assert.equal(b.g.exam.hold,0)
  assert.equal(b.c.v,0)
  assert.ok(b.c.hand&&!b.c.engine&&b.c.gear===0)
  assert.deepEqual(b.l[4].goal,initialGoals()[4])
  assert.equal(b.m.wheel.q,0)
  assert.equal(b.g.stats.resets,1)
  b.g.fresh();assert.equal(b.g.stats.resets,0)
})
