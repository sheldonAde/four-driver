import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type XYZ=[number,number,number]
export type Parent=T.Object3D
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const rad=T.MathUtils.degToRad
export const tau=Math.PI*2
export const lerp=T.MathUtils.lerp
export const clamp=T.MathUtils.clamp
export function rng(seed:number){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
const mats=new Map<string,T.MeshLambertMaterial>()
export function solid(color:string) {
  if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color}))
  return mats.get(color)!
}
export const group=(p?:Parent,x=0,y=0,z=0)=>{
  const g=new T.Group()
  g.position.set(x,y,z)
  p?.add(g)
  return g
}
const cube=new T.BoxGeometry()
const geoCache=new Map<string,T.BufferGeometry>()
export function mesh(parent:Parent,geo:T.BufferGeometry,color:string|T.Material,x=0,y=0,z=0){
  const o=new T.Mesh(geo,typeof color==='string'?solid(color):color)
  o.position.set(x,y,z);o.castShadow=o.receiveShadow=true; parent.add(o)
  return o
}
export function box(parent:Parent,x:number,y:number,z:number,w:number,h:number,d:number,k:string|T.Material){
  const b=mesh(parent,cube,k,x,y,z);b.scale.set(w,h,d)
  return b
}
export function post(parent:Parent,x:number,y:number,z:number,r:number,h:number,k:string,n=10,ratio=1){
  const key='c'+n+'_'+ratio
  if(!geoCache.has(key))geoCache.set(key,new T.CylinderGeometry(ratio,1,1,n))
  const m=mesh(parent,geoCache.get(key)!,k,x,y,z);m.scale.set(r,h,r)
  return m
}
export function rod(parent:Parent,a:XYZ,b:XYZ,r:number,k:string,n=7,ratio=1){
  const A=V(...a),B=V(...b),vec=B.clone().sub(A)
  const o=post(parent,0,0,0,r,vec.length(),k,n,ratio)
  o.position.lerpVectors(A,B,.5)
  o.quaternion.setFromUnitVectors(V(0,1,0),vec.normalize())
  return o
}
export function lump(parent:Parent,p:XYZ,s:XYZ,k:string,n=0,angle=0){
  const key='l'+n
  if(!geoCache.has(key))geoCache.set(key,new T.IcosahedronGeometry(1,n))
  const o=mesh(parent,geoCache.get(key)!,k,...p)
  o.scale.set(...s)
  o.rotation.set(angle*.1,angle,-angle*.063)
  return o
}
export type Ctx=CanvasRenderingContext2D
export function bitmap(w:number,h:number,paint:(ctx:Ctx,w:number,h:number)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  paint(canvas.getContext('2d')!,w,h)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}
export const font=(size:number,weight=900)=>weight+' '+size+'px "Microsoft YaHei UI","PingFang SC","Noto Sans CJK SC",sans-serif'
export function board(p:Parent,texture:T.Texture,w:number,h:number,xyz:XYZ,rx=0,ry=0,rz=0,light=false){
  const mat=light?new T.MeshLambertMaterial({map:texture,transparent:true,depthWrite:false,side:T.DoubleSide,alphaTest:.07}):
    new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,alphaTest:.015,toneMapped:false})
  const o=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  o.position.set(...xyz);o.rotation.set(rx,ry,rz)
  p.add(o);return o
}
export function print(ctx:Ctx,s:string,c:string,size:number,x:number,y:number,width?:number){
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=c;ctx.font=font(size)
  ctx.fillText(s,x,y,width)
}
const signs=new Map<string,T.CanvasTexture>()
export function words(s:string,bg:string,fg:string,ratio=4,rounded=0){
  const key=[s,bg,fg,ratio,rounded].join('|')
  if(!signs.has(key)){
    const w=Math.round(144*ratio)
    signs.set(key,bitmap(w,144,(c,w,h)=>{
      if(bg){c.fillStyle=bg;c.beginPath();c.roundRect(0,0,w,h,rounded);c.fill()}
      print(c,s,fg,Math.min(115,w*.92/Math.max(s.length*.9,1)),w/2,h*.505,w*.94)
    }))
  }
  return signs.get(key)!
}
const staticMat=new T.MeshLambertMaterial({vertexColors:true})
const paintedMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.025})
const glassMat=new T.MeshStandardMaterial({color:'#9cd4de',roughness:.29,transparent:true,opacity:.19,
  side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
/** Flatten static mesh children into one draw per moving pivot. Retain texture
 * planes and transparent glass as separate surfaces. Never bake the pivot. */
export function batch(root:Parent,paint=false,partNames?:Set<string>){
  if(root instanceof T.Mesh){
    root.castShadow=root.receiveShadow=true
    return root
  }
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert()
  const opaque:T.BufferGeometry[]=[],glass:T.BufferGeometry[]=[]
  const remove:T.Mesh[]=[]
  const pivots:Parent[]=[]
  const walk=(o:Parent)=>{
    if(o!==root && partNames?.has(o.name)){pivots.push(o);return}
    if(o instanceof T.Mesh){
      if(!o.material.color||o.material.map||o.material.vertexColors||o.morphTargetInfluences?.length)return
      const g=o.geometry.clone() as T.BufferGeometry
      for(const attr of Object.keys(g.attributes))if(!['position','normal'].includes(attr))g.deleteAttribute(attr)
      if(!g.index)g.setIndex(Array.from({length:g.getAttribute('position').count},(_,i)=>i))
      const index=g.index!
      if(index.array instanceof Uint8Array)g.setIndex(new T.Uint16BufferAttribute(index.array,1))
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
      const n=g.attributes.position.count
      const col=o.material.color as T.Color
      const arr=new Float32Array(n*3)
      for(let i=0;i<n;i++)col.toArray(arr,i*3)
      g.setAttribute('color',new T.BufferAttribute(arr,3))
      const translucent=o.material.transparent||o.material.name.startsWith('Glass')
      ;(translucent?glass:opaque).push(g);remove.push(o)
    }
    for(const child of o.children)walk(child)
  }
  walk(root)
  for(const ob of remove)ob.removeFromParent()
  const add=(src:T.BufferGeometry[],mat:T.Material,transparent=false)=>{
    if(!src.length)return
    const g=mergeGeometries(src)
    if(!g)throw Error('不能合并模型 '+root.name)
    const o=mesh(root,g,mat)
    o.name=root.name+(transparent?'_glass':'_mesh')
    if(transparent)o.castShadow=o.receiveShadow=false
    for(const a of src)a.dispose()
  }
  add(opaque,paint?paintedMat:staticMat);add(glass,glassMat,true)
  for(const item of pivots)batch(item,paint,partNames)
  return root
}
export function part<TObj extends Parent=T.Object3D>(root:Parent,n:string){
  const obj=root.getObjectByName(n)
  if(!obj)throw Error('找不到模型节点 '+n)
  return obj as TObj
}
export async function loadModel(name:string,pivots:string[]){
  const g=(await new GLTFLoader().loadAsync('/models/'+name+'.glb')).scene
  g.name=name
  batch(g,true,new Set(pivots))
  return g
}
export function studioLights(scene:T.Scene,ambient=1.65,key=2.32){
  scene.add(new T.HemisphereLight(0xfff7f2,0xb2b1dc,ambient))
  const sun=new T.DirectionalLight(0xffe1ad,key)
  sun.position.set(-5,7,3)
  scene.add(sun,sun.target)
  return sun
}
