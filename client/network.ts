import { Client, type Room } from 'colyseus.js'
import { type Command, type Frame, type Lobby, type Role, type Car } from '../shared/protocol'
import { roleList, type Goal, type End } from '../shared/rig'
import { clamp, mix } from '../shared/track'

type Arrival={at:number,f:Frame}
const sleep=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))
export type ConnectionState='joining'|'online'|'retrying'|'full'|'failed'
const lerpObjects=<T extends object>(a:T,b:T,t:number,keys:(keyof T)[]):T=>{
  const out={...b}
  for(const k of keys)out[k]=mix(Number(a[k]),Number(b[k]),t) as T[keyof T]
  return out
}
const carKeys:(keyof Car)[]=['s','x','yaw','v','steer','gas','brake','clutch','rpm','bite','load','start','lug','acc','spin','sliding']
const endKeys:(keyof End)[]=['x','y','vx','vy','load','reach','close']
export class Connection{
  private client=new Client(location.origin.replace(/^http/,'ws'))
  private room?:Room
  private seq=0
  private buffer:Arrival[]=[]
  private intentional=false
  private tokenKey='rw-return-'+location.pathname
  lobby?:Lobby
  frame?:Frame
  self=0
  state:ConnectionState='joining'
  get id(){return this.room?.roomId}
  get seat(){return this.lobby?.seats.find(s=>s.id===this.self)}
  get online(){return this.state==='online'}
  get driving(){return this.online&&this.lobby?.phase==='driving'}
  onLobby=(_l:Lobby)=>{}
  onFrame=(_f:Frame,_newEpoch:boolean)=>{}
  onNotice=(_s:string)=>{}
  onConnection=(_s:ConnectionState)=>{}
  private emit(state:ConnectionState){
    this.state=state;this.onConnection(state)
  }
  async join(solo:boolean,code:string){
    this.emit('joining')
    // Session storage is per tab. Only a same-tab reload may use its short-lived
    // token. Following or duplicating an invite never steals another socket.
    const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
    let cached=''
    try{
      if(nav?.type==='reload')cached=sessionStorage.getItem(this.tokenKey)??''
      sessionStorage.removeItem(this.tokenKey)
    }catch{}
    if(cached){
      for(const t of [120,290,540]){
        try{await sleep(t);this.attach(await this.client.reconnect(cached));return}catch{}
      }
    }
    try{
      if(solo)this.attach(await this.client.create('trial'))
      else{
        const res=await fetch('/api/rooms/'+encodeURIComponent(code),{method:'POST'})
        if(!res.ok)throw Error('invalid invitation')
        const {id}=await res.json()
        this.attach(await this.client.joinById(id))
      }
    }catch(err){
      const text=String((err as Error).message)
      this.emit(/locked|full|seat reservation expired|no available seats/i.test(text)?'full':'failed')
    }
  }
  private attach(r:Room){
    this.room=r
    this.buffer=[]
    this.emit('online')
    try{sessionStorage.setItem(this.tokenKey,r.reconnectionToken)}catch{}
    r.onMessage('self',(id:number)=>{
      this.self=id
      if(this.lobby)this.onLobby(this.lobby)
    })
    // The room publishes lobby first and the matching authoritative body next.
    // Never paint an exam result/new round with the previous epoch's frame.
    let pending:Lobby|undefined
    r.onMessage('lobby',(l:Lobby)=>{
      if(l.epoch!==this.frame?.epoch){pending=l;return}
      pending=undefined
      this.lobby=l;this.onLobby(l)
    })
    r.onMessage('frame',(f:Frame)=>{
      const reset=this.frame?.epoch!==f.epoch
      if(reset)this.buffer=[]
      if(!reset&&this.frame&&f.tick<this.frame.tick)return
      this.frame=f
      if(pending&&pending.epoch===f.epoch){
        this.lobby=pending
        pending=undefined
        this.onLobby(this.lobby)
      }
      this.buffer.push({at:performance.now(),f})
      if(this.buffer.length>8)this.buffer.shift()
      this.onFrame(f,reset)
    })
    r.onMessage('notice',(v:string)=>this.onNotice(v))
    r.onError(()=>this.onNotice('连接暂时不稳定'))
    r.onLeave(()=>{
      if(!this.intentional&&r===this.room)void this.reconnect(r.reconnectionToken)
    })
    r.send('sync')
  }
  private async reconnect(token:string){
    this.emit('retrying')
    const deadline=Date.now()+33500
    for(let i=0;Date.now()<deadline&&!this.intentional;i++){
      await sleep(Math.min(2000,280+i*290))
      try{
        const r=await this.client.reconnect(token)
        if(this.intentional){void r.leave();return}
        this.attach(r);return
      }catch{}
    }
    if(!this.intentional)this.emit('failed')
  }
  async leave(){
    this.intentional=true
    try{sessionStorage.removeItem(this.tokenKey)}catch{}
    if(this.room&&this.online)await Promise.race([this.room.leave(),sleep(650)])
    location.href='/'
  }
  pick(role:Role){this.room?.send('seat',role)}
  ready(v=true){this.room?.send('ready',v)}
  send(role:Role,goal:Goal){
    if(this.driving&&this.frame)this.room?.send('input',{role,goal,seq:++this.seq,epoch:this.frame.epoch})
  }
  command(kind:Command,role?:Role){
    if(this.driving&&this.frame)this.room?.send('action',{kind,role,seq:++this.seq,epoch:this.frame.epoch})
  }
  sample(now=performance.now()){
    if(!this.frame||!this.driving||this.buffer.length<2)return this.frame
    const time=now-58
    const i=this.buffer.findIndex(b=>b.at>=time)
    if(i<=0)return i===0?this.buffer[0].f:this.frame
    const u=this.buffer[i-1],v=this.buffer[i],t=clamp((time-u.at)/Math.max(1,v.at-u.at))
    const a=u.f,b=v.f
    const limbs={...b.body.limbs}
    for(const r of roleList)limbs[r]=lerpObjects(a.body.limbs[r],b.body.limbs[r],t,endKeys)
    const mech=lerpObjects(a.body.mech,b.body.mech,t,['gx','gy','key','horn'])
    for(const k of ['gas','clutch','brake','wheel','lever'] as const)mech[k]=lerpObjects(a.body.mech[k],b.body.mech[k],t,['q','v'])
    const trunk=lerpObjects(a.body.trunk,b.body.trunk,t,['side','fore','lift','tilt','bump'])
    const car=lerpObjects(a.car,b.car,t,carKeys)
    return {...b,car,body:{limbs,mech,trunk},exam:{...b.exam,gate:mix(a.exam.gate,b.exam.gate,t)}}
  }
}
