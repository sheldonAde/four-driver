import type { Frame,Lobby,Role } from '../../shared/protocol'
import { Controls,preferences,defaults,saveSettings } from '../controls'
import { Connection } from '../network'
import * as pages from './pages'
import { HUD } from './hud'

const ref=<T extends HTMLElement=HTMLElement>(q:string)=>document.querySelector<T>(q)!
function invitation(){
  const chars='ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>chars[n%chars.length]).join('')
}

export class Shell {
  private page=ref('#page')
  private modal=ref('#modal')
  private toastBox=ref('#toast')
  private grid=new HUD(ref<HTMLCanvasElement>('#guides'))
  private prev=''
  private messageTimer?:number
  private pauseByMenu=false
  private menu=''
  private test=new URLSearchParams(location.search).has('test')
  private cueNo=0
  onSound=(_s:string)=>{}
  get solo(){return this.link.lobby?.solo??!this.inRoom}
  constructor(private desk:HTMLElement,private link:Connection,private input:Controls,private inRoom:boolean){
    input.onUI=act=>this.act(act)
    input.onSwitch=()=>this.grid.changed()
    link.onNotice=s=>this.toast(s,true)
    link.onConnection=s=>{
      desk.dataset.connection=s
      this.paint()
    }
    link.onLobby=l=>{
      if(l.phase==='result'||!l.solo&&l.phase==='paused'){
        this.menu='';this.modal.innerHTML='';input.menu=false
      }
      desk.dataset.phase=l.phase
      if(this.test)desk.dataset.lobby=JSON.stringify(l)
      this.paint()
    }
    link.onFrame=(f,reset)=>{
      if(reset){
        input.sync(f)
        this.paint()
        this.grid.changed()
      }
      if(this.test)desk.dataset.frame=JSON.stringify(f)
      for(const a of f.cues){
        if(a.n<=this.cueNo)continue
        this.cueNo=a.n
        if(f.tick-a.at>29)continue
        this.onSound(a.type)
        const s=this.grid.message(a.type,f,input.role)
        if(s)this.toast(s.text,s.warn,s.life)
      }
    }
    desk.addEventListener('click',e=>{
      const el=(e.target as Element).closest<HTMLElement>('button[data-seat],button[data-act],button[data-role]')
      if(!el||el.hasAttribute('disabled'))return
      this.onSound('tap')
      if(el.dataset.seat)this.link.pick(+el.dataset.seat as Role)
      if(el.dataset.role)this.input.select(+el.dataset.role as Role)
      if(el.dataset.act)this.act(el.dataset.act)
    })
    desk.addEventListener('submit',e=>{
      e.preventDefault()
      const code=ref<HTMLInputElement>('#code').value.toUpperCase().trim()
      if(/^[A-Z0-9]{6,10}$/.test(code))location.href='/room/'+code
      else this.toast('请输入 6～10 位字母或数字组成的房间码',true)
    })
    desk.addEventListener('input',e=>{
      const item=e.target as HTMLInputElement
      const k=item.dataset.setting as keyof typeof preferences
      if(!k)return
      if(item.type==='range'){
        Object.assign(preferences,{[k]:+item.value})
        item.nextElementSibling!.textContent=Math.round(100*(+item.value))+'%'
      }else Object.assign(preferences,{[k]:item.checked})
      saveSettings()
    })
    this.paint()
  }
  private paint(){
    const l=this.link.lobby
    const state=this.link.state
    const scene=this.inRoom?(state!=='online'?state:l?.phase??'joining'):'home'
    if(scene==='driving'&&this.prev==='driving'){
      this.grid.changed();return
    }
    this.grid.clear()
    this.prev=scene
    switch(scene){
      case 'home':this.page.innerHTML=pages.home();break
      case 'lobby':this.page.innerHTML=pages.seats(l!,this.link.self);break
      case 'driving':
        this.page.innerHTML=this.grid.begin(l!,this.input)
        break
      case 'result':
        if(this.link.frame?.exam.done)this.page.innerHTML=pages.result(l!,this.link.frame,this.link.self)
        break
      case 'paused':
        this.page.innerHTML=l!.solo?pages.paused():pages.seats(l!,this.link.self)
        break
      default:this.page.innerHTML=pages.waiting(scene)
    }
  }
  private show(kind:string){
    this.menu=kind
    this.input.menu=!!kind
    const driving=this.link.driving||this.link.lobby?.phase==='paused'
    if(!kind){
      this.modal.innerHTML=''
      if(this.pauseByMenu){this.link.ready();this.pauseByMenu=false}
      return
    }
    if(this.link.driving&&this.solo){
      this.pauseByMenu=true;this.link.command('pause')
    }else if(this.link.driving)this.input.lift()
    this.modal.innerHTML=kind==='settings'?pages.settings(driving,this.solo):pages.help(this.solo)
  }
  private async copy(){
    try{
      const url=location.origin+'/room/'+this.link.lobby!.code
      await navigator.clipboard.writeText(url)
      this.toast('邀请链接已复制，可在本机其他窗口打开')
    }catch{
      const el=ref('#roomcode'),r=document.createRange()
      r.selectNodeContents(el);getSelection()?.removeAllRanges();getSelection()?.addRange(r)
      this.toast('浏览器未授权复制，请复制地址栏中的房间链接',true)
    }
  }
  private act(k:string){
    const link=this.link,i=this.input
    switch(k){
      case 'create':location.href='/room/'+invitation();break
      case 'leave':void link.leave();break
      case 'retry':location.reload();break
      case 'copy':void this.copy();break
      case 'ready':link.ready(!link.seat?.ready);break
      case 'help':case 'settings':this.show(k);break
      case 'close':this.show('');break
      case 'escape':
        if(this.menu)this.show('')
        else if(this.solo&&link.lobby?.phase==='paused')link.ready()
        else if(this.solo&&link.driving)link.command('pause')
        else if(link.driving)this.show('settings')
        break
      case 'defaults':Object.assign(preferences,defaults);saveSettings();this.show('settings');break
      case 'sound':preferences.sound=!preferences.sound;saveSettings();break
      case 'view':i.external=!i.external;this.grid.changed();break
      case 'debug':if(this.solo)i.debug=!i.debug;break
      case 'slow':case 'hill':if(this.solo)link.command(k);break
      case 'reset':link.command('reset');break
      case 'observe':i.observe(!i.observed);break
      case 'release':i.lift(this.solo);break
    }
  }
  toast(s:string,warn=false,duration=2000){
    window.clearTimeout(this.messageTimer)
    this.toastBox.className='live'+(warn?' warn':'')
    this.toastBox.textContent=s
    this.messageTimer=window.setTimeout(()=>this.toastBox.className='',duration)
  }
  draw(f:Frame|undefined,t:number,fps:number){
    if(f&&this.link.driving&&this.prev==='driving'){
      this.grid.draw(f,this.link.lobby!,this.input,t,fps)
      // A high-priority instruction supersedes the previous acknowledgement.
      if(this.toastBox.className==='live'&&!ref('#urgent').hidden)this.toastBox.className=''
    }
    if(this.test)this.desk.dataset.limb=String(this.input.role)
  }
}
