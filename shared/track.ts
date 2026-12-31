/** Longitudinal station s points down world -Z. Right is +X, up is +Y, in metres. */
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a: number, b: number, t: number) => a + (b-a)*t
export const smooth = (t: number) => (t=clamp(t), t*t*(3-2*t))
export const approach = (a: number, b: number, step: number) => a + clamp(b-a,-step,step)
export const road = {
  start: 0, bend: 80, bendEnd: 264, hill: 292,
  stopA: 320, stopB: 336, crest: 373, down: 390, bump: 443, base: 480,
  gateA: 489, gateB: 504, boom: 508, parkA: 555, parkB: 568, end: 582,
  width: 11.8, box: 5.8, bayX: 3.3
} as const
export function center(s: number) {
  if (s<80) return 0
  if (s<126) return 12.6*smooth((s-80)/46)
  if (s<218) return 12.6-25.2*smooth((s-126)/92)
  if (s<264) return -12.6+12.6*smooth((s-218)/46)
  return road.bayX*smooth((s-515)/36)
}
export const tangent = (s:number) => (center(s+.1)-center(s-.1))*5
export const heading = (s:number) => Math.atan(tangent(s))
// Integral of a rounded ramp. Height and gravity derive from the same curve.
function ramp(s:number,a:number,b:number) {
  const r=(t:number)=> t<0?0:t<10?t*t/20:t-5
  return (r(s-a)-r(s-b+10))/(b-a-10)
}
export const height = (s:number) => 8.15*(ramp(s,road.hill,road.crest)-ramp(s,road.down,road.base))
export const grade = (s:number) => (height(s+.2)-height(s-.2))*2.5
export const pitch = (s:number) => Math.atan(grade(s))
export const bayOK = (s:number,x:number,yaw:number) =>
  s>=road.parkA && s<=road.parkB && Math.abs(x-road.bayX)<1.88 && Math.cos(yaw)>.935
export const onRamp = (s:number,x:number) =>
  s>=road.stopA && s<=road.stopB && Math.abs(x)<4.65
export const atGate = (s:number) => s>=road.gateA && s<=road.gateB
export const cones = Array.from({length:26},(_,i)=>80+i*7.2).flatMap(s=>
  [-1,1].map(side=>({s,side,x:center(s)+side*3.82})))
export const barriers = Array.from({length:153},(_,i)=>{
  const a=i*4-22,b=a+4
  return {s:a+2,x:(center(a)+center(b))*.5,yaw:Math.atan2(center(b)-center(a),4),length:Math.hypot(4,center(b)-center(a))}
})
export const stations = [
  {name:'平地起步',at:0},{name:'换挡 · S 弯',at:road.bend},
  {name:'坡道定点',at:road.stopA},{name:'半坡起步',at:road.stopB},
  {name:'停车鸣笛',at:road.gateA},{name:'驶入车位',at:road.parkA}
] as const
