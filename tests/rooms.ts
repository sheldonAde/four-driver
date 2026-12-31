import { Client, type Room } from 'colyseus.js'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import type { Lobby, Frame, Command, Role } from '../shared/protocol'
import { pad, rig, type Goal } from '../shared/rig'
const endpoint=process.env.GAME_URL||'http://127.0.0.1:4173'
const code='R'+Date.now().toString(36).slice(-6).toUpperCase()
const link=()=>new Client(endpoint.replace('http','ws'))
const resolveCode=async()=>(await (await fetch(endpoint+'/api/rooms/'+code,{method:'POST'})).json()).id as string
const ids=await Promise.all(Array.from({length:4},resolveCode))
assert.equal(new Set(ids).size,1)
const room=ids[0]
let latest!:Lobby, state!:Frame, seq=0
const group:Room[]=[]
const seen=new Map<number,number>()
const ticks:number[]=[]
const until=async (label:string,f:()=>boolean,ms=3500)=>{
  const t=performance.now()
  while(!f()){
    if(performance.now()-t>ms)throw Error(label+' '+JSON.stringify({latest,state}))
    await delay(15)
  }
  console.log('✓',label)
}
function attach(r:Room,i:number){
  group[i]=r
  r.onMessage('lobby',(l:Lobby)=>{if(i===0)latest=l})
  r.onMessage('frame',(f:Frame)=>{if(i===0){state=f;ticks.push(f.tick)}})
  r.onMessage('notice',()=>{})
  r.onMessage('self',(id:number)=>seen.set(i,id))
  r.onError((n,e)=>console.log('socket',n,e))
  r.onLeave(()=>{})
  r.send('sync')
}
const send=(index:number,kind:Command|string)=>group[index].send('action',{seq:++seq,epoch:state.epoch,kind})
const key=(i:number,role:Role,goal:Goal)=>group[i].send('input',{seq:++seq,epoch:state.epoch,role,goal})
const reach=(x:number,y:number,hold=false,alt=false)=>key(3,4,pad(4,x,y,hold,alt))
try{
  for(let i=0;i<4;i++)attach(await link().joinById(room,{solo:true}),i)
  await until('4 个独立连接和同一房间',()=>latest?.seats.length===4&&seen.size===4)
  await assert.rejects(link().joinById(room))
  console.log('✓ 拒绝第五人')
  group[0].send('seat',1);await delay(80);group[1].send('seat',1)
  group[2].send('seat',3);group[3].send('seat',4)
  await delay(100)
  assert.equal(latest.seats[1].role,0);assert.equal(latest.solo,false)
  for(const r of group)r.send('ready',true)
  await delay(100)
  assert.equal(latest.phase,'lobby')
  group[1].send('seat',2);group[1].send('ready',true)
  await until('互斥岗位，四人准备才开车',()=>latest?.phase==='driving')
  send(3,'hill');send(3,'ignite');send(0,'hand');send(2,'pause')
  send(0,'slow')
  key(3,2,pad(2,rig.clutch.x,.172))
  key(0,4,pad(4,rig.key.x,rig.key.y,true))
  key(1,1,pad(1,.212,.1))
  await delay(220)
  assert.equal(state.car.engine,false);assert.equal(state.car.clutch,0)
  assert.equal(state.car.steer,0);assert.equal(state.car.gas,0);assert.equal(state.car.brake,0)
  assert.equal(state.car.hand,true);assert.equal(state.exam.stage,0);assert.equal(latest.phase,'driving')
  console.log('✓ 非本岗指令、试驾跳关和暂停均被服务端拦截')
  assert.equal(latest.slow,false)
  key(1,2,pad(2,rig.clutch.x,.176))
  reach(rig.key.x,rig.key.y,true)
  await until('P4 触碰点火，P2 踩离合',()=>state.car.engine&&state.car.clutch>.91)
  reach(0,0);await delay(330)
  reach(0,0,true);await delay(140)
  reach(-.064,0,true);await delay(300)
  reach(-.064,.068,true)
  await until('P4 走槽挂一挡',()=>state.car.gear===1)
  key(1,2,pad(2,rig.clutch.x,.174))
  reach(.226,.065);await delay(390)
  reach(.226,.065,false,true);await delay(150)
  reach(.226,-.096,false,true)
  await until('P4 解锁并下压手刹',()=>state.body.mech.lever.q<.02)
  const a=seq
  reach(.226,-.093)
  key(2,3,pad(3,-.19,0,true))
  key(0,1,pad(1,.212,.102))
  await delay(310)
  group[3].send('input',{role:4,goal:pad(4,.226,.09,true),epoch:state.epoch,seq:a})
  key(1,2,pad(2,rig.clutch.x,-.04))
  key(2,3,pad(3,-.169,.085,true))
  await delay(380)
  assert.equal(state.car.steer>0,true);assert.equal(state.car.hand,false)
  key(2,3,pad(3,-.169,.085))
  key(0,1,pad(1,.212,.099))
  await until('旧包无效，四人开动同一辆车',()=>state.car.s>.31&&state.car.v>1&&!state.car.hand)
  const old=seen.get(2),token=group[2].reconnectionToken
  await group[2].leave(false)
  await until('掉线保留岗位并暂停',()=>latest.phase==='paused'&&!latest.seats[2].online)
  const s=state.car.s
  await delay(220)
  assert.equal(s,state.car.s)
  await assert.rejects(link().joinById(room))
  attach(await link().reconnect(token),2)
  await until('重连角色和进度保留',()=>latest.seats[2].online&&seen.get(2)===old&&state.car.s===s)
  assert.equal(latest.seats[2].role,3)
  for(const c of group.slice(1))c.send('ready',true)
  await delay(180)
  assert.equal(latest.phase,'paused')
  group[0].send('ready',true)
  await until('四席重新确认才恢复',()=>latest.phase==='driving')
  await delay(480)
  assert.equal(state.car.gas,0)
  const stale=state.epoch
  send(0,'reset')
  await until('重置清除油门、速度与进度',()=>state.car.s===0&&state.car.v===0&&state.stats.resets===1)
  group[3].send('input',{role:4,goal:pad(4,rig.key.x,rig.key.y,true),epoch:stale,seq:++seq})
  key(1,2,pad(2,rig.clutch.x,.175))
  group[0].send('action',{seq:++seq,epoch:state.epoch,kind:'retract',role:2})
  await delay(460)
  assert(!state.car.engine&&state.car.clutch>.94)
  console.log('✓ 重置前的操作包已失效，队友不能收走别人的脚')
  await until('长时间没有输入时自动收脚，连接仍有效',()=>latest.phase==='driving'&&state.car.clutch===0&&state.body.limbs[2].goal.y<0)
  const substitute=async()=>{
    const previous=seen.get(2)
    assert.equal(await resolveCode(),room)
    attach(await link().joinById(room),2)
    await until('原房间接受新连接',()=>seen.get(2)!==previous&&latest.seats.length===4)
    group[2].send('seat',1)
    group[2].send('ready',true)
    group[1].send('seat',3)
    await delay(145)
    assert.equal(latest.phase,'paused')
    assert.equal(latest.seats.find(s=>s.id===seen.get(2))?.role,0)
    assert.equal(latest.seats.find(s=>s.id===seen.get(1))?.role,2)
    group[2].send('seat',3)
    await until('补位者只能选择空缺的左臂',()=>latest.seats.find(s=>s.id===seen.get(2))?.role===3)
    for(const r of group)r.send('ready',true)
    await until('补位确认后进度不变',()=>latest.phase==='driving'&&state.stats.resets===1)
  }
  await group[2].leave(true)
  await until('主动退出立即释放座位',()=>latest.phase==='paused'&&latest.seats.length===3)
  await substitute()
  if(process.env.QA_EXPIRY==='yes'){
    const start=performance.now()
    await group[2].leave(false)
    await until('意外断线留座',()=>latest.phase==='paused'&&latest.seats.some(s=>!s.online))
    await assert.rejects(link().joinById(room))
    const tick=state.tick
    await until('重连超时后可以补位',()=>latest.phase==='paused'&&latest.seats.length===3,41000)
    console.log('留座实际毫秒',Math.round(performance.now()-start))
    assert(performance.now()-start>34000&&state.tick===tick)
    await substitute()
  }
  console.log('通过 · 收到快照',ticks.length)
}finally{await Promise.allSettled(group.map(r=>r.leave()))}
