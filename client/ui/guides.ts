import { type Frame, roles, gearName } from '../../shared/protocol'
import { rig, leverY, type Point } from '../../shared/rig'
import { clamp } from '../../shared/track'
import { W,H,feetView, consoleView, miniature,screenPoint } from '../surface'
import { type Controls } from '../controls'
import { font } from '../scene/kit'
import type { Tip } from './coach'

const ink='#152736',slate='#294154',milk='#fff8de',mint='#5debc6',yellow='#ffcf51',red='#ff8967',cyan='#79cbff'
const tau=2*Math.PI
const pc=(n:number)=>Math.round(n*100)+'%'
type Color=string|CanvasGradient
const ctr=(x:number,y:number)=>({x,y})
/** Canvas is registered against the same local planes as pointer picking.
 * Every solid marker is the server's constrained endpoint. Ghosts are intent. */
export class Guides{
  private g:CanvasRenderingContext2D
  private pulse=0
  constructor(layer:HTMLCanvasElement){
    this.g=layer.getContext('2d')!
    this.g.lineJoin='round';this.g.lineCap='round'
  }
  clear(){this.g.clearRect(0,0,W,H)}
  private box(x:number,y:number,w:number,h:number,r:number|number[],k:Color,edge?:Color,border=2){
    const g=this.g
    g.beginPath();g.roundRect(x,y,w,h,r)
    g.fillStyle=k;g.fill()
    if(edge){g.lineWidth=border;g.strokeStyle=edge;g.stroke()}
  }
  private line(a:Point,b:Point,k:Color,width=3){
    const g=this.g;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y)
    g.lineWidth=width;g.strokeStyle=k;g.stroke()
  }
  private text(s:string,x:number,y:number,size:number,k:Color=milk,align:CanvasTextAlign='center',fontWeight=800){
    const g=this.g;g.font=font(size,fontWeight)
    g.fillStyle=k;g.textBaseline='middle';g.textAlign=align
    g.fillText(s,x,y)
  }
  private arc(x:number,y:number,r:number,col:Color,width=0,a=0,b=tau){
    const g=this.g;g.beginPath();g.arc(x,y,r,a,b)
    if(width>0){g.lineWidth=width;g.strokeStyle=col;g.stroke()}
    else{g.fillStyle=col;g.fill()}
  }
  private gradient(y:number,h:number,a:string,b:string){
    const k=this.g.createLinearGradient(0,y,0,y+h)
    k.addColorStop(0,a);k.addColorStop(1,b);return k
  }
  private halo(x:number,y:number,r:number,k:string){
    this.g.save()
    this.g.globalAlpha=.63-this.pulse*.42
    this.arc(x,y,r+this.pulse*5,k,2.5)
    this.g.restore()
  }
  private pedals(f:Frame,input:Controls,tip:Tip){
    const id=input.role,c=f.car,active=id<=2
    const panel=active?feetView:miniature
    const {x,y,w,h}=panel
    const k=active?roles[id-1].color:'#ebecd256'
    const g=this.g
    const footer=active?58:53
    this.box(x-4,y-3,w+8,h+footer+3,10,'#00000000',ink,8)
    this.box(x-4,y+h-1,w+8,footer+3,[0,0,9,9],'#152936f9')
    this.box(x-4,y-3,w+8,h+footer+4,11,'#0000',k,2.3)
    if(active){
      const u=id===1?rig.gas.x:f.body.limbs[2].x<-.12?rig.clutch.x:rig.brake.x
      const obj=f.body.limbs[id]
      const cx=screenPoint(id,u,0).x
      const base=screenPoint(id,0,rig.freeY).y
      const lo=id===1?.091:u===rig.brake.x?.084:.158
      const top=screenPoint(id,u,lo).y
      g.save()
      g.setLineDash([4,7])
      this.line(ctr(cx,base),ctr(cx,top),k+'a3',2.4)
      g.restore()
      this.line(ctr(cx-7,top+8),ctr(cx,top),k,3);this.line(ctr(cx+7,top+8),ctr(cx,top),k,3)
      if(id===2&&u===rig.clutch.x){
        const a=screenPoint(2,u,.066)
        this.box(a.x-34,a.y-8,68,16,6,'#46ecb446','#beffe298',1.4)
        this.text('半联动',a.x+44,a.y,13,mint,'left')
      }
      const hudColor=obj.slip?red:k
      this.box(x-4,y-40,w+8,36,10,ink)
      this.text(id===1?'P1　右脚 · 油门':'P2　左脚 · 离合 / 刹车',x+10,y-21,17,hudColor,'left')
      this.text(obj.slip?'收脚对准':obj.goal.hold?(id===1?'已支跟':'细调中'):'前推踩下',x+w-9,y-21,16,milk,'right')
    }
    for(const [joint,label,val,col] of [
      ['clutch','离合',c.clutch,mint],['brake','刹车',c.brake,red],['gas','油门',c.gas,yellow]
    ] as const){
      const cx=x+w*(screenPoint(1,rig[joint].x,0).x-feetView.x)/feetView.w
      const bottom=y+h,bar=active?86:62
      this.text(label,cx-(active?23:0),bottom+(active?18:11),active?17:14,milk)
      this.text(pc(val),cx+(active?23:0),bottom+(active?18:27),active?17:14,col)
      const a=cx-bar*.5,b=bottom+(active?35:39)
      this.box(a,b,bar,7,3,'#42586b')
      if(val>.008)this.box(a,b,bar*clamp(val),7,3,col)
      if(joint==='clutch')for(const j of [.33,.49])this.box(a+j*bar-1,b-2,2,11,1,milk)
      if(active&&tip.target===joint&&tip.who===id){
        this.halo(cx,y+21,18,col)
      }
    }
  }
  private console(f:Frame,tip:Tip){
    const {x,y,w,h}=consoleView
    const c=f.car,m=f.body.mech,e=f.body.limbs[4],g=this.g
    const color=e.slip||m.jam?'#ff704e':roles[3].color
    this.box(x-3,y-3,w+6,h+58,16,'#132637f7',color,2.4)
    this.box(x+4,y+5,w-8,h-8,12,this.gradient(y,h,'#314859','#1d3447'))
    this.line(ctr(x+101,y+21),ctr(x+101,y+h-22),'#aec3c445',2)
    this.line(ctr(x+250,y+21),ctr(x+250,y+h-22),'#aec3c445',2)
    const p=screenPoint(4,rig.key.x,rig.key.y)
    const body=screenPoint(4,0,0)
    const keycol=c.engine?mint:yellow
    const keyShift=m.key*3
    this.arc(p.x,p.y+3,31,'#101f2b')
    this.arc(p.x,p.y,30,this.gradient(p.y-26,60,'#bac1ba','#545f68'))
    this.arc(p.x,p.y,26,'#142432')
    this.arc(p.x,p.y+keyShift,21,this.gradient(p.y-22,42,c.engine?'#1f9778':'#b96934','#26323d'))
    this.arc(p.x,p.y+keyShift+1,11,keycol,3.5,-1,Math.PI+1)
    this.line(ctr(p.x,p.y+keyShift-11),ctr(p.x,p.y+keyShift),keycol,3.5)
    if(tip.target==='key')this.halo(p.x,p.y,35,keycol)
    this.text(c.engine?'运转':'点火',p.x,p.y+56,19,keycol)
    this.text(c.engine?'已启动':'按左键',p.x,p.y+81,15,'#c2d2d6')
    const x1=screenPoint(4,-rig.slot.x,0).x,x2=screenPoint(4,rig.slot.x,0).x
    const y1=screenPoint(4,0,rig.slot.y).y,y2=screenPoint(4,0,-rig.slot.y).y
    const rails=[[x1,y1,x1,y2],[x2,y1,x2,y2],[x1,body.y,x2,body.y]]
    for(const [tint,d] of [['#657685',18],['#142433',15],['#101923',9]] as const)
      for(const [a,b,c,d2] of rails)this.line(ctr(a,b),ctr(c,d2),tint,d)
    for(const [l,u,v] of [['1',x1,y1],['2',x1,y2],['3',x2,y1],['R',x2,y2]] as const){
      const current=l===gearName(c.gear)
      this.text(l,u,v+(v===y1?-25:25),19,current?yellow:milk)
      this.arc(u,v,4,current?yellow:'#708291')
    }
    this.text('N',body.x,body.y-31,17,c.gear===0?yellow:'#b6c2c5')
    const hPoint=screenPoint(4,m.gx,m.gy)
    const {x:xh,y:yh}=hPoint
    const metal=g.createRadialGradient(xh-7,yh-9,3,xh,yh,20)
    metal.addColorStop(0,'#79818a');metal.addColorStop(.6,'#404653');metal.addColorStop(1,'#141e30')
    this.arc(xh,yh+3,21,'#10151e')
    this.arc(xh,yh,20,metal)
    this.arc(xh,yh,19.4,m.jam?red:e.grip&&e.contact==='gear'?mint:'#d0d1c7',2.7)
    this.text(gearName(c.gear),xh,yh,19,milk)
    if(tip.target==='knob'&&!e.grip)this.halo(xh,yh,24,color)
    const brake=screenPoint(4,rig.lever.x,leverY(m.lever.q))
    const k=c.hand?red:mint
    const top=screenPoint(4,rig.lever.x,rig.lever.high).y
    const bottom=screenPoint(4,rig.lever.x,rig.lever.low).y
    const b=brake.x
    this.text('手刹',b,y+22,17,k)
    this.box(b-14,top-13,28,bottom-top+26,13,'#0e1c2a','#73818d')
    for(let j=0;j<=6;j++){
      const yy=bottom-j*(bottom-top)/6
      this.line(ctr(b+27,yy),ctr(b+34,yy),j<=m.latched?k:'#99a2a5',3)
    }
    this.box(b-7,brake.y,14,Math.max(5,bottom-brake.y+7),5,this.gradient(top,95,'#f2e3bf','#65757e'))
    this.box(b-30,brake.y-11,60,26,9,'#131e28')
    this.box(b-30,brake.y-14,60,25,8,this.gradient(brake.y-15,25,'#6c7480','#2e313b'),e.contact==='lever'&&e.grip?mint:k,2)
    this.box(b-30,brake.y-10,9,16,3,k)
    for(let a=0;a<4;a++)this.line(ctr(b-7+6*a,brake.y-7),ctr(b-7+6*a,brake.y+4),'#9aa3a5',1.8)
    if(tip.target==='lever'&&!e.grip)this.halo(b,brake.y,32,k)
    this.text(c.hand?'右键下压':'左键上拉',b,y+h-16,16,k)
    const label=e.slip?'脱手了 · 松键再够':m.jam?'顶住了 · 先松手':e.block&&e.contact==='gear'?'碰槽壁 · 先回横槽':e.grip&&e.contact==='gear'?'已抓握 · 沿槽拖动':e.grip&&e.contact==='lever'?
      e.goal.alt?'已解锁 · 向下压':'向上拉手刹':c.clutch>=.82?'离合已分离 · 可挂挡':'踩满离合再换挡'
    this.text('P4　中控',x+15,y+h+24,18,color,'left')
    this.text(label,x+w-15,y+h+24,17,e.slip||m.jam?red:c.clutch>=.82?mint:milk,'right')
  }
  private wheel(f:Frame,input:Controls,tip:Tip){
    const e=f.body.limbs[3],w=f.body.mech.wheel.q
    const R=rig.wheel.r,ext=input.external
    const q=(a:number,r:number=R)=>screenPoint(3,Math.cos(a)*r,Math.sin(a)*r,ext)
    const ring=(k:string,d:number,a=0,b=tau,r:number=R)=>{
      const g=this.g
      g.beginPath();g.strokeStyle=k;g.lineWidth=d
      for(let i=0;i<=60;i++){
        const p=q(a+(b-a)*i/60,r)
        g.lineTo(p.x,p.y)
      }
      g.stroke()
    }
    const hub=screenPoint(3,0,0,ext)
    if(ext){
      this.arc(hub.x,hub.y,R*612,'#0b1b2bc1')
      ring('#161d2a',34);ring('#4c4a50',23)
      for(let a of [0,Math.PI,1.5*Math.PI]){
        this.line(hub,q(a-w),'#151b26',21)
        this.line(hub,q(a-w),'#595664',11)
      }
      this.arc(hub.x,hub.y,44,'#24394b')
      ring(yellow,22,Math.PI/2-w-.075,Math.PI/2-w+.075)
    }
    if(tip.target==='horn'||e.contact==='hub'){
      this.arc(hub.x,hub.y,ext?37:48,'#172c3ed1')
      this.arc(hub.x,hub.y,ext?37:48,yellow,3)
      this.text('鸣笛',hub.x,hub.y,20,yellow)
      this.halo(hub.x,hub.y,ext?42:51,yellow)
    }
    const a=Math.atan2(e.y,e.x)
    const k=e.slip?red:e.grip?mint:cyan
    if(!e.grip)ring('#d2ecff3d',2.7,.12,3.4)
    if(Math.abs(Math.hypot(e.x,e.y)-R)<.065){
      ring(k,4,a-.16,a+.16,R+.014)
      ring(k+'b2',4,a-.16,a+.16,R-.016)
    }
    if(!ext){
      const marker=q(Math.PI/2-w)
      this.arc(marker.x,marker.y,6,yellow)
    }
    if(e.grip&&e.load>.55){
      const p=screenPoint(3,e.x,e.y,ext)
      this.arc(p.x,p.y,21,red,5,-Math.PI/2,tau*e.load-Math.PI/2)
    }
  }
  private marker(f:Frame,i:Controls){
    const id=i.role,e=f.body.limbs[id],goal=i.current
    const a=screenPoint(id,e.x,e.y,i.external),b=screenPoint(id,goal.x,goal.y,i.external)
    if(id===2&&e.block&&Math.abs(e.goal.x-e.x)>.08){
      const baseline=screenPoint(2,e.x,rig.freeY)
      const target=screenPoint(2,e.goal.x,rig.freeY)
      this.line(a,baseline,mint+'c4',3)
      this.line(baseline,target,mint,3)
      const sign=Math.sign(target.x-baseline.x)
      for(const k of [-1,1])this.line(target,ctr(target.x-8*sign,target.y+k*6),mint)
    }
    const g=this.g,d=Math.hypot(b.x-a.x,b.y-a.y)
    const held=e.grip||e.contact==='key'&&goal.hold||e.contact==='hub'&&goal.alt
    const col=e.slip?red:held?mint:roles[id-1].color
    if(d>5&&!i.observed){
      g.save()
      const ratio=Math.min(d,id===3?114:66)/d
      const edge=ctr(a.x+(b.x-a.x)*ratio,a.y+(b.y-a.y)*ratio)
      this.line(a,edge,'#101f2960',4)
      g.globalAlpha=.83;g.setLineDash([4,5])
      this.line(a,edge,e.block?red:milk,2.5);g.setLineDash([])
      this.arc(b.x,b.y,8,col+'55');this.arc(b.x,b.y,8,col,1.8)
      g.restore()
    }
    if(id===4&&held){this.arc(a.x,a.y,25,mint,2.5);return}
    if(id===3&&held&&!i.external&&!i.hot)return
    const r=id===4?11:9
    this.arc(a.x,a.y,r,'#102431b6')
    this.arc(a.x,a.y,r,held?mint:milk,2.6)
    this.arc(a.x,a.y,held?6:4,col)
    if(e.contact&&id<3)this.arc(a.x,a.y,r+3,col,2)
  }
  draw(f:Frame,i:Controls,tip:Tip,t:number){
    this.clear()
    this.pulse=.5+.5*Math.sin(t*.0049)
    this.pedals(f,i,tip)
    if(i.role===4)this.console(f,tip)
    if(i.role===3)this.wheel(f,i,tip)
    this.marker(f,i)
  }
}
