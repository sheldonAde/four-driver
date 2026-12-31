import { clockText,gearName,roles,type Frame,type Lobby,type Role } from '../../shared/protocol'
import { contacts,roleList } from '../../shared/rig'
import { road,stations,onRamp,atGate,bayOK,clamp } from '../../shared/track'
import { preferences,type Controls } from '../controls'
import { icon,corner,glyphs } from './icons'
import { Guides } from './guides'
import { contact, lesson, message, type Tip } from './coach'

const element=(id:string)=>document.getElementById(id)!
const str=(id:string,s:string)=>{
  const el=element(id)
  if(el.textContent!==s)el.textContent=s
}
const pct=(k:number)=>Math.round(100*k)+'%'
const tipColors=['#ffce56',...roles.map(p=>p.color)]
const atStop=(f:Frame)=>{
  const e=f.exam,c=f.car
  if(e.stage===2&&onRamp(c.s,c.x))return true
  if(e.stage===4&&atGate(c.s))return true
  return e.stage===5&&bayOK(c.s,c.x,c.yaw)
}
function distance(f:Frame){
  const e=f.exam,c=f.car
  if(c.v<-.1&&e.rollback>.04)return '后溜 '+e.rollback.toFixed(1)+' m'
  if(atStop(f))return e.hold>.1?'已停稳':'区内减速'
  if(e.stage===4&&c.s>410&&c.s<443)return '减速带 '+Math.ceil(443-c.s)+' m'
  if(e.stage===1&&c.s<80)return '弯道 '+Math.ceil(80-c.s)+' m'
  const dest=[0,264,road.stopA,road.crest,road.gateA,road.parkA][e.stage]
  if(e.stage===0)return '起点'
  const d=Math.ceil(dest-c.s)
  if(d<0)return e.stage===5?'对准车位':'请回位'
  return d+' m'
}
const debug=(f:Frame,i:Controls,fps:number)=>{
  const c=f.car,b=f.body,t=b.trunk,m=b.mech
  const mm=(x:number)=>Math.round(x*1000).toString().padStart(4,' ')
  return [
    `服务端快照 #${f.tick}   ${fps} 帧/秒    第 ${f.epoch} 代`,
    '肢体    目标 mm     末端 mm    接触    伸展 / 负荷',
    ...roleList.map(r=>{
      const e=b.limbs[r],q=r===i.role?i.current:e.goal
      return `P${r}   ${mm(q.x)} ${mm(q.y)}  ${mm(e.x)} ${mm(e.y)}   ${contacts[e.contact].padEnd(3,'　')} ${pct(e.reach)} / ${pct(e.load)}${e.grip?' 握':''}${e.block?' 阻':''}`
    }),
    `离合 ${mm(m.clutch.q)} mm  刹车 ${mm(m.brake.q)} mm  油门 ${mm(m.gas.q)} mm`,
    `踏板    ${pct(c.clutch)}         ${pct(c.brake)}         ${pct(c.gas)}`,
    `方向盘 ${m.wheel.q.toFixed(3)} rad   手刹 ${pct(m.lever.q)}   挡杆 ${mm(m.gx)} ${mm(m.gy)}`,
    `躯干前 ${mm(t.fore)}   侧 ${mm(t.side)}    升 ${mm(t.lift)} mm     冲击 ${t.bump.toFixed(2)}`,
    `路程 ${c.s.toFixed(1)} m   横向 ${c.x.toFixed(2)} m   朝向 ${(c.yaw*180/Math.PI).toFixed(1)}°`,
    `转速 ${Math.round(c.rpm)}   接合 ${pct(c.bite)}   驱动力矩占比 ${pct(c.load)}`,
    `碰撞 ${f.stats.collisions}   熄火 ${f.stats.stalls}   最大后溜 ${f.stats.rollback.toFixed(2)} m`
  ].join('\n')
}
export class HUD{
  private guides:Guides
  private stamp=''
  private tip?:Tip
  private tick=-1
  private debugAt=0
  constructor(private layer:HTMLCanvasElement){this.guides=new Guides(layer)}
  changed(){this.stamp='';this.tick=-1}
  clear(){this.guides.clear();this.changed()}
  begin(l:Lobby,i:Controls){
    return `<div id="hud">
      <div class="mission" id="mission">
        <div class="leg"><strong id="index"></strong><h3 id="stage"></h3><span id="distance"></span></div>
        <div class="rail">${stations.map((_,j)=>`<i id="r${j}"></i>`).join('')}</div>
        <div id="instruction"><b id="who"></b><span id="lesson"></span></div>
        <div id="relay" hidden><b>停车接力</b> P2 脚刹 → P4 拉手刹 → P2 换离合</div>
        <div id="progress"><i></i></div>
      </div>
      <div class="timing">${icon('clock')}<b id="timer">00:00</b><i></i><span id="mode"></span></div>
      <nav class="toolbar">
        <div>${corner('view','view','切换视角 C',true)}${corner('sound','horn','切换音效 M',true)}${corner('help','help','操作指南',true)}${corner('settings','sliders','设置',true)}</div>
        <div>${corner('reset','reset','回检查点')}${l.solo?corner('debug','lab','调试数据 F2',true):''}</div>
        ${l.solo?`<div class="practice">${corner('hill','hill','直达坡起')}<button class="small" data-act="slow" title="慢速练习 Z" id="speed-btn">慢速</button></div>`:''}
      </nav>
      <div class="readout">
        <b id="shift">N</b>
        <div class="speed"><b id="speed">0</b><small>km/h</small></div>
        <div class="rpm"><strong id="rpm">0</strong><small>转 / 分</small><div><i id="revbar"></i></div></div>
        <div id="running"></div>
        <div id="hb"></div>
      </div>
      <div id="urgent" hidden></div>
      <div class="dock">
        <nav class="roles">${roles.map((r,j)=>`<button style="--accent:${r.color}" id="tab${r.id}" data-role="${r.id}" ${!l.solo?'disabled':''}>
          <b>${l.solo?'':'P'}${r.id}</b>${icon(glyphs[j])} ${r.name}
        </button>`).join('')}</nav>
        <div class="hint"><span id="touch"></span><span id="keys"></span></div>
        <div class="quick">
          <button data-act="observe" title="保持姿势，移动鼠标观察"><kbd>Q</kbd><span id="observe">观察</span></button>
          <button data-act="release"><kbd>${l.solo?'X':'F'}</kbd>${l.solo?'全松开':'松开'}</button>
        </div>
      </div>
      <pre id="debug" hidden></pre>
    </div>`
  }
  message=message
  draw(f:Frame,l:Lobby,i:Controls,t:number,fps:number){
    const e=f.exam,c=f.car,id=i.role,role=roles[id-1]
    const stamp=[id,e.stage,l.slow,e.practice,i.observed,i.external,i.debug,preferences.sound].join('-')
    if(stamp!==this.stamp){
      this.stamp=stamp
      element('hud').style.setProperty('--mine',role.color)
      for(const j of roleList){
        const tab=element('tab'+j)
        tab.classList.toggle('active',j===id)
        tab.setAttribute('aria-pressed',String(j===id))
      }
      str('index','0'+(e.stage+1))
      str('stage',stations[e.stage].name)
      str('observe',i.observed?'返回':'观察')
      str('mode',e.practice?'坡起练习':l.solo?'单人试驾':'四人协作')
      if(l.solo){
        str('speed-btn',l.slow?'0.45×':'慢速')
        element('speed-btn').classList.toggle('enabled',l.slow)
        document.querySelector('[data-act=debug]')?.classList.toggle('enabled',i.debug)
      }
      document.querySelector('[data-act=sound]')!.innerHTML=icon(preferences.sound?'horn':'mute')
      document.querySelector('[data-act=view]')!.innerHTML=icon(i.external?'wheel':'view')
      for(let j=0;j<6;j++)element('r'+j).className=j<e.stage?'past':j===e.stage?'current':''
      element('debug').hidden=!i.debug
      element('hud').classList.toggle('detached',i.observed)
      str('keys',i.observed?'肢体保持目标，再按 Q 恢复操控':role.keys)
      this.tick=-1
    }
    if(this.tick!==f.tick||!this.tip){
      const tip=this.tip=lesson(f)
      this.tick=f.tick
      str('who',tip.who?'P'+tip.who:'全员')
      element('who').style.backgroundColor=tipColors[tip.who]
      str('lesson',tip.line)
      str('timer',clockText(f.stats.ms))
      str('distance',distance(f))
      str('shift',gearName(c.gear))
      str('speed',String(Math.round(Math.abs(c.v)*3.6)))
      str('rpm',String(Math.round(c.rpm/10)*10))
      element('revbar').style.width=pct(clamp(c.rpm/6000))
      element('revbar').style.backgroundColor=c.rpm>5000?'#ff8151':'#56dcb4'
      const parked=atStop(f)
      element('relay').hidden=!(e.stage===0&&c.engine || e.stage===2&&c.s<316 || e.stage===4&&c.s>453&&c.s<486)
      const bar=element('progress')
      bar.hidden=!parked
      ;(bar.firstElementChild as HTMLElement).style.width=pct(clamp(e.hold/(e.stage===4?.28:.90)))
      const hb=f.body.mech.lever.q
      str('running',!c.engine?(f.stats.stalls?'已熄火':'未点火'):c.lug>.04?'快熄火':c.bite>.09&&c.bite<.79?'半联动':'运转中')
      str('hb',c.hand?'手刹 '+pct(hb):hb>.03?'未放净':'手刹松')
      element('hb').className=hb>.03?'lit':''
      element('running').className=!c.engine||c.lug>.04?'lit':'ok'
      str('touch',contact(f,i))
      const u=element('urgent')
      const rollback=e.rollback>.075&&c.v<-.08
      const warning=rollback?'正在溜坡  '+e.rollback.toFixed(2)+' 米　P4 拉手刹！':
        c.lug>.075?'快熄火了！P2 踩满离合':
        c.grace>0&&c.engine?'防熄火宽限  '+c.grace.toFixed(1)+' 秒　手刹接住，换踩离合':
        e.stage===3&&c.bite>.24&&c.gas>.39&&c.hand&&c.engine?'车头抬起　现在放手刹':''
      u.hidden=!warning;str('urgent',warning)
      u.className=rollback||c.lug>.075?'danger':''
    }
    if(i.debug&&t-this.debugAt>105){element('debug').textContent=debug(f,i,fps);this.debugAt=t}
    this.guides.draw(f,i,this.tip!,t)
  }
}
