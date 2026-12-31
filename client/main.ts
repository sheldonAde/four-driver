import { EngineSound } from './sound'
import { Shell } from './ui/shell'
import { Connection } from './network'
import { Controls } from './controls'
import { View,type Shot } from './scene/view'
import { W,H } from './surface'

const desk=document.querySelector<HTMLElement>('#desk')!
const progress=document.querySelector('progress')!
const msg=document.querySelector('#message')!
const loader=document.querySelector<HTMLElement>('#loading')!
const sounds=new EngineSound()
const link=new Connection()
const controls=new Controls(desk,link)
const path=location.pathname.split('/').filter(Boolean)
const trial=path[0]==='solo', lobby=path[0]==='room'
const testing=new URLSearchParams(location.search).has('test')
let view:View,ui:Shell
const resize=()=>{
  desk.style.setProperty('--zoom',String(Math.min(innerWidth/W,innerHeight/H)))
  view?.resize()
}
function step(n:number,s:string){progress.value=n;msg.textContent=s}
const shot=():Shot=>link.lobby?.phase??'home'
let frames=0,last=0,fps=0,render=0
function draw(t:number){
  const frame=link.sample(t)
  view.draw(frame,shot(),t,controls.external,controls.role<=2)
  ui.draw(frame,t,fps)
  sounds.update(frame,link.driving,t)
  frames++
  if(t-last>=1000){fps=Math.round(frames*1000/(t-last));frames=0;last=t}
  if(testing&&t-render>200){
    desk.dataset.audio=JSON.stringify({state:sounds.state,rms:sounds.rms,events:sounds.records})
    render=t
    desk.dataset.perf=JSON.stringify({...view.stats,fps})
  }
  requestAnimationFrame(draw)
}
async function boot(){
  resize()
  window.addEventListener('resize',resize)
  view=new View(document.querySelector<HTMLCanvasElement>('#game')!)
  ui=new Shell(desk,link,controls,trial||lobby)
  controls.onGesture=()=>sounds.unlock()
  ui.onSound=k=>sounds.play(k)
  await view.load(step)
  if(trial||lobby){
    step(92,'进入考场')
    await link.join(trial,path[1]?.toUpperCase()||'RW0426')
  }
  view.draw(link.frame,shot(),performance.now())
  step(100,'考场就绪')
  loader.hidden=true
  desk.dataset.booted='yes'
  last=performance.now()
  if(testing){
    const ctx=view.gl.getContext()
    const info=ctx.getExtension('WEBGL_debug_renderer_info')
    if(info)desk.dataset.gpu=String(ctx.getParameter(info.UNMASKED_RENDERER_WEBGL))
  }
  requestAnimationFrame(draw)
}
boot().catch(e=>{
  console.error(e)
  msg.textContent='载入失败，请刷新重试。'+String(e)
  desk.dataset.booted='error'
})
