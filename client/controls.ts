import { type Frame, type Role } from '../shared/protocol'
import { initialGoals, released, pad, rig, type GoalSet, type Point, roleList } from '../shared/rig'
import { H, W, insideSurface, localPoint } from './surface'
import type { Connection } from './network'
import { clamp } from '../shared/track'

export const defaults={sensitivity:1,reverse:false,bob:.62,volume:.45,sound:true,quality:1,mirror:true}
export const preferences={...defaults}
const saved='rw-control-preferences-2'
try{Object.assign(preferences,JSON.parse(localStorage.getItem(saved)??'{}'))}catch{}
export function saveSettings(){try{localStorage.setItem(saved,JSON.stringify(preferences))}catch{}}

export class Controls {
  role:Role=4
  goals:GoalSet=initialGoals()
  observed=false
  external=false
  debug=false
  menu=false
  hot=false
  private last?:Point
  private capture?:Role
  private fine=false
  private continuing=false
  private changed=0
  private slot=0
  private lastSend=0
  private dirty=false
  private holdTimer?:number
  onSwitch=()=>{}
  onUI=(_cmd:string)=>{}
  onGesture=()=>{}
  onHint=(_s:string)=>{}
  constructor(private desk:HTMLElement,private link:Connection){
    window.addEventListener('pointerdown',e=>{this.onGesture();this.mouse(e,'down')})
    window.addEventListener('pointermove',e=>this.mouse(e,'move'))
    window.addEventListener('pointerup',e=>this.mouse(e,'up'))
    window.addEventListener('pointercancel',()=>this.lift())
    window.addEventListener('contextmenu',e=>{if(this.active)e.preventDefault()})
    window.addEventListener('keydown',e=>this.key(e))
    window.addEventListener('keyup',e=>{if(e.code==='AltLeft'||e.code==='AltRight')this.observe(false)})
    window.addEventListener('blur',()=>this.blur())
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.blur()})
    window.setInterval(()=>this.flush(),1000/30)
  }
  private get active(){return this.link.driving&&!this.menu}
  get current(){return this.goals[this.role]}
  sync(f:Frame){
    this.slot++;this.goals=initialGoals()
    for(const r of roleList)this.goals[r]={...f.body.limbs[r].goal}
    this.last=undefined;this.capture=undefined;this.dirty=false;this.fine=this.continuing=false
    this.observed=this.hot=false
    if(!this.link.lobby?.solo&&this.link.seat?.role)this.role=this.link.seat.role
    if(this.link.lobby?.solo&&f.exam.practice)this.role=4
    this.onSwitch()
  }
  select(r:Role){
    if(!this.link.lobby?.solo&&r!==this.link.seat?.role)return
    if(this.role===r)return
    if(this.dirty)this.flush(true)
    this.capture=undefined;this.last=undefined;this.hot=false
    this.fine=this.continuing=false
    this.role=r
    this.onSwitch()
  }
  private flush(force=false){
    const now=performance.now()
    if(!this.link.driving||!this.link.frame||this.link.frame.epoch!==this.link.lobby?.epoch)return
    if(!this.dirty&&!force&&now-this.lastSend<390)return
    this.link.send(this.role,this.current);this.lastSend=now;this.dirty=false
  }
  observe(v:boolean){
    this.observed=v
    this.capture=undefined
    this.last=undefined
    this.hot=this.fine=this.continuing=false
  }
  private blur(){
    this.observed=false
    this.last=undefined;this.capture=undefined;this.hot=false
    if(this.link.driving)this.lift(this.link.lobby?.solo)
  }
  lift(all=false){
    this.slot++
    const r=this.role
    for(const id of roleList)if(all||r===id)this.goals[id]=released(id,this.goals[id])
    this.last=undefined;this.capture=undefined;this.continuing=this.fine=false
    this.link.command(all?'release':'retract',r)
    this.flush(true)
  }
  private key(e:KeyboardEvent){
    if(e.repeat||e.isComposing)return
    this.onGesture()
    if(e.code==='Escape'){this.onUI('escape');return}
    if(!this.active||e.ctrlKey||e.metaKey)return
    const n=Number(e.code.replace('Digit','').replace('Numpad',''))
    if(n>=1&&n<=4&&this.link.lobby?.solo){this.select(n as Role);e.preventDefault();return}
    switch(e.code){
      case 'KeyF':this.lift();break
      case 'KeyX':this.lift(!!this.link.lobby?.solo);break
      case 'KeyC':this.onUI('view');break
      case 'KeyM':this.onUI('sound');break
      case 'Backspace':this.onUI('reset');break
      case 'F2':if(this.link.lobby?.solo)this.onUI('debug');break
      case 'KeyZ':if(this.link.lobby?.solo)this.onUI('slow');break
      case 'KeyQ':this.observe(!this.observed);break
      case 'AltLeft':case 'AltRight':this.observe(true);break
      default:return
    }
    e.preventDefault()
  }
  private mouse(e:PointerEvent,kind:'move'|'down'|'up'){
    if(!this.active||this.observed)return
    const r=this.role
    const area=this.desk.getBoundingClientRect()
    const p={x:(e.clientX-area.left)*W/area.width,y:(e.clientY-area.top)*H/area.height}
    const over=insideSurface(r,p,this.external)&&!(e.target as Element)?.closest?.('button,a,input,select,.block-input')
    this.hot=over
    if(!over&&this.capture!==r){this.last=undefined;this.continuing=false;return}
    if(kind==='up'&&this.capture!==r)return
    if(kind==='down'){
      if(e.button!==0&&e.button!==2)return
      this.capture=r
      if(e.button===2&&r<=2){
        e.preventDefault();this.lift()
        // A raised foot can travel sideways under the lip. Movement while
        // holding the retract button never generates a forward stroke.
        this.capture=r
        return
      }
    }
    const at=localPoint(r,p,this.external)
    const old=this.current
    if(r<=2&&this.capture===r&&kind==='move'&&(e.buttons&2)){
      this.goals[r]=pad(r,at.x,rig.freeY)
      this.last=undefined;this.dirty=true
      return
    }
    if(kind==='move'&&this.last&&Math.hypot(at.x-this.last.x,at.y-this.last.y)<.00005)return
    let x=at.x,y=at.y
    const reverse=preferences.reverse
    const gain=clamp(preferences.sensitivity,.45,1.8)
    // Without a button the pointer gives an absolute target on the active pad.
    // Fine motion is relative. No pointer lock or repeated sweeping is needed.
    if(kind==='down'&&r<=2&&e.button===0){
      this.fine=true;this.continuing=true
    }
    if((this.fine||this.continuing||gain!==1||reverse)&&this.last&&kind!=='up'){
      const k=gain*(this.fine?(r===1?.51:.33):1)
      x=old.x+(at.x-this.last.x)*k
      y=old.y+(at.y-this.last.y)*k*(reverse?-1:1)
    } else if(reverse&&kind!=='up'){
      const span=r===1?.096:r===2?.144:0
      y=span-at.y
    }
    let left=kind==='move'&&this.capture!==r?old.hold:!!(e.buttons&1)
    let alt=kind==='move'&&this.capture!==r?old.alt:!!(e.buttons&2)
    if(kind==='up'){
      x=old.x;y=old.y
      if(!e.buttons){this.capture=undefined;this.fine=false}
      // A quick tap is still a brief press at this physical location. The
      // server must see palm contact for long enough to actuate horn or key.
      const tap=r===4&&Math.hypot(old.x+.204,old.y-.042)<.055?350:
        r===3&&Math.hypot(old.x,old.y)<.055?310:105
      if(r>2&&performance.now()-this.changed<tap&&!e.buttons){
        const id=++this.slot
        window.clearTimeout(this.holdTimer)
        this.holdTimer=window.setTimeout(()=>{
          if(this.slot!==id||!this.link.driving)return
          const g=this.goals[r]
          this.goals[r]=pad(r,g.x,g.y);this.link.send(r,this.goals[r])
        },tap-(performance.now()-this.changed))
        this.last=at
        return
      }
    }
    if(kind==='down'){this.changed=performance.now();this.slot++}
    this.last=at
    this.goals[r]=pad(r,x,y,left,alt)
    this.dirty=true
    if(kind!=='move')this.flush(true)
    if(kind==='down')e.preventDefault()
  }
}
