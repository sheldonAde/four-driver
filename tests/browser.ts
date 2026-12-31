/**
 * End-to-end acceptance in installed Chrome. Only reads data-* snapshots.
 * Driving and UI actions use the ordinary mouse/key path, including replay.
 * GAME_URL=http://127.0.0.1:4173 QA_MODE=solo|crew|all QA_WIDTH=1366|1920
 */
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium,type Page } from 'playwright-core'
import { Pilot,type Motion } from './pilot'
import type { Frame,Lobby,Role } from '../shared/protocol'
import { roleList } from '../shared/rig'
import { H,W,screenPoint,insideSurface } from '../client/surface'

const mode=process.env.QA_MODE??'solo'
const width=+(process.env.QA_WIDTH??1366)
const height=Math.round(width*9/16)
const game=process.env.GAME_URL??'http://127.0.0.1:4173'
const mistakes=process.env.QA_CLEAN!=='yes'
const careful=process.env.QA_CAREFUL==='yes'
const dir=resolve(process.env.QA_DIR??'reports/runs/'+mode+'-'+width)
await mkdir(dir,{recursive:true})
const log:string[]=[],warnings:string[]=[],errors:string[]=[]
const foo=(x:number)=>Math.round(1000*x)/1000
const print=(...args:unknown[])=>{
  const line=args.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')
  console.log(line);log.push(line)
}
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))
const browser=await chromium.launch({channel:process.env.CHANNEL??'chrome',headless:true,
  args:['--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN'})
print('Chrome',browser.version(),{mode,width,height,game,mistakes,careful})
type Perf={calls:number,triangles:number,fps:number}
const query=(p:Page)=>p.evaluate(()=>{
  const data=document.getElementById('desk')!.dataset
  return {frame:JSON.parse(data.frame??'null') as Frame,lobby:JSON.parse(data.lobby??'null') as Lobby,
    role:Number(data.limb),perf:JSON.parse(data.perf??'{}') as Perf,
    audio:JSON.parse(data.audio??'{}') as {state:string,rms:number,events:{kind:string,at:number}[]}}
})
const picture=(p:Page,label:string)=>p.screenshot({path:resolve(dir,label+'.png'),timeout:9500})
const act=(p:Page,k:string)=>p.locator('[data-act="'+k+'"]').last().click({timeout:4000})
const waitPhase=async(p:Page,t:string)=>{
  await p.locator('#desk[data-phase="'+t+'"]').waitFor({timeout:14000})
  // The first WebGL frame in a newly visible cockpit may compile shaders.
  // Wait for the painted HUD as well as the matching room snapshot.
  if(t==='driving')await p.locator('.roles .active[aria-pressed="true"]').waitFor({timeout:8500})
}
async function open(path:string,id:string,home=false){
  const p=await ctx.newPage()
  p.on('console',m=>{
    if(['warning','error'].includes(m.type())){
      const line=id+' '+m.type()+' '+m.text().slice(0,310)
      ;(m.type()==='error'?errors:warnings).push(line);console.log(line)
    }
  })
  p.on('pageerror',e=>{errors.push(id+' '+e.stack);console.log('uncaught',e.stack)})
  p.on('requestfailed',r=>{if(!r.url().startsWith(game))warnings.push('external '+r.url())})
  const t=performance.now()
  await p.goto(game+path+'?test=1')
  await p.locator('#desk[data-booted="yes"]').waitFor({timeout:25000})
  if(!home)await p.locator('#desk[data-frame]').waitFor({timeout:16000})
  print(id,'loaded',Math.round(performance.now()-t),'ms')
  if(id==='seat1'||id==='trial')print('WebGL',await p.locator('#desk').getAttribute('data-gpu'))
  return p
}
type Button='left'|'right'
class Operator {
  private held?:Button
  private role:Role=4
  private pad={x:0,y:0,w:W,h:H}
  constructor(public p:Page,private solo:boolean){}
  async calibrate(){
    const r=await this.p.locator('#desk').boundingBox()
    assert(r)
    this.pad={x:r.x,y:r.y,w:r.width,h:r.height}
    this.role=(await query(this.p)).role as Role
  }
  async release(){
    if(this.held)await this.p.mouse.up({button:this.held})
    this.held=undefined
  }
  async move(m:Motion){
    const {p,pad}=this,{role:r,goal:g}=m
    const dst=screenPoint(r,g.x,g.y)
    const want=g.alt?'right':g.hold?'left':undefined
    if(this.held&&(want!==this.held||r!==this.role))await this.release()
    const same=r===this.role
    if(!same&&this.solo)await p.keyboard.press('Digit'+r)
    this.role=r
    assert(this.held||insideSurface(r,dst,false),'out of pad '+JSON.stringify({m,dst}))
    const steps=careful&&same?(r===3?3:this.held||r<3?7:4):1
    await p.mouse.move(pad.x+dst.x*pad.w/W,pad.y+dst.y*pad.h/H,{steps})
    if(want&&!this.held){
      await p.mouse.down({button:want})
      this.held=want
    }
  }
}
const desc=(f:Frame)=>{
  const c=f.car,e=f.exam
  return {tick:f.tick,s:foo(c.s),x:foo(c.x),heading:foo(c.yaw),v:foo(c.v),stage:e.stage,gear:c.gear,rpm:Math.round(c.rpm),
    gas:foo(c.gas),clutch:foo(c.clutch),brake:foo(c.brake),hand:foo(f.body.mech.lever.q),wheel:foo(c.steer),stats:f.stats}
}
async function exam(pages:Page[],name:string,err=mistakes){
  const solo=pages.length===1
  const p=pages[0]
  await waitPhase(p,'driving')
  const ops=pages.map(p=>new Operator(p,solo))
  await Promise.all(ops.map(op=>op.calibrate()))
  const bot=new Pilot(err,careful)
  const traces:object[]=[],moves:object[]=[],points=new Set<string>(),fps:number[]=[],events=new Set<string>()
  const calls:number[]=[],tris:number[]=[],pagesFps:number[][]=[]
  let frameSample=-1
  const started=performance.now()
  let old=-1,tick=-1,sample=-100,prevPhase='',prior=0,lastS=0
  const shots:Promise<unknown>[]=[]
  const page=(r:Role)=>pages[solo?0:r-1]
  function photo(key:string,r:Role){
    if(!points.has(key)){
      points.add(key)
      // Capture a steady half-clutch after the interpolation buffer catches up.
      const wait=key==='bite'?270:key==='gear'?110:0
      shots.push(delay(wait).then(()=>picture(page(r),name+'-'+key)).catch(e=>errors.push(String(e))))
    }
  }
  let timeout=started
  const steps=new Set<number>(),acted=new Set<number>()
  try{
    while(performance.now()-started<(careful?305000:185000)){
      const {frame:f,lobby:l,perf,audio}=await query(p)
      if(f.tick===tick&&l.phase!=='result'){await delay(9);continue}
      tick=f.tick
      const {car:c,exam:e,stats,body:b}=f
      steps.add(e.stage)
      if(audio.events)for(const k of audio.events)events.add(k.kind)
      const now=performance.now()
      if(tick-sample>30){
        traces.push({t:Math.round(now-started),...desc(f),phase:bot.phase,fps:perf.fps})
        if(perf.fps>0&&now-started>1200){fps.push(perf.fps);calls.push(perf.calls);tris.push(perf.triangles)}
        sample=tick
      }
      if(Math.abs(c.s-lastS)>.25){lastS=c.s;timeout=now}
      if(e.stage!==old||prevPhase!==bot.phase||tick-prior>300){
        print(name,bot.phase,desc(f))
        prevPhase=bot.phase;old=e.stage;prior=tick
      }
      if(now-started>2400&&now-frameSample>=1000){
        frameSample=now
        const group=await Promise.all(pages.map(pg=>pg.evaluate(()=>JSON.parse(document.getElementById('desk')!.dataset.perf??'{}').fps)))
        if(group.every(Number.isFinite))pagesFps.push(group)
      }
      if(!c.engine&&stats.stalls>0&&f.cues.some(a=>a.type==='stall'&&tick-a.at>=6))photo('stall',2)
      if(e.stage===0&&b.limbs[4].grip&&c.gear===1)photo('gear',4)
      if(c.s>92&&c.s<110)photo('bend',3)
      if(c.s>304&&e.stage===2)photo('slope',2)
      if(e.stage===3&&c.hand&&c.gear===1&&c.clutch>.9&&!b.limbs[4].grip)photo('hill',4)
      if(e.rollback>.33&&c.v<-.2)photo('rollback',4)
      if(e.stage===3&&c.bite>.25&&c.bite<.65&&c.gas>.42&&c.hand&&c.clutch<.435&&b.trunk.tilt>.012)photo('bite',2)
      if(c.s>432&&c.s<440)photo('bump',1)
      if(e.stage===4&&c.s>=490&&c.hand&&f.body.limbs[3].contact==='hub')photo('gate',3)
      if(e.gate>.96&&c.s<505)photo('gate-open',4)
      if(e.stage===5&&c.s>=540&&c.s<548)photo('bay',3)
      if(e.stage===3&&c.s>342&&c.s<348)photo('crest',3)
      if(l.phase==='result'&&e.done){
        print('通关',name,desc(f))
        await delay(460)
        await picture(p,name+'-result')
        assert.deepEqual([...steps],[0,1,2,3,4,5])
        assert.equal(acted.size,4)
        assert(!e.practice)
        assert.equal(stats.resets,0)
        if(err){assert(stats.stalls>=1);assert(stats.rollback>.35)}
        else {assert.equal(stats.stalls,0);assert(stats.rollback<.05)}
        assert.equal(stats.collisions,0)
        assert(e.gateOpen&&e.first&&e.second&&e.done)
        await Promise.all(pages.map(x=>act(x,'ready')))
        await Promise.all(pages.map(x=>waitPhase(x,'driving')))
        await delay(460)
        const replay=await query(p)
        assert.equal(replay.frame.exam.stage,0)
        assert.equal(replay.lobby.round,l.round+1)
        assert.equal(replay.frame.car.s,0)
        assert(!replay.frame.car.engine&&replay.frame.car.hand&&!replay.frame.exam.done)
        assert.equal(replay.frame.stats.stalls,0)
        await picture(p,name+'-replay')
        print('再来一局',replay.lobby.round,desc(replay.frame));return
      }
      assert.equal(l.phase,'driving')
      if(now-timeout>19000||stats.resets>0)throw Error('no progress '+JSON.stringify(desc(f)))
      const m=bot.drive(f)
      if(m){
        const operator=ops[solo?0:m.role-1]
        await operator.move(m)
        acted.add(m.role)
        moves.push({tick,at:Math.round(now-started),phase:bot.phase,...m})
      }
      await delay(9)
    }
    throw Error('round timed out')
  }finally{
    await Promise.all(shots)
    const avg=(a:number[])=>foo(a.reduce((n,j)=>n+j,0)/Math.max(a.length,1))
    const perf={fpsSamples:fps.length,fpsMin:Math.min(...fps),fpsMean:avg(fps),fpsMax:Math.max(...fps),callsMean:avg(calls),trianglesMean:avg(tris)}
    print(name,perf,'gestures',moves.length,'audioEvents',[...events])
    print('1s samples after warmup',pagesFps.length,'min mean max by page',
      pages.map((_,j)=>pagesFps.map(row=>row[j])).map(a=>[Math.min(...a),avg(a),Math.max(...a)]))
    await writeFile(resolve(dir,name+'.json'),JSON.stringify({width,height,perf,pagesFps,events:[...events],fps,moves,traces},null,2))
  }
}
async function solo(){
  const p=await open('/solo','trial')
  await waitPhase(p,'driving')
  await delay(1150)
  await picture(p,'solo-cockpit')
  await exam([p],'solo')
  await p.close()
}
/** Multiple points per drag check continuous mouse motion through the H slot.
 * Only the separate practice case uses the hill shortcut. */
async function interactions(){
  const landing=await open('/','home',true)
  await delay(420)
  await picture(landing,'home')
  await act(landing,'help');await picture(landing,'guide')
  await act(landing,'close')
  await act(landing,'settings')
  await picture(landing,'settings')
  await act(landing,'close')
  await act(landing,'create')
  await waitPhase(landing,'lobby')
  const where=new URL(landing.url())
  assert.match(where.pathname,/^\/room\/[A-Z0-9]{6}$/)
  await landing.locator('[data-seat="1"]').click()
  await landing.locator('.station.mine').waitFor({timeout:5000})
  const plus=await open('/','code',true)
  await plus.locator('#code').fill(where.pathname.slice(-6).toLowerCase())
  await plus.locator('#code').press('Enter')
  await waitPhase(plus,'lobby')
  await plus.locator('[data-seat="1"].taken').waitFor({timeout:5000})
  assert.equal(new URL(plus.url()).pathname,where.pathname)
  await act(plus,'leave')
  await plus.locator('[data-act="create"]').waitFor()
  await plus.locator('[href="/solo"]').click()
  await waitPhase(plus,'driving')
  await landing.close();await plus.close()
  print('首页、按码加入、退出、单人入口通过')

  const p=await open('/solo','trial')
  await waitPhase(p,'driving')
  const pad=await p.locator('#desk').boundingBox()
  assert(pad)
  const key=(s:string)=>p.keyboard.press(s)
  const aim=async(r:Role,x:number,y:number,ms=370,steps=1)=>{
    const v=screenPoint(r,x,y)
    await p.mouse.move(pad.x+pad.width*v.x/W,pad.y+pad.height*v.y/H,{steps})
    await delay(ms)
  }
  const click=async(r:Role,x:number,y:number,ms=460,button:Button='left')=>{
    const v=screenPoint(r,x,y)
    await p.mouse.click(pad.x+pad.width*v.x/W,pad.y+pad.height*v.y/H,{button})
    await delay(ms)
  }
  const f=async()=>(await query(p)).frame
  await click(4,-.204,.042,600)
  assert((await f()).car.engine,'tap ignition')
  await key('Digit1')
  await aim(1,.212,.068)
  const gas=await f()
  assert(gas.car.gas>.66&&gas.car.rpm>1300&&gas.car.v===0)
  const live=(await query(p)).audio
  assert(live.rms>.0004&&live.events.some(e=>e.kind==='ignite'))
  await key('KeyM');await delay(860)
  const muted=(await query(p)).audio.rms
  assert(muted<live.rms*.01)
  await key('KeyM');await delay(560)
  const restored=(await query(p)).audio.rms
  assert(restored>.0004)
  print('Web Audio 输出 RMS · 给油、静音、恢复',foo(live.rms),foo(muted),foo(restored))
  await key('KeyQ')
  await aim(1,.348,.1)
  assert((await f()).car.gas>.66)
  await key('KeyQ')
  await aim(1,.212,.068)
  await p.mouse.down()
  await aim(1,.212,.096,210,9)
  await key('Digit2');await p.mouse.up()
  await aim(2,-.245,.175)
  const both=await f()
  assert(both.car.clutch>.985&&both.car.gas>.8&&both.body.limbs[1].goal.hold)
  await aim(2,.005,.122,315,24)
  const stuck=await f()
  assert(stuck.car.brake===0&&stuck.car.clutch>.63&&stuck.body.limbs[2].block)
  await picture(p,'pedal-stop')
  await click(2,.005,.122,260,'right')
  assert((await f()).car.clutch<.02)
  await aim(2,.005,.112)
  assert((await f()).car.brake>.94)
  await p.mouse.down({button:'right'})
  await aim(2,-.245,.13,240,14)
  const lifted=await f()
  assert(lifted.car.brake<.01&&lifted.car.clutch<.01&&lifted.body.limbs[2].x<-.225)
  await p.mouse.up({button:'right'})
  await key('KeyX');await delay(460)
  const zero=await f()
  assert(!zero.car.brake&&!zero.car.gas&&!zero.body.limbs[1].goal.hold)
  print('空挡轰油、观察、切岗保持、侧缘挡脚、右键抬脚横移、全松开通过',foo(gas.car.gas),foo(both.car.gas))
  await key('Digit4')
  await aim(4,0,0)
  await p.mouse.down();await delay(160)
  await aim(4,-.064,0,200,12)
  await aim(4,-.064,.068,370,10)
  const jam=await f()
  assert(!jam.car.gear&&jam.body.mech.jam)
  await picture(p,'jam')
  await p.mouse.up();await delay(500)
  assert(Math.abs((await f()).body.mech.gx)<.009)
  await key('Digit2');await aim(2,-.245,-.048,245,10);await aim(2,-.245,.171,330,13)
  await key('Digit4');await aim(4,0,0)
  await p.mouse.down();await delay(135)
  await aim(4,-.064,0,170,12)
  await aim(4,-.064,-.068,215,11)
  assert.equal((await f()).car.gear,2)
  await aim(4,.064,.068,200,12)
  const diag=await f()
  assert.notEqual(diag.car.gear,3)
  assert(diag.body.limbs[4].block)
  await picture(p,'diagonal')
  await aim(4,-.064,0,210,6)
  await aim(4,.064,0,285,15)
  await aim(4,.064,.068,290,11)
  const third=await f()
  assert.equal(third.car.gear,3)
  await p.mouse.up()
  await picture(p,'third')
  print('连续拖动测试通过：打齿、退回空挡、斜拉受阻、循槽三挡',foo(diag.body.mech.gx),foo(diag.body.mech.gy),third.car.gear)
  await key('Backspace');await delay(410)
  assert.equal((await f()).stats.resets,1)
  await key('Digit3')
  await aim(3,-.184,.05)
  await p.mouse.down();await delay(180)
  await aim(3,-.144,.124,250,18)
  const steer=await f()
  assert(steer.car.steer>.11&&steer.body.limbs[3].grip)
  await picture(p,'grip')
  await p.mouse.up()
  await key('KeyC');await delay(310);await picture(p,'outside')
  await key('KeyC');await key('KeyF')
  await key('KeyZ');await delay(230)
  const slow=await query(p)
  assert(slow.lobby.slow)
  const start=performance.now();await delay(1360)
  const finish=await f()
  const scale=(finish.tick-slow.frame.tick)*1000/(60*(performance.now()-start))
  assert(scale>.36&&scale<.56)
  await key('KeyZ');await act(p,'hill');await delay(1390)
  const hill=await f()
  assert(hill.exam.practice&&hill.exam.stage===3&&hill.car.hand&&hill.car.s===328)
  await key('F2');await delay(250)
  await picture(p,'debug')
  await key('F2');await key('Escape')
  await waitPhase(p,'paused')
  const paused=await f();await delay(300)
  assert.equal((await f()).tick,paused.tick)
  await act(p,'ready');await waitPhase(p,'driving')
  await delay(310)
  const resumed=await query(p)
  assert(resumed.frame.tick>paused.tick)
  assert(resumed.audio.state==='running')
  print('左臂握盘、外景、减速、坡起专项、调试、暂停继续通过',foo(steer.car.steer),'慢速倍率',foo(scale),'声音',resumed.audio.state)
  await p.close()
}
async function crew(){
  const code='RW'+Date.now().toString(36).slice(-4).toUpperCase()
  const path='/room/'+code
  const pages=await Promise.all(roleList.map(n=>open(path,'seat'+n)))
  await Promise.all(pages.map(p=>waitPhase(p,'lobby')))
  const [p1,p2,p3,p4]=pages
  await p1.locator('[data-seat="1"]').click()
  await p2.locator('[data-seat="1"].taken').waitFor({timeout:4000})
  assert(await p2.locator('[data-seat="1"]').isDisabled())
  await p1.locator('[data-seat="1"].mine').waitFor({timeout:4000})
  assert.equal(await p1.locator('[data-seat="1"].mine').count(),1)
  for(const r of [2,3,4])await pages[r-1].locator('[data-seat="'+r+'"]').click()
  for(const p of pages)await p.locator('[data-seat].mine').waitFor({timeout:4000})
  await Promise.all(pages.map(p=>p.locator('.station.taken').nth(2).waitFor({timeout:4000})))
  const {lobby}=await query(p2)
  assert.equal(new Set(lobby.seats.map(x=>x.role)).size,4)
  const seat3=lobby.seats.find(x=>x.role===3)!.id
  print('四个页面独占四席',lobby)
  const more=await open(path,'fifth',true)
  await more.waitForSelector('#desk[data-connection="full"]',{timeout:6000})
  assert(await more.getByText('这个房间坐满了').isVisible())
  await picture(more,'room-full')
  await more.close()
  print('第五人无法进入')
  for(const p of pages.slice(0,3))await act(p,'ready')
  await delay(270)
  assert.equal((await query(p1)).lobby.phase,'lobby')
  await picture(p4,'crew-room')
  await act(p4,'ready')
  await Promise.all(pages.map(p=>waitPhase(p,'driving')))
  const nums=await Promise.all(pages.map(async p=>(await query(p)).role))
  assert.deepEqual(nums,[1,2,3,4])
  assert.equal(await p1.locator('[data-act=hill]').count(),0)
  await p1.keyboard.press('Digit4')
  await p1.keyboard.press('KeyZ')
  await p1.keyboard.press('F2')
  await delay(230)
  const check=await query(p1)
  assert.equal(check.role,1);assert(!check.lobby.slow)
  assert(!await p1.locator('#debug').isVisible())
  await Promise.all(pages.map((p,j)=>picture(p,'crew-cockpit-P'+(j+1))))
  print('四人准备发车，试驾控制不可用')
  const oper=pages.map(p=>new Operator(p,false))
  await Promise.all(oper.map(op=>op.calibrate()))
  const perform=(role:Role,x:number,y:number,hold=false)=>oper[role-1].move({role,goal:{x,y,hold,alt:false},duration:0})
  await perform(1,.212,.067)
  await perform(2,-.245,.175)
  await perform(3,0,.19,true)
  await perform(4,-.204,.042,true)
  await delay(571)
  await perform(3,.095,.165,true)
  await delay(465)
  const snap=await Promise.all(pages.map(query))
  for(const d of snap){
    const c=d.frame.car
    assert(c.engine&&c.clutch>.92&&c.gas>.46&&c.steer>.08,JSON.stringify(c))
  }
  print('四路鼠标共同驱动',snap.map(d=>[d.role,d.frame.tick,foo(d.frame.car.gas),foo(d.frame.car.clutch),foo(d.frame.car.steer),Math.round(d.frame.car.rpm)]))
  // A real page reload tears down one socket and redeems that tab's token.
  await oper[3].release()
  const reload=p3.reload({waitUntil:'domcontentloaded'})
  await waitPhase(p1,'paused')
  const stopped=await query(p1)
  await reload;await waitPhase(p3,'paused')
  await p3.locator('[data-seat="3"].mine').waitFor({timeout:5000})
  const back=await query(p3)
  assert.equal(back.lobby.seats.find(s=>s.role===3)?.id,seat3)
  assert.equal(back.frame.tick,stopped.frame.tick)
  assert.equal(back.frame.car.s,stopped.frame.car.s)
  assert(!back.frame.body.limbs[3].goal.hold)
  for(const p of pages.slice(1))await act(p,'ready')
  await delay(270)
  assert.equal((await query(p1)).lobby.phase,'paused')
  await picture(p1,'crew-reconnect')
  await act(p1,'ready')
  await Promise.all(pages.map(p=>waitPhase(p,'driving')))
  await delay(450)
  const resumed=await query(p1)
  assert(resumed.frame.tick>back.frame.tick)
  assert(resumed.frame.car.gas<.01&&resumed.frame.car.clutch<.01)
  print('刷新断连、暂停、原座重连、三人确认仍暂停、四人恢复',back.frame.tick,resumed.frame.tick)
  // Reopen a fresh private room. The exam starts with a completely clean log.
  const race='/room/RW'+Date.now().toString(36).slice(-4).toUpperCase()
  if(mode!=='room'){
    await Promise.all(pages.map(x=>x.goto(game+race+'?test=1')))
    await Promise.all(pages.map(x=>waitPhase(x,'lobby')))
    for(let j=0;j<4;j++)await pages[j].locator('[data-seat="'+(j+1)+'"]').click()
    await Promise.all(pages.map(x=>act(x,'ready')))
    await Promise.all(pages.map(x=>waitPhase(x,'driving')))
    await delay(550)
    await exam(pages,'crew')
  }
  await Promise.all(pages.map(p=>p.close()))
}
/** Use a same-origin wrapper only in the test browser. A click outside the
 * iframe produces a genuine blur event, even on headless hosts that emulate
 * focus on every tab. The application and socket paths are unchanged. */
async function focus(){
  const p=await ctx.newPage()
  p.on('pageerror',e=>errors.push(e.message))
  await p.setViewportSize({width:1600,height:950})
  await p.route(game+'/focus-harness',r=>r.fulfill({
    contentType:'text/html',
    body:'<!doctype html><style>body{margin:0}iframe{display:block;border:none}</style>'+
      '<iframe width="1600" height="900" src="/solo?test=1"></iframe><button style="height:48px">Outside</button>'
  }))
  await p.goto(game+'/focus-harness')
  const frame=p.frameLocator('iframe')
  const summary=()=>frame.locator('#desk').evaluate(d=>{
    const f:Frame=JSON.parse(d.getAttribute('data-frame')!)
    return {focus:document.hasFocus(),gas:f.car.gas,clutch:f.car.clutch,held:f.body.limbs[1].goal.hold,
      phase:d.getAttribute('data-phase')}
  })
  await frame.locator('.roles .active').waitFor({timeout:9000})
  await frame.locator('#tab1').click()
  await p.mouse.move(301,627);await p.mouse.down();await delay(520)
  const first=await summary()
  assert(first.focus&&first.gas>.8&&first.held)
  await p.keyboard.press('Digit2');await p.mouse.up();await p.mouse.move(107,602)
  await delay(420)
  const both=await summary()
  assert(both.held&&both.gas>.8&&both.clutch>.95)
  await p.getByText('Outside').click()
  await delay(520)
  const second=await summary()
  assert(!second.focus&&second.gas<.001&&!second.held&&second.clutch<.001&&second.phase==='driving')
  print('失焦释放全部试驾目标',both,second)
  await p.close()
}
try{
  assert(['controls','crew','room','solo','focus','all'].includes(mode),'Unknown QA_MODE')
  if(mode==='focus')await focus()
  if(mode==='controls'||mode==='all')await interactions()
  if(mode==='crew'||mode==='room'||mode==='all')await crew()
  if(mode==='solo'||mode==='all')await solo()
  assert.equal(errors.length,0,errors.join(' / '))
  print('PASS')
}catch(e){
  console.error(e);errors.push(String(e));process.exitCode=1
  for(const [j,p] of ctx.pages().entries()){
    await picture(p,'failure-'+j).catch(()=>{})
    const data=await query(p).catch(()=>null)
    if(data)await writeFile(resolve(dir,'failure-'+j+'.json'),JSON.stringify(data,null,2))
  }
}finally{
  await writeFile(resolve(dir,'log.txt'),[...log,'Warnings '+warnings.length,...warnings,'Errors '+errors.length,...errors].join('\n'))
  await browser.close()
}
