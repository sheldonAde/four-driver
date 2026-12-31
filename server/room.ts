import { Room, type Client } from '@colyseus/core'
import { randomBytes } from 'node:crypto'
import type { Role, Seat, Phase, Lobby, Input, Action } from '../shared/protocol'
import { roleList } from '../shared/rig'
import { Game } from './game'
import { DT } from './drivetrain'

type Player = {seat:Seat,lastInput:number,lastAction:number,heard:number}
const REJOIN=35
const seqOK=(k:unknown,last:number):k is number=>typeof k==='number'&&Number.isSafeInteger(k)&&k>last

/** Sockets never supply a player id, role mask, physics state or exam score. */
export class DrivingRoom extends Room {
  private players=new Map<string,Player>()
  private phase:Phase='lobby'
  private game=new Game()
  private round=1
  private serial=0
  private budget=0
  private slow=false
  private snapshotTime=0
  private lastReset=-Infinity
  private code=''
  private get solo(){return this.roomName==='trial'}
  async onCreate(options:{code?:string}){
    this.maxClients=this.solo?1:4
    this.setPatchRate(null)
    // The room name, never a client provided mode flag, selects the policy.
    await this.setPrivate(true)
    this.code=typeof options.code==='string'&&/^[0-9A-Z]{6,10}$/.test(options.code)?options.code:randomBytes(4).toString('hex').toUpperCase()
    await this.setMetadata({code:this.code})
    if(this.solo)this.phase='driving'
    this.onMessage('seat',(c,index:Role)=>{
      const p=this.players.get(c.sessionId)
      if(!p || this.solo || !['lobby','paused'].includes(this.phase))return
      if(![1,2,3,4].includes(index))return
      if(this.phase==='paused' && p.seat.role)return
      if([...this.players.values()].some(x=>x.seat.role===index)){
        c.send('notice','该岗位已经有人了');return
      }
      p.seat.role=index;p.seat.ready=false
      this.publish()
    })
    this.onMessage('ready',(c,ready:boolean)=>{
      const p=this.players.get(c.sessionId)
      if(!p || this.phase==='driving'||typeof ready!=='boolean')return
      if(!this.solo&&!p.seat.role && this.phase!=='result')return
      p.seat.ready=ready
      if(this.players.size===this.maxClients && [...this.players.values()].every(a=>a.seat.online&&a.seat.ready)){
        if(this.phase==='result'){
          this.game.fresh()
          this.slow=false
          this.round++
          this.lastReset=-Infinity
        }
        this.phase=this.solo||[...this.players.values()].every(a=>a.seat.role)?'driving':'lobby'
        this.clear()
      }
      this.publish()
    })
    this.onMessage('sync',c=>this.unicast(c))
    this.onMessage('input',(c,data:Input)=>{
      const p=this.players.get(c.sessionId)
      if(!p?.seat.online||this.phase!=='driving'||data?.epoch!==this.game.epoch||
        !seqOK(data.seq,p.lastInput)||!roleList.includes(data.role)||(!this.solo&&data.role!==p.seat.role)||!data.goal) return
      p.lastInput=data.seq
      p.heard=performance.now()
      this.game.body.goal(data.role,data.goal)
    })
    this.onMessage('action',(c,a:Action)=>{
      const p=this.players.get(c.sessionId)
      if(!p?.seat.online||this.phase!=='driving'||a?.epoch!==this.game.epoch||
        !seqOK(a.seq,p.lastAction)||typeof a.kind!=='string')return
      p.lastAction=a.seq
      switch(a.kind){
        case 'reset':
          if(this.game.tick-this.lastReset>=55){
            this.game.reset()
            this.lastReset=this.game.tick
            this.publish()
          }
          return
        case 'hill':
          if(this.solo){this.game.fresh(true);this.lastReset=-Infinity;this.publish()}
          return
        case 'pause':
          if(this.solo){this.phase='paused';this.clear();this.publish()}
          return
        case 'release':
          if(this.solo)this.game.body.release()
          else if(p.seat.role)this.game.body.release(p.seat.role)
          return
        case 'retract':
          if(a.role&&roleList.includes(a.role)&&(this.solo||p.seat.role===a.role))this.game.body.release(a.role)
          return
        case 'slow':
          if(this.solo){this.slow=!this.slow;this.publish()}
          return
      }
    })
    this.setSimulationInterval(ms=>this.run(ms),1000/60)
  }
  private run(ms:number){
    if(this.phase!=='driving'||!this.clients.length)return
    for(const p of this.players.values()){
      if(performance.now()-p.heard>1500){
        if(this.solo)this.game.body.release()
        else if(p.seat.role)this.game.body.release(p.seat.role)
      }
    }
    this.budget+=Math.min(ms*.001,.15)*(this.slow?.45:1)
    this.snapshotTime+=ms
    while(this.budget+1e-8>=DT){
      this.budget-=DT
      const epoch=this.game.epoch
      this.game.step()
      if(this.game.exam.done){
        this.phase='result';this.clear();this.publish();return
      }
      if(epoch!==this.game.epoch)this.publish()
    }
    if(this.snapshotTime>=50){this.snapshotTime%=50;this.broadcast('frame',this.game.snapshot())}
  }
  private clear(){
    this.budget=0
    this.game.clear()
    for(const p of this.players.values())p.seat.ready=false
  }
  onJoin(c:Client) {
    this.players.set(c.sessionId,{seat:{role:0,id:++this.serial,online:true,ready:false,until:0},
      lastAction:-1,lastInput:-1,heard:performance.now()})
    this.publish()
  }
  async onLeave(c:Client,consented:boolean){
    const p=this.players.get(c.sessionId)
    if(!p)return
    if(this.phase==='driving')this.phase='paused'
    p.seat.online=false
    p.seat.until=Date.now()+REJOIN*1000
    this.clear()
    this.publish()
    if(!consented && (p.seat.role||this.solo)){
      try {
        await this.allowReconnection(c,REJOIN)
        p.seat.online=true;p.seat.until=0
        p.lastAction=p.lastInput=-1
        this.publish()
        return
      }catch{ /* reservation expired; the remaining players can invite a substitute */ }
    }
    this.players.delete(c.sessionId)
    if(this.phase==='result'&&this.players.size<4&&!this.solo){
      this.game.fresh();this.phase='lobby';this.round++
    }
    this.publish()
  }
  private lobby():Lobby{
    return {slow:this.slow,solo:this.solo,phase:this.phase,code:this.code,round:this.round,epoch:this.game.epoch,
      seats:[...this.players.values()].map(p=>p.seat)}
  }
  private unicast(c:Client){
    c.send('self',this.players.get(c.sessionId)?.seat.id)
    c.send('lobby',this.lobby())
    c.send('frame',this.game.snapshot())
  }
  private publish(){
    this.broadcast('lobby',this.lobby())
    this.broadcast('frame',this.game.snapshot())
  }
  onDispose(){this.game.free()}
}
