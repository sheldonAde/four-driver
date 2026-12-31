import express from 'express'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import RAPIER from '@dimforge/rapier3d-compat'
import { Server, matchMaker } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { DrivingRoom } from './room'

const app = express()
const http = createServer(app)
const host = process.env.DRIVER_HOST ?? '127.0.0.1'
const port = Number(process.env.DRIVER_PORT ?? 4173)
const dev = process.argv.includes('--dev')
await RAPIER.init()
const server = new Server({
  transport: new WebSocketTransport({ server: http, maxPayload: 16384, pingInterval: 2000, pingMaxRetries: 3 }),
  greet:false
})
server.define('crew',DrivingRoom)
server.define('trial',DrivingRoom)
app.disable('x-powered-by')
app.get('/api/health',(_req,res)=>{ res.json({game:'four-driver',status:'ok',dev}) })

// A human-readable invitation can be reopened after an empty room was disposed.
// Serialize the creation so four simultaneous opens resolve to a single room.
const creating = new Map<string,Promise<string>>()
async function resolveCrew(code:string) {
  const prior = (await matchMaker.query({name:'crew'})).find(r=>r.metadata?.code===code)
  return prior?.roomId ?? (await matchMaker.createRoom('crew',{code})).roomId
}
app.post('/api/rooms/:code',async (req,res)=>{
  const code=req.params.code.toUpperCase()
  if(!/^[0-9A-Z]{6,10}$/.test(code)) { res.status(400).end(); return }
  const p=creating.get(code) ?? resolveCrew(code).finally(()=>creating.delete(code))
  creating.set(code,p)
  res.json({id:await p})
})
if(dev) {
  const {createServer:createVite}=await import('vite')
  const vite=await createVite({server:{middlewareMode:true,hmr:false},appType:'spa'})
  app.use(vite.middlewares)
  server.onShutdown(()=>vite.close())
} else {
  const web=resolve('dist/web')
  app.use(express.static(web))
  app.get(['/solo','/room','/room/:code'],(_req,res)=>res.sendFile(resolve(web,'index.html')))
}
await server.listen(port,host)
console.info('榕湾驾校 http://'+host+':'+port+'   '+(dev?'开发':'本地')+'版')

export const shutdown=()=>server.gracefullyShutdown(true)
