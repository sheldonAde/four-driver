import * as THREE from 'three'
import { Client } from 'colyseus.js'
import { roles, type Lobby } from '../shared/protocol'
import { center, height } from '../shared/track'

const scene=new THREE.Scene()
scene.background=new THREE.Color('#214b62')
const view=new THREE.PerspectiveCamera(52,innerWidth/innerHeight,.1,1200)
view.position.set(-36,42,42)
view.lookAt(0,0,-90)
const renderer=new THREE.WebGLRenderer({antialias:true})
renderer.setSize(innerWidth,innerHeight)
document.body.append(renderer.domElement)
for(const side of [-5,5]){
  const points=Array.from({length:570},(_,s)=>new THREE.Vector3(center(s)+side,height(s),-s))
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xffc832})))
}
renderer.render(scene,view)
const link=new Client(location.origin.replace('http','ws'))
const status=document.querySelector('#status')!
const actions=document.querySelector('#actions')!
const code=location.pathname.split('/')[2]||'RW0426'
const solo=location.pathname==='/solo'
const room=solo?await link.create('trial'):await link.joinById((await (await fetch('/api/rooms/'+code,{method:'POST'})).json()).id)
room.onMessage('lobby',(l:Lobby)=>{
  status.textContent=solo?'单人试驾':'私人房间 '+l.code+' · '+l.seats.length+' / 4'
  actions.replaceChildren()
  if (!solo) for(const role of roles){
    const button=document.createElement('button')
    button.textContent=role.name
    button.disabled=l.seats.some(s=>s.role===role.id)
    button.onclick=()=>room.send('seat',role.id)
    actions.appendChild(button)
  }
})
room.send('sync')
