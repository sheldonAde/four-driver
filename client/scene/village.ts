import { batch, board, box, group, lump, mesh, post, rad, rng, rod, words, type Parent, type XYZ } from './kit'
import { center, height, road } from '../../shared/track'
import { bush, cable, lamp, pole, tree } from './land'
const cream='#fff1ce', coral='#d67555',dark='#477484',white='#fff7e6',roof='#c36343',blue='#337cc2'
export function sign(p:Parent,x:number,y:number,z:number,w:number,h:number,title:string,bg=blue,color=white,yaw=0){
  const g=group(p,x,y,z);g.rotation.y=yaw
  box(g,0,0,0,w+.055,h+.055,.09,cream)
  box(g,0,0,.047,w,h,.021,bg)
  board(g,words(title,'',color,w/h),w*.955,h*.93,[0,0,.068])
  return g
}
function windowSet(g:Parent,x:number,y:number,z:number,w:number,h:number,ac:boolean,r:()=>number){
  box(g,x,y,z,w+.13,h+.14,.085,'#fff2d9')
  box(g,x,y,z+.065,w,h,.059,r()>.46?'#517c92':'#6692a6')
  box(g,x,y-h*.22,z+.103,w-.04,h*.49,.011,r()>.28?'#49748d':'#385664')
  box(g,x,y,z+.12,.057,h,.059,cream)
  box(g,x,y+h*.25,z+.115,w,.054,.045,cream)
  box(g,x,y-h/2-.025,z+.13,w+.31,.105,.255,'#f6d6b4')
  if(ac){
    box(g,x+w*.5+.39,y-h*.33,z+.24,.69,.453,.317,'#f4ecd7')
    const m=post(g,x+w*.5+.469,y-h*.33,z+.403,.167,.03,'#acb6b0',10);m.rotation.x=Math.PI/2
    for(let i=0;i<3;i++)box(g,x+w*.5+.186,y-h*.4+i*.057,z+.407,.149,.026,.018,'#aaaca1')
    rod(g,[x+w*.5+.563,y-.38,z+.136],[x+w*.5+.563,y+.33,z+.136],.028,'#fbf2da')
  }
}
const paint=['#eaa16e','#f1d7ad','#e9bd9a','#fbf3da','#eee4ce','#e3b08c','#f7d0a0']
const shirts=['#ee6849','#2c82b4','#fff3d9','#76cebd','#ea919f']
function apartments(p:Parent,x:number,z:number,yaw:number,r:()=>number,level:number,units:number,far=false){
  const g=group(p,x,0,z);g.rotation.y=yaw
  const h=level*3.19,w=units*3.45,d=6+r()*3
  const colour=paint[Math.floor(r()*paint.length)]
  box(g,0,h*.5,0,w,h,d,colour)
  box(g,0,h+.08,0,w+.46,.26,d+.4,cream)
  box(g,0,h+.307,0,w+.15,.19,d+.11,roof)
  const edge=d*.5
  if(r()>.3){
    const x2=w*.18
    box(g,x2,h+.81,-.77,3,1.33,2.8,colour)
    box(g,x2,h+1.54,-.77,3.36,.17,3.17,cream)
    post(g,x2-2.68,h+1.11,-.15,.71,1.56,'#b9bebb',12)
    post(g,x2-2.68,h+1.94,-.15,.73,.12,'#8599a0',12)
    post(g,x2+.68,h+2.89,-.77,.049,3.25,'#63595b',6)
    box(g,x2+.68,h+4.14,-.77,1.08,.06,.07,'#62585a')
  }
  for(let i=0;i<level;i++){
    const y=1.73+i*3.19
    for(let j=0;j<units;j++){
      const x=(j-(units-1)*.5)*3.45
      if(!far)windowSet(g,x,y,edge,1.86,1.53,r()>.59,r)
      else box(g,x,y,edge,1.85,1.57,.076,dark)
      if(!far&&i>0&&r()>.8){
        box(g,x,y-.94,edge+.48,2.97,.17,1.13,cream)
        box(g,x,y-.36,edge+.961,2.91,.957,.082,coral)
        box(g,x,y+.87,edge+.56,2.91,.09,.95,blue).rotation.x=.22
        for(let l=0;l<3;l++)box(g,x-.81+l*.55,y+.215,edge+.98,.43,.657,.042,shirts[Math.floor(r()*shirts.length)])
      }
    }
    for(const s of [-1,1]){
      box(g,s*w*.501,y,-.52,.069,1.59,1.45,'#587a87')
      box(g,s*w*.502,y,1.67,.069,1.59,1.45,'#6991a2')
    }
    if(!far)box(g,0,y+1.26,0,w+.12,.09,d+.07,'#fff0dd')
  }
}
function school(p:Parent,x:number,s:number,yaw:number){
  const g=group(p,x,0,-s)
  g.rotation.y=yaw
  box(g,0,2.46,0,17,4.92,6,'#e6875c')
  box(g,0,4.857,0,17.46,.27,6.59,cream)
  box(g,0,5.1,0,17.32,.19,6.42,'#d96742')
  box(g,0,4.094,3.13,10.2,1.48,.256,'#fff0cc')
  sign(g,0,4.17,3.27,8.6,1.23,'榕 湾 驾 校','#fff0cc','#be3424')
  box(g,0,3.34,3.488,17.57,.173,1.3,'#fff1cd')
  box(g,0,.32,3.04,17,.64,.21,'#bc614b')
  for(let i=-2;i<=2;i++){
    const x=i*3.19
    box(g,x,1.697,3.086,2.52,2.74,.212,'#9a5c4b')
    box(g,x,1.67,3.213,2.26,2.55,.091,'#46697b')
    box(g,x,2.594,3.281,2.28,.064,.075,cream)
    box(g,x,1.651,3.28,.058,2.5,.071,cream)
    if(i)box(g,x,.427,3.309,2.63,.801,.19,'#ffd299')
    else for(const j of [-1,1])box(g,j*.14,1.43,3.33,.039,.61,.08,cream)
  }
  for(let j=-3;j<3;j++)box(g,j*3.19+1.593,1.66,3.39,.261,3.32,.389,'#f39e65')
  box(g,0,.101,3.62,18,.202,1.74,'#facfac')
  box(g,0,.19,3.62,3.71,.21,1.34,'#fff1d1')
  for(const s of [-1,1]){
    box(g,s*5.10,.59,4.682,5.68,.65,1.29,'#e87f56')
    box(g,s*5.10,.957,4.682,5.79,.115,1.39,cream)
    const r=rng(35+s)
    for(let j=-2;j<3;j++)bush(g,s*5.1+j*1.045,.998,4.67,.79,r,true)
  }
}
function shed(p:Parent,x:number,s:number,n:number,yaw:number){
  const g=group(p,x,0,-s)
  g.rotation.y=yaw
  const L=n*3.4
  for(const side of [-1,1]){
    box(g,0,3.638,side*1.598,L+.24,.175,3.31,blue).rotation.x=side*rad(10)
    box(g,0,3.31,side*3.18,L+.31,.367,.127,'#429ee1')
    for(let i=0;i<L/.43;i++){
      box(g,-L*.5+i*.43,3.746,side*1.599,.095,.059,3.33,'#5facdb').rotation.x=side*rad(10)
    }
  }
  box(g,0,3.977,0,L+.248,.18,.25,'#7eb8d9')
  for(let j=0;j<=n;j++){
    const x=(j-n/2)*3.4
    for(const side of [-1,1]){
      box(g,x,1.56,side*2.73,.125,3.26,.125,'#a7adb0')
      post(g,x,.304,side*2.73,.131,.645,'#d9ab5c',8)
      rod(g,[x,3.864,0],[x,3.21,side*3.19],.068,'#b8cace',6)
      rod(g,[x,2.57,side*2.745],[x,3.21,side*2.09],.055,'#bac5c2',6)
    }
    box(g,x,3.17,0,.11,.122,5.624,'#94a4a8')
    box(g,x,.01,0,.128,.022,5.96,'#ffecb0')
  }
}
function perimeter(p:Parent,r:()=>number,side:number,j:number,s:number){
  for(let n=0;n<4;n++){
    const d=s+n*6
    const x=side*34
    box(p,x,.983,-d,.35,1.966,6.04,'#f1dfc5')
    box(p,x,1.912,-d,.52,.251,6.04,'#ba6350')
    box(p,x,1.103,-d-3,.522,2.206,.48,'#ede1cb')
    if(n===1&&j%2===0)sign(p,x-side*.236,1.13,-d,5.76,.91,['安全第一','礼让三分','慢抬离合','先踩后挂','文明驾驶'][j%5],'#d8513a',cream,-side*Math.PI/2)
    if(r()>.46)tree(p,x+side*(3+r()*5),0,-d,r()*4+6,r)
  }
}

export function village(scene:Parent){
  const r=rng(1967)
  const start=group(scene)
  school(start,-12.87,19.62,.704)
  apartments(start,-20,-26,1.21,r,3,4)
  shed(start,11.79,20,6,-Math.PI/2)
  shed(start,13.1,-3,4,-Math.PI/2)
  for(const [x,s] of [[-7.47,6],[-8.4,27],[7.118,5.51],[8.2,33],[-7.41,-1.76],[-9,-9],[8.6,-11]]){
    tree(start,x,0,-s,5.7+r()*1.73,r)
    bush(start,x,.12,-s-1,1.21,r,r()>.54)
  }
  apartments(start,4.2,23,Math.PI,r,3,4)
  apartments(start,-10,26,Math.PI-.17,r,4,5,true)
  school(start,-3,-13,Math.PI)
  const rr=rng(69)
  apartments(start,20,-52,-.82,rr,3,5)
  apartments(start,-16,-66,.118,rr,3,4)
  apartments(start,31,13.4,-1.05,rr,3,4)
  for(let k=0;k<24;k++){
    const x=16+rr()*13
    tree(start,x,0,17-rr()*59,4+rr()*5.3,rr)
    bush(start,x-.75,0,17-rr()*52,1.5,rr,k%3===0)
  }
  batch(start)
  for(let j=0;j<26;j++){
    const s=-9+j*24,g=group(scene)
    for(const side of [-1,1]){
      const yaw=-Math.PI/2*side
      perimeter(g,r,side,j,s)
      if(j%2===0)apartments(g,side*(43+r()*11),-s,yaw+r()*.31,r,2+Math.floor(r()*4),5+Math.floor(r()*3),true)
      if(s>23&&s<580){
        const d=s+r()*4
        const x=center(d)
        const h=height(d)
        if(h<.03){
          const xx=x+side*(8.5+r()*2.5)
          if(j%4===2&&Math.abs(x)<4)shed(g,x+side*15,d+9,4,yaw)
          else if(j%3===0)apartments(g,xx+side*11,-d,yaw+r()*.13,r,2+Math.floor(r()*2),4)
          else tree(g,xx,0,-d,5+r()*3,r)
          const m=d+12
          tree(g,center(m)+side*(7.57+r()*1.43),0,-m,5.7+r()*3.21,r)
          for(let a=0;a<8;a++){
            const s2=d+a*2.62
            bush(g,center(s2)+side*(7+r()*1.29),.02,-s2,r()*.72+.53,r,j%4===1)
          }
        }else{
          for(let n=0;n<5;n++)tree(g,side*(13+r()*6),0,-(d+5*n),6+r()*6,r)
          if(j%2===1)apartments(g,side*26,-d,yaw,r,3,5,true)
        }
      }
      const sl=s+5+side*2.2+(j===1&&side===-1?3.9:0)
      lamp(g,center(sl)+side*6.67,height(sl),-sl,side)
    }
    if(j%2===0&&s<567){
      const x=25.6
      pole(g,x,-s);cable(g,x,s,x,s+48)
    }
    batch(g)
  }
  const end=group(scene)
  school(end,3,593,0)
  shed(end,-12,569,5,Math.PI/2)
  for(let i=-4;i<5;i++)tree(end,i*4.5,0,-605,r()*4+6,r)
  batch(end)
}
