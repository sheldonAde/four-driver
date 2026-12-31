import { roles, type Frame, type Lobby, comment, rating, clockText } from '../../shared/protocol'
import { stations } from '../../shared/track'
import { preferences as pref } from '../controls'
import { glyphs, icon, corner } from './icons'

const school=`<div class="school"><b>${icon('wheel')}</b><span>榕湾驾校</span><i></i>手动挡考场</div>`
const common=()=>`<header>${school}<nav>${corner('help','help','操作指南')}${corner('settings','sliders','设置')}</nav></header>`
const lettering=(label:string)=>`<span data-label="${label}">${label}</span>`
export const home=()=>`
  <div class="backdrop"></div>
  ${common()}
  <article class="start">
    <h1 aria-label="四个人凑不出一本驾照">
      <div class="title-a">${lettering('四个人')}<em>凑不出</em></div>
      <div class="title-b">${lettering('一本驾照')}<i>!</i></div>
    </h1>
    <div class="start-line"><i></i> 四个人，一双手，一双脚。 <i></i></div>
    <div class="primary-grid">
      <button class="action" data-act="create">${icon('crew')}创建四人房 ${icon('arrow')}</button>
      <a class="cream action" href="/solo">${icon('wheel')}单人试驾 ${icon('arrow')}</a>
    </div>
    <form id="invite" class="block-input" autocomplete="off">
      ${icon('link')}<input id="code" type="text" name="code" aria-label="输入房间码" placeholder="输入房间码" maxlength="10" autocapitalize="characters" spellcheck="false">
      <button type="submit">加入房间 ${icon('arrow')}</button>
    </form>
  </article>
  <div class="local"><i></i> 本机考场已开放</div>
  <div class="tiny-mark"><i class="checks"></i> 榕湾 · 一号考场</div>`

export function seats(l:Lobby,self:number){
  const me=l.seats.find(s=>s.id===self)
  const count=l.seats.filter(s=>s.ready&&s.online).length
  const paused=l.phase==='paused'
  const online=l.seats.filter(s=>s.online).length
  return `
    <div class="backdrop sheetbg"></div>
    <header><nav>${corner('leave','back','退出房间')}</nav><nav>${corner('help','help','操作指南')}${corner('settings','sliders','设置')}</nav></header>
    <article class="room card">
      <div class="title-row">
        <h2>${paused?'考试暂停':'选择岗位'}</h2>
        <strong class="occupancy">${icon('crew')} ${online} <span>/ 4</span></strong>
      </div>
      <div class="invite-row">
        <span>房间码</span><strong id="roomcode">${l.code}</strong>
        <button data-act="copy">${icon('copy')}复制邀请链接</button>
      </div>
      <div class="status-line">${paused?'已保留进度，四人确认后继续':'每人控制一条手臂或腿，四人准备后发车'}</div>
      <div class="stations">
        ${roles.map((r,i)=>{
          const p=l.seats.find(a=>a.role===r.id)
          const own=p?.id===self
          const taken=p&&!own
          const status=p?(!p.online?'重连中':p.ready?'已准备':own?'我':'已入座'):'入座'
          return `<button class="station ${own?'mine':''} ${taken?'taken':''} ${p?.ready?'ready':''}" data-seat="${r.id}" style="--accent:${r.color}" ${taken||own||paused&&!!me?.role?'disabled':''}>
          <span class="badge">${icon(glyphs[i])}<small>P${r.id}</small></span>
          <span class="job"><b>${r.name}<i></i>${r.tool}</b><small>${r.desc}</small></span>
          <span class="seat-state">${p?.ready?icon('check'):''}${status}${own&&p?.ready?' · 我':''}${!p?icon('arrow'):''}</span>
          </button>`
        }).join('')}
      </div>
      <button class="action launch ${me?.ready?'cream':''}" data-act="ready" ${!me?.role?'disabled':''}>${me?.ready?'取消准备':paused?'确认继续':me?.role?'准备发车':'请先选择岗位'}<span>${count} / 4</span></button>
    </article>
    <div class="room-foot">${school}</div>`
}

export function result(l:Lobby,f:Frame,self:number){
  const t=f.stats,score=rating(t),practice=f.exam.practice
  const count=l.seats.filter(s=>s.ready).length
  const selfReady=l.seats.some(s=>s.id===self&&s.ready)
  return `
    <div class="backdrop sheetbg"></div>
    <header>${school}<nav>${corner('leave','leave','返回首页')}</nav></header>
    <article class="card paper">
      <div class="strip"><i class="checks"></i>${practice?'坡道专项练习':(l.solo?'单人试驾':'四人协作')+' · 第 '+l.round+' 场'}</div>
      <h2>考试成绩单</h2>
      <div class="seal"><span>榕湾驾校</span><b>${practice?'练习':score+' 分'}</b><span>完成考试</span></div>
      <div class="elapsed">${icon('clock')}<b>${clockText(t.ms)}</b><small>.${Math.floor(t.ms%1000/10).toString().padStart(2,'0')}</small></div>
      <div class="metrics">
        ${[['熄火',t.stalls,'次'],['最大溜坡',t.rollback.toFixed(2),'米'],['碰撞',t.collisions,'次'],['重置',t.resets,'次']].map(([n,v,u])=>`<div><span>${n}</span><b>${v}<small>${u}</small></b></div>`).join('')}
      </div>
      <div class="completed">${stations.map((s,i)=>`<span>${practice&&i<2?'跳过':icon('check')}${['起步','S 弯','定点','坡起','鸣笛','入位'][i]}</span>`).join('')}</div>
      <div class="comment"><b>考官评语</b><p>${comment(t)}</p></div>
      <button class="action launch" data-act="ready">${icon('reset')}${selfReady?'取消再来':practice?'从头挑战':'再来一局'}${l.solo?'':'<span>'+count+' / 4</span>'}</button>
    </article>`
}

export const waiting=(status:string)=>`<div class="cover"><article class="dialog compact-dialog">
  <h2>${status==='full'?'这个房间坐满了':status==='joining'?'正在进入考场':status==='retrying'?'正在重连':'暂时无法进入考场'}</h2>
  <p>${status==='full'?'只有四个岗位。可以等人退出，或创建新房间。':
    status==='retrying'?'车辆已暂停，原岗位暂时保留。请保持页面开启。':
    status==='joining'?'正在连接本机房间…':'请确认本机服务已启动，房间码为 6～10 位字母或数字。'}</p>
  <div class="buttons">${corner('leave','back','返回首页')}${status==='full'?corner('create','crew','创建四人房'):status==='failed'?corner('retry','reset','重新进入'):''}</div>
</article></div>`
export const paused=()=>`<div class="cover"><article class="dialog compact-dialog"><h2>试驾暂停</h2><p>手脚已松开。继续时请重新确认踏板和手刹。</p>
  <button class="action launch" data-act="ready">继续试驾 ${icon('arrow')}</button>
  <div class="buttons">${corner('settings','sliders','设置')}${corner('help','help','操作指南')}${corner('leave','leave','返回首页')}</div>
</article></div>`

const range=(name:keyof typeof pref,title:string,a:number,b:number,step:number)=>`<label class="range"><span>${title}</span><input type="range" data-setting="${name}" min="${a}" max="${b}" step="${step}" value="${pref[name]}"><b>${Math.round(Number(pref[name])*100)}%</b></label>`
const toggle=(name:keyof typeof pref,title:string)=>`<label class="switch"><span>${title}</span><input type="checkbox" data-setting="${name}" ${pref[name]?'checked':''}><i></i></label>`
const caption=(title:string)=>`<div class="title-row"><h2>${title}</h2>${corner('close','close','关闭',true)}</div>`
export const settings=(driving:boolean,solo:boolean)=>`<div class="cover"><article class="dialog">
  ${caption('驾驶设置')}
  <div class="preferences">
    ${range('sensitivity','鼠标灵敏度',.45,1.8,.05)}
    ${toggle('reverse','反向纵轴')}
    ${range('bob','头部起伏',0,1,.05)}
    ${toggle('mirror','实时后视镜')}
    ${range('quality','渲染分辨率',.55,1,.05)}
    ${range('volume','音量',0,1,.05)}
    ${toggle('sound','游戏音效')}
  </div>
  <p>${driving&&!solo?'四人考试仍在继续，退出后队友将暂停等候。':'设置只对本机生效，调整后自动保存。'}</p>
  <div class="buttons">${driving?corner('leave','leave','返回首页'):''}${corner('defaults','reset','恢复默认')}<button class="action" data-act="close">完成</button></div>
</article></div>`

const moves=[
  '把鞋尖移到黄色油门中线，向前推给油。按住左键支住脚跟，右键收脚。偏着踩滑了，先抬再回中。',
  '左边离合，中间刹车。前推踩下，后拉抬脚。按住右键抬脚横移，再向前踩。左键微调。',
  '在轮缘按住左键沿圆弧拖动。松开会回正，够不到时换一段握。右键按住盘心鸣笛。',
  '左键点火。按住挡把，沿 H 槽横平竖直拖动，转角稍停。左键上拉手刹，右键抓住顶端往下拖到底。'
]
export const help=(solo:boolean)=>`<div class="cover"><article class="dialog guide">
  ${caption('操作指南')}
  <p class="overview">鼠标移到自己的操作区，手脚会追着圆点走。看准接触再发力，碰到阻力时先松开。</p>
  <div class="rules">
    ${roles.map((r,i)=>`<div><b style="color:${r.color}">${icon(glyphs[i])}P${r.id}　${r.name}</b><p>${moves[i]}</p></div>`).join('')}
  </div>
  <div class="lesson">
    <b>起步</b><p>点火 → 踩满离合 → 挂一挡 → 给约六成油 → 放手刹 → 缓抬离合。直线再踩离合，挂二挡后抬脚。</p>
    <b>坡起</b><p>收油脚刹，快停时用手刹接住。左脚抬起换踩离合，挂回一挡。稳油、离合抬至约 40%，车头一抬就放手刹。</p>
    <b>收尾</b><p>下坡收油减速。道闸前停车鸣笛，进绿色车位后停稳、退空挡、拉手刹。熄火时先驻车，踩满离合再点火。</p>
  </div>
  <div class="keylines">
    ${solo?'<p><kbd>1</kbd>～<kbd>4</kbd> 切换手脚，其他肢体保持目标与抓握　 <kbd>X</kbd> 全松开　 <kbd>Z</kbd> 慢速　 <kbd>F2</kbd> 调试</p>':''}
    <p><kbd>F</kbd> 松手 / 收脚　 <kbd>Q</kbd> 观察 / 返回　 <kbd>C</kbd> 视角　 <kbd>M</kbd> 音效　 <kbd>退格</kbd> 回检查点</p>
  </div>
  <button class="action launch" data-act="close">知道了 ${icon('check')}</button>
</article></div>`
