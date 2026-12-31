import * as T from 'three'
import { V, studioLights, rad } from './kit'
import { makeSky } from './land'
import { TrackView } from './course'
import { Cabin } from './cabin'
import { Vehicle } from './vehicle'
import { preferences } from '../controls'
import { H, W, feetView, miniature } from '../surface'
import type { Frame, Phase } from '../../shared/protocol'

export type Shot=Phase|'home'

export class View{
  readonly gl:T.WebGLRenderer
  readonly world=new T.Scene()
  private cam=new T.PerspectiveCamera(62,W/H,.085,177)
  private skyCamera=new T.PerspectiveCamera()
  private rear=new T.PerspectiveCamera(31,3.94,.18,105)
  private target=new T.WebGLRenderTarget(448,112,{colorSpace:T.SRGBColorSpace})
  private sun=studioLights(this.world,1.96,2.58)
  private sky=new T.Scene()
  private horizon=makeSky(this.sky)
  private auto=new Vehicle(this.world)
  private cabin=new Cabin()
  private track!:TrackView
  private quality=0
  private frameNumber=0
  private last?:Shot
  private lastShadow=V(0,0,100)
  private lastReflection=-100
  private width=W
  private height=H
  private rendered=false
  stats={calls:0,triangles:0}
  constructor(private canvas:HTMLCanvasElement){
    const gl=this.gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
    gl.autoClear=false;gl.info.autoReset=false
    gl.shadowMap.enabled=true
    gl.shadowMap.type=T.PCFSoftShadowMap
    gl.shadowMap.autoUpdate=true;this.sun.shadow.autoUpdate=false
    this.sun.castShadow=true
    Object.assign(this.sun.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:1,far:130})
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.mapSize.set(2048,2048)
    this.sun.shadow.bias=-.00016;this.sun.shadow.normalBias=.028
    this.sun.shadow.radius=2
    studioLights(this.sky,2.12,2.48).position.set(-8,10,-6)
    this.sky.fog=new T.Fog('#c2e3da',26,191)
    gl.setClearColor('#80c8ea')
    this.world.fog=new T.Fog('#ffe9ca',44,170)
    this.target.texture.repeat.x=-1;this.target.texture.offset.x=1
    this.resize()
  }
  async load(step:(percent:number,message:string)=>void){
    step(17,'检查教练车和驾驶员')
    const art=Promise.all([this.auto.load(),this.cabin.load(this.target.texture)])
    await new Promise(r=>setTimeout(r,25))
    step(38,'布置训练场')
    this.track=new TrackView(this.world)
    step(66,'拧紧方向盘和踏板')
    await art
    step(83,'校准后视镜')
    this.rendered=true
  }
  resize(){
    const rect=this.canvas.getBoundingClientRect()
    this.quality=preferences.quality
    const factor=Math.min(devicePixelRatio,1.5,2220/rect.width)*this.quality
    this.width=Math.max(2,Math.round(rect.width*factor))
    this.height=Math.max(2,Math.round(rect.height*factor))
    this.gl.setSize(this.width,this.height,false)
  }
  private lights(shot:Shot){
    const pos=this.auto.origin.position
    const menu=shot==='home'||shot==='lobby'||shot==='result'
    if(this.last!==shot||this.lastShadow.distanceTo(pos)>2.65||(shot==='driving'&&this.frameNumber%24===0)||this.frameNumber%59===0){
      this.lastShadow.copy(pos)
      this.sun.target.position.copy(pos)
      this.sun.target.position.z-=menu?0:9
      this.sun.position.copy(this.sun.target.position).add(V(-29,40,-21))
      this.sun.shadow.needsUpdate=true
    }
  }
  private camera(f:Frame|undefined,t:number,shot:Shot,outside:boolean){
    const cam=this.cam,root=this.auto.origin
    cam.clearViewOffset()
    const anchored=(x:number,y:number,z:number)=>V(x,y,z).applyQuaternion(root.quaternion).add(root.position)
    const turn=Math.sin(t*.00021)
    if(shot==='home'||shot==='lobby'||shot==='result'){
      const isHome=shot==='home',finished=shot==='result'
      cam.fov=34.5
      cam.position.copy(anchored(-4.66+turn*.18,1.615+turn*.04,-5.41-turn*.18))
      cam.lookAt(anchored(.08,.99,0))
      cam.setViewOffset(W,H,-W*(isHome?.212:finished?.221:.218),-H*.058,W,H)
    }else if(outside){
      cam.fov=59
      cam.position.copy(anchored(.028,3.22,6.64))
      cam.lookAt(anchored(0,.69,-5.22))
    }else{
      const a=f!.body.trunk,b=preferences.bob
      cam.fov=62
      cam.position.copy(anchored(-.291+a.side*.52*b,1.415+b*(a.lift*.68+(f!.car.engine?.00096:0)*Math.sin(t*.07)),.18-a.fore*b*.7))
      cam.quaternion.copy(root.quaternion)
      cam.rotateX(-.225+a.tilt*.42*b)
      cam.rotateZ(-a.side*.35*b)
      this.rear.position.copy(anchored(-.09,1.433,1.626))
      this.rear.lookAt(anchored(0,.526,10))
    }
    cam.updateProjectionMatrix()
    this.horizon.position.set(cam.position.x,cam.position.y*.37,cam.position.z)
  }
  private scenery(cam:T.PerspectiveCamera){
    const sky=this.skyCamera
    sky.copy(cam)
    sky.far=490
    sky.updateProjectionMatrix()
    this.gl.render(this.sky,sky)
    this.gl.clearDepth()
    this.gl.render(this.world,cam)
  }
  draw(f:Frame|undefined,shot:Shot,t:number,outside=false,nearFeet=true){
    if(!this.rendered)return
    if(!f&&shot!=='home')shot='home'
    const gl=this.gl
    gl.info.reset()
    if(this.quality!==preferences.quality)this.resize()
    this.frameNumber++
    const lobby=shot==='home'||shot==='lobby'
    const playing=shot==='driving'||shot==='paused'
    this.auto.update(f,t,lobby)
    if(f)this.track.update(f)
    this.auto.origin.visible=!playing||outside
    this.camera(f,t,shot,outside)
    if(playing&&!outside&&f){
      this.cabin.update(f,t)
      if(t-this.lastReflection>(preferences.mirror&&Math.abs(f.car.v)>.05?80:210)||this.last!==shot){
        gl.setRenderTarget(this.target);gl.clear()
        if(preferences.mirror)this.scenery(this.rear)
        gl.setRenderTarget(null)
        this.lastReflection=t
      }
    }
    this.lights(shot)
    gl.setScissorTest(false)
    gl.setViewport(0,0,this.width,this.height)
    gl.clear()
    this.scenery(this.cam)
    if(playing&&f){
      if(!outside){gl.clearDepth();gl.render(this.cabin.scene,this.cabin.cam)}
      else this.cabin.update(f,t)
      const {x,y,w,h}=nearFeet?feetView:miniature
      const viewport=new T.Vector4(x*this.width/W,(H-y-h)*this.height/H,w*this.width/W,h*this.height/H).round()
      gl.setViewport(viewport);gl.setScissor(viewport);gl.setScissorTest(true)
      gl.clearDepth();gl.render(this.cabin.feet,this.cabin.footCam)
      gl.setScissorTest(false);gl.setViewport(0,0,this.width,this.height)
    }
    this.stats.calls=gl.info.render.calls
    this.stats.triangles=gl.info.render.triangles
    this.last=shot
  }
}
