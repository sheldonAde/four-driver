import { Room, type Client } from '@colyseus/core'
import { randomBytes } from 'node:crypto'
import type { Seat } from '../shared/protocol'

export class DrivingRoom extends Room {
  private roster = new Map<string,Seat>()
  async onCreate(options:{code?:string}) {
    this.maxClients = this.roomName==='trial'?1:4
    await this.setPrivate(true)
    const code=options.code ?? randomBytes(4).toString('hex').toUpperCase()
    await this.setMetadata({code})
    this.onMessage('seat',(c,index)=>{
      const seat=this.roster.get(c.sessionId)
      if (seat && [1,2,3,4].includes(index) && ![...this.roster.values()].some(s=>s.role===index)) seat.role=index
      this.updateLobby()
    })
    this.onMessage('sync',()=>this.updateLobby())
  }
  onJoin(client:Client) {
    this.roster.set(client.sessionId,{role:0,id:this.roster.size+1,online:true,ready:false,until:0})
    this.updateLobby()
  }
  onLeave(client:Client) {
    this.roster.delete(client.sessionId)
    this.updateLobby()
  }
  private updateLobby() {
    this.broadcast('lobby',{code:this.metadata.code,seats:[...this.roster.values()]})
  }
}
