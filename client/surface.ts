import type { Role } from '../shared/protocol'
import { rig, type Point } from '../shared/rig'

export const W=1600,H=900
export const feetView={x:28,y:584,w:348,h:170}
export const miniature={x:28,y:647,w:245,h:120}
export const consoleView={x:1192,y:348,w:380,h:189}
const tilt=Math.PI/15
const ca=Math.cos(tilt),sa=Math.sin(tilt)
const f=H/(2*Math.tan(rig.cockpitFov*Math.PI/360))
const upY=Math.sin(rig.wheelLean),upZ=Math.cos(rig.wheelLean)
const dx=rig.wheelHub[0]-rig.eye[0],dy=rig.eye[2]-rig.wheelHub[2],dz=rig.wheelHub[1]-rig.eye[1]
export const screenPoint=(role:Role,x:number,y:number,external=false):Point=>{
  if(role<=2)return {x:211+x*425,y:708-y*(role===1?849:596)}
  if(role===4)return {x:1367+x*604,y:consoleView.y+94-y*681}
  if(external)return {x:800+x*612,y:694-y*612}
  const h=dy+upY*y,z=dz+upZ*y,d=ca*h-sa*z
  return {x:800+f*(dx+x)/d,y:450-f*(sa*h+ca*z)/d}
}
export const localPoint=(role:Role,p:Point,external=false):Point=>{
  if(role<=2)return {x:(p.x-211)/425,y:(708-p.y)/(role===1?849:596)}
  if(role===4)return {x:(p.x-1367)/604,y:(consoleView.y+94-p.y)/681}
  if(external)return {x:(p.x-800)/612,y:(694-p.y)/612}
  const k=(450-p.y)/f
  const y=(k*(ca*dy-sa*dz)-sa*dy-ca*dz)/(sa*upY+ca*upZ-k*(ca*upY-sa*upZ))
  return {x:(p.x-800)/f*((dy+upY*y)*ca-(dz+upZ*y)*sa)-dx,y}
}
export function insideSurface(role:Role,p:Point,external:boolean){
  if(role===3){
    const q=localPoint(role,p,external)
    return Math.hypot(q.x,q.y)<.26&&p.y<825&&p.x>279
  }
  const a=role===4?consoleView:feetView
  return p.x>=a.x&&p.x<=a.x+a.w&&p.y>=a.y-(role===4?7:2)&&p.y<=a.y+a.h+(role<=2?24:2)
}
