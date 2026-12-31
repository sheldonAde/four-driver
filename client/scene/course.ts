import * as T from 'three'
import { batch, bitmap, board, box, group, mesh, post, print, rad, rod, words, type Parent } from './kit'
import { center, cones, height, heading, pitch, road } from '../../shared/track'
import type { Frame } from '../../shared/protocol'
import { ribbon, terrain } from './land'
import { sign, village } from './village'

const ivory='#fff6dc', amber='#ffc340', red='#e64c31',grey='#454956',green='#229977',sky='#246699'
function markings(scene:Parent){
  const roadArrow=bitmap(160,340,(g,w,h)=>{
    g.fillStyle=ivory;g.beginPath()
    for(const [x,y] of [[80,0],[156,125],[105,105],[105,332],[55,332],[55,105],[4,125]])g.lineTo(x,y)
    g.closePath();g.fill()
  })
  for(let chunk=-1;chunk<15;chunk++){
    const strip=group(scene)
    const first=chunk*40
    for(let i=0;i<20;i++){
      const a=first+i*2
      if(a< -13||a>584)continue
      const x=center(a),y=height(a)
      for(const side of [-1,1]){
        const g=group(strip,x+side*6.14,y,-a)
        g.rotation.order='YXZ';g.rotation.y=-heading(a);g.rotation.x=pitch(a)
        const len=Math.hypot(2,center(a+1)-center(a-1))+.018
        box(g,0,.067,0,.466,.206,len,i%2===0?((a>280&&a<485)?amber:'#ffe5b5'):(a>280&&a<485?grey:'#cb6854'))
        if(a>287&&a<484){
          box(g,0,.48,0,.129,.942,.127,'#a9b9bc')
          box(g,0,.91,0,.211,.128,len,'#e6dec7')
          box(g,0,.55,0,.098,.102,len,'#a6c0c6')
          if(i%2===0)box(g,-side*.061,.827,0,.061,.16,.185,red)
        }
      }
      if(i%4===0&&a>=0&&a<548&&!(a>=314&&a<336)&&!(a>=486&&a<510))
        ribbon(strip,a,a+3,-.058,.058,.014,ivory)
    }
    for(const side of [-1,1]){
      const s=Math.max(first,-14),e=Math.min(first+40,584)
      ribbon(strip,s,e,side*5.31-.073,side*5.31+.073,.015,ivory)
      ribbon(strip,s,e,side*5.52-.036,side*5.52+.036,.014,amber)
    }
    batch(strip)
    strip.traverse(o=>{o.castShadow=false})
  }
  for(const s of [10,43,68,99,136,167,205,243,279,304,347,373,399,426,459,476,519,541]){
    const g=group(scene,center(s),height(s)+.024,-s)
    g.rotation.set(pitch(s),-heading(s),0,'YXZ')
    board(g,roadArrow,1.4,3.2,[0,0,0],-Math.PI/2,0,0,true)
  }
  for(const s of [5,42,540]){
    for(let j=-5;j<6;j++)box(scene,center(s)+j*.884,height(s)+.018,-s,.47,.01,1.79,'#f3e7ce').rotation.y=-heading(s)
  }
  for(const [a,b,k,text] of [
    [road.stopA,road.stopB,amber,'坡 道 停 车'],[road.gateA,road.gateB,'#82d9cb','停 车 鸣 笛'],[road.parkA,road.parkB,'#64d7a5','终 点 车 位']
  ] as const){
    const r=a===road.parkA?road.box/2:4.69
    const tile=new T.MeshBasicMaterial({color:k,transparent:true,opacity:.19,depthWrite:false})
    ribbon(scene,a,b,-r,r,.020,tile)
    const lines=group(scene)
    ribbon(lines,a,a+.32,-r,r,.032,k);ribbon(lines,b-.29,b,-r,r,.032,k)
    for(const j of [-1,1]){
      ribbon(lines,a,b,j*r-.105,j*r+.105,.033,k)
      for(let p=a+1;p<b;p+=1.45)ribbon(lines,p,p+.35,j*r-.405,j*r+.405,.035,ivory)
      const x=center(a)+j*(r+.43)
      for(const p of [a,b]){
        post(lines,x,height(p)+.64,-p,.066,1.28,red)
        post(lines,x,height(p)+.91,-p,.068,.284,ivory)
      }
    }
    batch(lines)
    board(scene,words(text,'',ivory,3.1),5.9,2.24,[center(a),height(a-3)+.05,-a+3],-Math.PI*.5+pitch(a-3),0,0,true)
  }
  const bump=group(scene,0,height(road.bump),-road.bump)
  bump.rotation.x=pitch(road.bump)
  for(let i=0;i<28;i++){
    const x=(i-13.5)*.37
    const m=post(bump,x,-.02,0,.45,.366,i%2===0?amber:'#292f35',10)
    m.scale.x*=.29;m.rotation.z=Math.PI/2
    box(bump,x,.112,0,.21,.012,.071,'#f2ecce')
  }
  for(let i=1;i<=3;i++)box(bump,0,.017,i*1.4+1.2,10.4,.017,.105,ivory)
  batch(bump)
}

function furniture(scene:Parent){
  const g=group(scene)
  const boards:[number,string,number,string?][]=[
    [15,'01   起步区',-1],[31,'请升二挡',1],[62,'02   连续弯道',1],[110,'弯道慢行',-1],
    [221,'保持车距',1],[274,'03   坡道定点',1],[299,'前方停车',-1,red],[317,'停 车 区',1,red],
    [335,'停稳再起步',-1,red],[360,'04   保持一挡',1],[381,'下坡减速',-1],
    [424,'前方减速带',1,amber],[467,'前方停车',-1,red],[486,'05   停车鸣笛',1,red],
    [523,'06   终点停车',1,green],[555,'终 点 车 位',-1,green]
  ]
  for(const [s,t,side,k] of boards){
    const x=center(s)+side*5.41,y=height(s),z=-s
    post(g,x,y+1.34,z-.109,.073,2.68,'#8b9a9d')
    post(g,x,y+.28,z-.109,.143,.569,grey)
    sign(g,x,y+2.39,z,2.67,.873,t,k??sky,k===amber?grey:ivory,-side*.23)
  }
  for(const [s,side] of [[82,-1],[109,1],[135,1],[168,1],[190,-1],[217,-1],[236,-1],[256,1]]){
    const x=center(s)+side*4.84,y=height(s)
    post(g,x,y+.65,-s-.081,.047,1.3,grey)
    sign(g,x,y+1.11,-s,1.66,.686,side<0?'❯ ❯ ❯':'❮ ❮ ❮',amber,grey,-side*.29)
  }
  // Gatehouse and the finish arch.
  box(g,-7.81,1.482,-507,3.24,2.96,3.38,'#ffebbb')
  box(g,-7.81,1.866,-507,3.28,1.17,3.416,'#4e7985')
  for(let i=-1;i<=1;i++)box(g,-7.81+i*1.57,1.87,-505.293,.084,1.29,.085,ivory)
  box(g,-7.81,3.06,-507,3.65,.278,3.889,'#4092c6')
  sign(g,-7.81,2.767,-505.257,2.164,.44,'考场出口',sky)
  for(const s of [-8,575]){
    const x=center(s)
    for(const j of [-1,1]){
      box(g,x+j*5.95,2.44,-s,.53,4.88,.632,'#df7151')
      box(g,x+j*5.95,.439,-s,1.01,.89,.918,'#efc69d')
    }
    box(g,x,4.69,-s,12.83,1.21,.779,'#e16947')
    box(g,x,5.38,-s,13.28,.226,1.04,ivory)
    for(const j of [-1,1])sign(g,x,4.674,-s+j*.44,10.62,.94,s<0?'榕 湾 驾 校    ·    训 练 场':'祝 贺 完 成 考 试',s<0?red:green,ivory,j<0?Math.PI:0)
  }
  batch(g)
}
const coneShape=()=>{
  const g=group()
  box(g,0,.015,0,.404,.069,.404,'#3c3c43')
  box(g,0,.058,0,.376,.034,.376,'#ed621e')
  for(const [a,b,col] of [[0,.255,'#fb511c'],[.255,.412,'#fff8e1'],[.412,.62,'#fb511c'],[.62,.783,'#fff9de'],[.783,1,'#ff631b']] as const){
    const r=(h:number)=>.165-.132*h
    post(g,0,.075+(a+b)*.313,0,r(a),.627*(b-a),col,16,r(b)/r(a))
  }
  post(g,0,.704,0,.024,.006,'#a54228',12)
  return batch(g) as T.Group
}

export class TrackView{
  readonly gate=group()
  readonly boom=group(this.gate,5.39,1.17,-road.boom)
  private cars:T.Group[]=[]
  private pile:T.Group[]=[]
  private last=new Set<number>()
  private signal:T.Mesh
  constructor(scene:T.Scene){
    terrain(scene);markings(scene);village(scene);furniture(scene)
    const proto=coneShape()
    for(const d of [9,12.2,19,22.85,28,33.4,45,49,55,60,67]){
      for(const j of [-1,1]){
        if(j===-1&&d<19)continue
        const demo=proto.clone()
        demo.position.set(j*6.62,.001,-d)
        scene.add(demo)
      }
    }
    for(const item of cones){
      const o=proto.clone()
      o.position.set(item.x,.02,-item.s)
      scene.add(o);this.pile.push(o)
    }
    for(const side of [-1,1]){
      box(this.gate,5.39*side,.607,-road.boom,.47,1.214,.55,'#de573a')
      box(this.gate,5.39*side,1.09,-road.boom,.513,.238,.571,'#ffd98d')
    }
    for(let i=0;i<22;i++)box(this.boom,-.24-i*.486,0,0,.49,.177,.152,i%2===0?ivory:red)
    box(this.boom,0,0,0,.48,.468,.484,grey)
    sign(this.boom,-5.39,.13,0,1.83,.71,'停 车 鸣 笛',red,ivory)
    batch(this.boom)
    this.signal=post(this.gate,-5.383,1.514,-road.boom,.153,.173,red,12)
    this.signal.material=new T.MeshBasicMaterial({color:'#ff3322'})
    sign(this.gate,0,3.89,-road.boom,4.17,.855,'出 口   ↑',green)
    box(this.gate,0,3.796,-road.boom-.175,11.84,.206,.169,grey)
    for(const i of [-1,1])post(this.gate,5.814*i,1.92,-road.boom,.084,3.846,grey)
    scene.add(this.gate)
  }
  update(f:Frame){
    this.boom.rotation.z=-f.exam.gate*1.46
    ;(this.signal.material as T.MeshBasicMaterial).color.set(f.exam.gateOpen?'#89ff99':'#ff3820')
    const active=new Set<number>()
    for(const [i,x,y,z,rx,ry,rz,w] of f.cones){
      const o=this.pile[i];o.position.set(x,y,z);o.quaternion.set(rx,ry,rz,w);active.add(i)
    }
    for(const i of this.last)if(!active.has(i)){
      this.pile[i].position.set(cones[i].x,.02,-cones[i].s);this.pile[i].quaternion.identity()
    }
    this.last=active
  }
}
