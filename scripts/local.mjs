// Own a single Colyseus process per port. Shutdown uses a local pipe in this
// checkout. No web endpoint or blanket termination of other Node processes.
import { spawn } from 'node:child_process'
import { createConnection,createServer } from 'node:net'
import { resolve,dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { mkdirSync,readFileSync,writeFileSync,openSync,closeSync,existsSync,unlinkSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'

const script=fileURLToPath(import.meta.url)
const root=resolve(dirname(script),'..')
process.chdir(root)
const port=Number(process.env.DRIVER_PORT||4173)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid local port')
const url='http://127.0.0.1:'+port
const base=resolve(root,'.local')
const record=resolve(base,'instance-'+port+'.json')
const log=resolve(base,'driver-'+port+'.log')
mkdirSync(base,{recursive:true})
const pipe=id=>process.platform==='win32'?'\\\\.\\pipe\\four-driver-'+id:resolve(base,id+'.sock')

async function health(){
  try{
    const r=await fetch(url+'/api/health',{signal:AbortSignal.timeout(1450),cache:'no-store'})
    if(!r.ok)return 'other'
    return (await r.json()).game==='four-driver'?'live':'other'
  }catch(e){return e?.cause?.code==='ECONNREFUSED'?'absent':'other'}
}
async function start(){
  const status=await health()
  if(status==='other')throw Error('端口已占用，请关掉占用 '+port+' 的其他服务。')
  if(status==='live'){
    console.log('考场已开放。',url)
    return
  }
  if(!existsSync('dist/main.mjs')||!existsSync('dist/web/index.html'))throw Error('请先执行 npm run build。')
  const fd=openSync(log,'a')
  const child=spawn(process.execPath,[script,'serve'],{
    cwd:root,env:{...process.env,DRIVER_PORT:String(port),DRIVER_HOST:'127.0.0.1'},
    detached:true,windowsHide:true,stdio:['ignore',fd,fd]
  })
  closeSync(fd)
  child.unref()
  for(let j=0;j<110;j++){
    await pause(150)
    if(await health()==='live'&&existsSync(record)){
      console.log('榕湾驾校已启动。',url)
      return
    }
    if(child.exitCode!==null)break
  }
  throw Error('服务启动失败。请查看 '+log)
}
function info(){
  const data=JSON.parse(readFileSync(record,'utf8'))
  if(!/^[a-f0-9-]{36}$/.test(data.id)||data.port!==port)throw Error('启动信息无效。')
  return data
}
async function stop(){
  if(await health()==='absent'){console.log('本机考场已停止。');return}
  if(!existsSync(record))throw Error('此服务未由当前目录的启动脚本打开。请在运行服务的终端按 Ctrl+C。')
  const instance=info()
  await new Promise((ok,fail)=>{
    const socket=createConnection(pipe(instance.id))
    socket.setTimeout(2500)
    socket.once('connect',()=>socket.write('stop '+instance.id))
    socket.once('timeout',()=>{socket.destroy();fail(Error('本地控制管道超时。'))})
    socket.once('error',fail)
    socket.once('data',buf=>{socket.end();buf.toString()==='stopping'?ok():fail(Error('没有停止其他进程。'))})
  })
  for(let j=0;j<120;j++){
    await pause(100)
    if(await health()==='absent'){console.log('本机考场已停止。');return}
  }
  throw Error('服务仍在关闭，详情见 '+log)
}
async function serve(){
  const id=randomUUID()
  const game=await import('../dist/main.mjs')
  const server=createServer(socket=>{
    socket.setTimeout(2000,()=>socket.destroy())
    socket.on('error',()=>{})
    socket.once('data',buf=>{
      if(buf.toString()!=='stop '+id){socket.end('unavailable');return}
      socket.end('stopping',()=>{
        server.close()
        void game.shutdown()
      })
    })
  })
  server.listen(pipe(id),()=>writeFileSync(record,JSON.stringify({port,id,pid:process.pid}),{mode:0o600}))
  process.on('exit',()=>{
    try{if(info().id===id)unlinkSync(record)}catch{}
  })
}
try{
  switch(process.argv[2]){
    case 'serve':await serve();break
    case 'stop':await stop();break
    case 'status':console.log(await health());break
    default:await start()
  }
}catch(e){
  console.error(e?.message??e)
  if(process.argv[2]==='serve')console.error(e?.stack??e)
  process.exitCode=1
}
