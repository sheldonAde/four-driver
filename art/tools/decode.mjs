// Reopen the two supplied Tripo GLBs in Blender without a web service.
// Their positions are float32 and their packed normals are normalised int8.
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname,join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const art=dirname(dirname(fileURLToPath(import.meta.url)))
const folder=join(art,'decoded')
await mkdir(folder,{recursive:true})
await MeshoptDecoder.ready
for(const file of ['driver.glb','car.glb']){
  const buffer=await readFile(join(art,'raw',file))
  const end=buffer.readUInt32LE(12)+20
  const j=JSON.parse(buffer.toString('utf8',20,end))
  assert(j.bufferViews.length===3 && j.meshes.every(m=>m.primitives.length===1))
  const parts=[]
  let offset=0
  for(const [index,view] of j.bufferViews.entries()){
    const q=view.extensions.EXT_meshopt_compression
    const compressedStart=end+8+(q.byteOffset??0)
    const src=buffer.subarray(compressedStart,compressedStart+q.byteLength)
    let out=Buffer.alloc(q.byteStride*q.count)
    MeshoptDecoder.decodeGltfBuffer(out,q.count,q.byteStride,src,q.mode,q.filter)
    if(index===1){
      assert(q.byteStride===4)
      const n=Buffer.alloc(q.count*12)
      for(let i=0;i<q.count;i++)for(let k=0;k<3;k++)n.writeFloatLE(Math.max(-1,out.readInt8(4*i+k)/127),12*i+k*4)
      view.byteStride=12
      for(const a of j.accessors.filter(x=>x.bufferView===index)){
        assert(a.componentType===5120&&a.normalized)
        a.byteOffset=(a.byteOffset??0)*3
        a.componentType=5126
        delete a.normalized
      }
      out=n
    }
    delete view.extensions
    Object.assign(view,{buffer:0,byteOffset:offset,byteLength:out.length})
    const padding=(4-out.length%4)%4
    parts.push(out,Buffer.alloc(padding))
    offset+=out.length+padding
  }
  j.asset.generator='Rongwan driving school · MeshoptDecoder'
  delete j.extensionsRequired;delete j.extensionsUsed
  j.buffers=[{byteLength:offset}]
  const note=Buffer.from(JSON.stringify(j))
  const json=Buffer.concat([note,Buffer.alloc((4-note.length%4)%4,32)])
  const head=Buffer.alloc(20),bin=Buffer.alloc(8)
  head.write('glTF')
  head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+offset,8)
  head.writeUInt32LE(json.length,12);head.write('JSON',16)
  bin.writeUInt32LE(offset,0);bin.write('BIN',4)
  await writeFile(join(folder,file),Buffer.concat([head,json,bin,...parts]))
  console.info('Decoded',file,j.meshes.length,'parts /',offset,'bytes')
}
