import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rig } from '../shared/rig'

type GLB={
  nodes:{name:string,translation?:number[]}[]
  meshes:{extras?:{targetNames:string[]},primitives:{indices:number,targets?:unknown[]}[]}[]
  accessors:{count:number}[]
  buffers:{uri?:string}[]
  images?:{uri?:string}[]
}
function read(file:string){
  const b=readFileSync(new URL('../client/public/models/'+file+'.glb',import.meta.url))
  assert.equal(b.toString('ascii',0,4),'glTF')
  assert.equal(b.readUInt32LE(4),2)
  assert.equal(b.readUInt32LE(8),b.length)
  const scene=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12))) as GLB
  assert(scene.buffers.length===1&&!scene.buffers[0].uri)
  assert(!scene.images?.some(img=>img.uri))
  const xyz=(name:string)=>{
    const matches=scene.nodes.filter(n=>n.name===name)
    assert.equal(matches.length,1,file+' '+name)
    return matches[0].translation??[0,0,0]
  }
  const tris=scene.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+scene.accessors[p.indices].count/3,0)
  return {scene,xyz,tris}
}
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.0001,a+' versus '+b)

test('座舱、轮缘、手刹与脚舱 GLB 的枢轴匹配共享机械尺度，双手可握放',()=>{
  const c=read('cockpit'),p=read('pedals')
  for(const [i,x] of rig.wheelHub.entries())near(c.xyz('Wheel')[i],x)
  near(c.xyz('RimSurface')[0],-rig.wheel.r)
  for(const [i,x] of rig.stick.entries())near(c.xyz('Shifter')[i]+c.xyz('Knob')[i],x)
  near(c.xyz('Handbrake')[0]-rig.stick[0],rig.lever.x)
  for(const tag of ['PalmL','PalmR','WristL','WristR','HornContact','KeyContact','BrakeTip'])c.xyz(tag)
  assert.equal(c.scene.meshes.filter(m=>m.extras?.targetNames.includes('Open')&&m.primitives[0].targets?.length).length,2)
  for(const k of ['clutch','brake','gas'] as const){
    const id=k[0].toUpperCase()+k.slice(1)
    near(p.xyz(id)[0],rig[k].x)
    p.xyz(id+'Surface')
  }
  p.xyz('SoleL');p.xyz('SoleR')
})

test('司机关节和四轮保持独立，静态车复用轻量模型',()=>{
  const d=read('driver'),s=read('sedan'),lite=read('parked')
  for(const joint of ['UpperArm','Forearm','Hand','Thigh','Shin','Shoe']){
    for(const side of ['L','R'])d.xyz(joint+side)
  }
  d.xyz('Head');d.xyz('Torso');s.xyz('CabinWheel')
  for(const wheel of ['FL','FR','RL','RR'])s.xyz('Wheel'+wheel)
  assert(lite.tris>0&&lite.tris<s.tris*.25)
  console.info('外景三角形 · 司机 / 行驶车 / 背景车',d.tris,s.tris,lite.tris)
})
