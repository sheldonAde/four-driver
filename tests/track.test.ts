import {test} from 'node:test'
import assert from 'node:assert/strict'
import {grade,center,height,road,onRamp,atGate,bayOK} from '../shared/track'
test('坡道高度连续、坡心上坡、道闸前回到平地',()=>{
  assert.ok(grade(328)>.10)
  assert.ok(grade(428)<-.09)
  assert.ok(Math.abs(height(road.gateA))<1e-6)
  for(let n=0;n<580;n++){
    assert.ok(Math.abs(height(n+1)-height(n))<.13)
    assert.ok(Math.abs(center(n+1)-center(n))<.5)
  }
})
test('各考点按纵向距离与横向位置判定',()=>{
  assert.ok(onRamp(327,0))
  assert.ok(!onRamp(327,6))
  assert.ok(atGate(500))
  assert.ok(!atGate(507))
  assert.ok(bayOK(562,road.bayX,0))
  assert.ok(!bayOK(562,road.bayX,Math.PI))
})
