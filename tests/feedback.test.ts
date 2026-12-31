import { test } from 'node:test'
import assert from 'node:assert/strict'
import RAPIER from '@dimforge/rapier3d-compat'
import { Bench } from './bench'
import { DriverBody } from '../server/body'
import { cfg,limit } from '../server/motion'
import { spawnCar, tune } from '../server/drivetrain'
import { rig,pad,initialGoals,leverY,shiftXY,roleList,type Point } from '../shared/rig'
import type { Notice,Role } from '../shared/protocol'
import { insideSurface,localPoint,screenPoint } from '../client/surface'

await RAPIER.init()

test('三挡退回空挡，静止可入倒挡并带动车身后退',t=>{
  const b=new Bench()
  t.after(()=>b.free())
  b.start()
  b.clutch()
  b.select(3);assert.equal(b.c.gear,3)
  b.select(0);assert.equal(b.c.gear,0)
  b.select(-1);assert.equal(b.c.gear,-1)
  b.lever(false);b.gas(.057);b.clutch(-.045,94)
  assert.ok(b.c.v< -1&&b.c.s< -1&&b.c.engine)
  assert.equal(b.g.exam.stage,0)
})

test('触点有行程，按住点火或盘心只触发一次，离开盘心后松开再按可重触发',()=>{
  const cues:Notice[]=[]
  const b=new DriverBody(k=>cues.push(k)),c=spawnCar()
  let starts=0,horns=0
  const advance=(n:number)=>{
    for(let i=0;i<n;i++){
      const {starter,horn}=b.step(c)
      if(starter)starts++
      if(horn)horns++
    }
  }
  b.goal(4,pad(4,rig.key.x,rig.key.y,true))
  b.goal(3,pad(3,-.19,0,false,true))
  advance(1);assert.equal(starts,0)
  advance(100);assert.equal(starts,1);assert.equal(horns,0)
  b.goal(3,pad(3,0,0,false,true))
  advance(110);assert.equal(starts,1);assert.equal(horns,1)
  b.release();advance(38)
  b.goal(3,pad(3,0,0,false,true));advance(24)
  assert.equal(horns,2)
  assert.equal(cues.filter(e=>e==='horn').length,2)
})

test('急刹时安全带限制前倾，拉手刹会耗尽伸展范围，回稳后可以重新握住',()=>{
  const b=new DriverBody(()=>{}),c=spawnCar(),t=b.state.trunk
  const p={x:rig.lever.x,y:leverY(1)},e=b.state.limbs[4]
  const goal=pad(4,p.x,p.y,true)
  b.goal(4,goal)
  for(let j=0;j<36;j++)b.step(c)
  const quiet=limit(4,p,t).ratio
  assert.ok(e.grip&&e.contact==='lever')
  c.acc=-8.1
  for(let j=0;j<34;j++)b.step(c)
  const braking=limit(4,p,t).ratio
  console.info('手刹顶端所需臂展 / 可用臂展 · 平稳 / 急刹',quiet.toFixed(4),braking.toFixed(4),'前倾 mm',Math.round(t.fore*1000))
  assert.ok(t.fore>.066&&t.fore<=cfg.torso.foreMax)
  assert.ok(braking>1.006&&quiet<1&&e.slip&&!e.grip)
  assert.deepEqual(e.goal,goal)
  assert.equal(b.state.mech.lever.q,1)
  b.release(4);c.acc=0
  for(let j=0;j<72;j++)b.step(c)
  b.goal(4,goal);for(let j=0;j<24;j++)b.step(c)
  assert.ok(e.grip&&Math.abs(t.fore)<.002)
})

test('低速防熄火宽限只在行驶后制动出现，足够让手刹接手并换踩离合',t=>{
  const b=new Bench()
  t.after(()=>b.free())
  b.first();b.lever(false);b.gas();b.clutch(-.04,147)
  assert.ok(b.c.v>3)
  b.gas(-.04);b.brake(-.05);b.reach(rig.lever.x,leverY(0))
  b.brake(.125,1)
  for(let j=0;j<75&&b.c.v>.05;j++)b.step()
  assert.ok(b.c.v<.05&&b.c.engine&&b.c.grace>tune.brakeGrace-.42)
  b.grab(rig.lever.x,leverY(0),9);b.grab(rig.lever.x,.093,23);b.release()
  b.brake(-.05,14);b.clutch(-.05,18);b.clutch()
  assert.ok(b.c.hand&&b.c.clutch>.95&&b.c.engine&&!b.c.grace)
  assert.equal(b.g.stats.stalls,0)
})

test('非有限目标无效，越界目标截断，空挥受速限约束且不会瞬移到开关',()=>{
  const b=new DriverBody(()=>{}),c=spawnCar(),e=b.state.limbs[4]
  const origin=initialGoals()[4]
  b.goal(4,{x:NaN,y:Infinity,hold:true,alt:true})
  assert.deepEqual(origin,e.goal)
  b.goal(4,{x:-1000,y:900,hold:true,alt:false})
  assert.deepEqual(e.goal,pad(4,-1000,900,true))
  const {starter}=b.step(c)
  assert.ok(Math.hypot(e.x-origin.x,e.y-origin.y)<=cfg.hand.speed*tune.step+.0001)
  assert.ok(!starter&&e.contact!=='key')
})

test('两种视角的脚舱、盘心、上轮缘、H 槽与手刹触点可抵达并正确反投影',()=>{
  const cases:Record<Role,Point[]>={
    1:[{x:.212,y:-.042},{x:.212,y:.097}],
    2:[{x:-.245,y:.175},{x:.005,y:.132},{x:.005,y:-.043}],
    3:[{x:0,y:0},{x:0,y:.19},{x:-.19,y:0},{x:.19,y:0}],
    4:[rig.key,shiftXY(0),shiftXY(-1),shiftXY(1),shiftXY(2),shiftXY(3),
      {x:rig.lever.x,y:leverY(0)},{x:rig.lever.x,y:leverY(1)}]
  }
  for(const ext of [true,false])for(const r of roleList)for(const p of cases[r]){
    const at=screenPoint(r,p.x,p.y,ext),q=localPoint(r,at,ext)
    assert.ok(insideSurface(r,at,ext),JSON.stringify({r,at,ext}))
    assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<1e-6)
  }
})
