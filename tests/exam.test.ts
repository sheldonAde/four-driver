import { test } from 'node:test'
import assert from 'node:assert/strict'
import RAPIER from '@dimforge/rapier3d-compat'
import { Game } from '../server/game'
import { Pilot } from './pilot'
await RAPIER.init()
for(const [mistakes,careful] of [[true,false],[false,false],[false,true]])test(
  'V2 全程只改变一个肢体的目标 '+(careful?'低油门、每秒约七次转向输入':mistakes?'含熄火、溜坡救回':'平稳驾驶'),t=>{
  const g=new Game(),bot=new Pilot(mistakes,careful)
  t.after(()=>g.free())
  const stages=new Set<number>()
  for(let n=0;n<6600&&!g.exam.done;n++){
    const prev=bot.phase
    const a=bot.drive({tick:g.tick,body:g.body.state,exam:g.exam,stats:g.stats,car:g.car})
    if(a)g.body.goal(a.role,a.goal)
    if(process.env.TRACE&&prev!==bot.phase)console.info(prev,g.tick,...[g.car.s,g.car.x,g.car.v,g.car.yaw,g.car.rpm,g.car.gear,g.exam.stage,g.stats.stalls,g.stats.collisions].map(n=>+n.toFixed(2)))
    for(let i=0;i<3;i++)g.step()
    stages.add(g.exam.stage)
    if(g.stats.resets>0)break
  }
  assert.ok(g.exam.done,JSON.stringify({phase:bot.phase,car:g.car,exam:g.exam,stats:g.stats}))
  assert.deepEqual([...stages],[0,1,2,3,4,5])
  assert.equal(g.stats.resets,0)
  assert.equal(g.stats.stalls,mistakes?1:0)
  assert.equal(g.stats.collisions,0)
  assert.ok(mistakes?g.stats.rollback>.5:g.stats.rollback<.05)
  console.info(g.stats)
})
