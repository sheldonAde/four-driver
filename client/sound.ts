import type { Frame } from '../shared/protocol'
import { clamp } from '../shared/track'
import { preferences } from './controls'

type EventSound={kind:string,at:number}
/**
 * Locally synthesised mechanical sounds. The fundamental of a four-cylinder
 * four-stroke firing sequence is rpm / 30. No audio is streamed or sampled.
 */
export class EngineSound {
  private ctx?:AudioContext
  private master!:GainNode
  private motor!:GainNode
  private combustion!:OscillatorNode
  private intake!:OscillatorNode
  private fan!:BiquadFilterNode
  private vacuum!:GainNode
  private hiss!:GainNode
  private tire!:BiquadFilterNode
  private noise!:AudioBuffer
  private last=0
  private log:EventSound[]=[]
  private silent=false
  private meter?:AnalyserNode
  private samples?:Float32Array<ArrayBuffer>
  // Output meter for the acceptance harness. Does not use any recording device.
  get rms(){
    if(!this.meter||!this.samples)return 0
    this.meter.getFloatTimeDomainData(this.samples)
    let energy=0
    for(const x of this.samples)energy+=x*x
    return Math.sqrt(energy/this.samples.length)
  }
  get state(){return this.ctx?.state??'waiting'}
  get records(){return this.log}
  unlock(){
    if(this.silent)return
    try{
      if(!this.ctx)this.init()
      if(this.ctx!.state==='suspended')void this.ctx!.resume()
    }catch{this.silent=true}
  }
  private init(){
    const a=this.ctx=new AudioContext({latencyHint:'interactive'})
    const master=this.master=a.createGain()
    const gate=a.createDynamicsCompressor()
    gate.threshold.value=-14;gate.ratio.value=6;gate.attack.value=.002;gate.release.value=.18
    if(new URLSearchParams(location.search).has('test')){
      const meter=this.meter=a.createAnalyser()
      meter.fftSize=4096
      this.samples=new Float32Array(meter.fftSize)
      gate.connect(meter).connect(a.destination)
    }else gate.connect(a.destination)
    master.connect(gate)
    master.gain.value=preferences.sound?preferences.volume:0
    const buffer=this.noise=a.createBuffer(1,2*a.sampleRate,a.sampleRate)
    const data=buffer.getChannelData(0)
    for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
    const motor=this.motor=a.createGain();motor.gain.value=0
    const fan=this.fan=a.createBiquadFilter();fan.type='lowpass';fan.frequency.value=440;fan.Q.value=.75
    fan.connect(motor);motor.connect(master)
    const real=Float32Array.of(0,0,.08,.08,.04,.12,.07,0,0,.08,.04,.05,.02,.02,0)
    const imag=Float32Array.of(0,.94,.56,.42,.50,.36,.15,.24,.09,.14,.19,.12,.21,.11,.09)
    const engine=this.combustion=a.createOscillator()
    engine.setPeriodicWave(a.createPeriodicWave(real,imag))
    engine.frequency.value=32;engine.connect(fan);engine.start()
    const inj=this.intake=a.createOscillator()
    const injectGain=a.createGain();injectGain.gain.value=.15
    inj.type='triangle';inj.frequency.value=80;inj.connect(injectGain).connect(fan);inj.start()
    const noise=a.createBufferSource()
    noise.buffer=buffer;noise.loop=true
    this.vacuum=a.createGain();this.vacuum.gain.value=.095
    noise.connect(this.vacuum).connect(fan)
    const tire=this.tire=a.createBiquadFilter()
    tire.type='bandpass';tire.frequency.value=465;tire.Q.value=.36
    this.hiss=a.createGain();this.hiss.gain.value=0
    noise.connect(tire).connect(this.hiss).connect(master)
    noise.start()
  }
  update(f:Frame|undefined,active:boolean,now:number){
    const a=this.ctx
    if(!a||now-this.last<26)return
    this.last=now
    const s=a.currentTime
    const set=(k:AudioParam,n:number,d=.051)=>k.setTargetAtTime(n,s,d)
    set(this.master.gain,preferences.sound?preferences.volume:0,.033)
    if(!f||!active||document.hidden){
      set(this.motor.gain,0);set(this.hiss.gain,0);return
    }
    const c=f.car
    const uneven=Math.sin(s*17.1)*.22+Math.sin(s*7.5)*.25+Math.cos(s*21.4)*c.lug*2.7
    const rpm=Math.max(16,c.rpm/30+uneven)
    const airflow=clamp(c.gas*.72+c.load*.52+.04)
    set(this.combustion.frequency,rpm,.033)
    set(this.intake.frequency,rpm*2.49,.037)
    set(this.fan.frequency,245+airflow*280+rpm*2.1)
    set(this.vacuum.gain,.071+.31*airflow)
    set(this.motor.gain,c.engine?.154+.183*airflow+clamp(c.rpm/6100)*.072:0,.063)
    set(this.hiss.gain,.12*clamp(Math.abs(c.v)/9)+.021*Math.abs(c.sliding))
    set(this.tire.frequency,275+24*Math.abs(c.v))
  }
  private voice(type:OscillatorType|'noise',hz:number,end:number,v:number,seconds:number,delay=0,pan=0,sustain=.008){
    const a=this.ctx!,s=a.currentTime+delay
    const gain=a.createGain(),stereo=a.createStereoPanner()
    stereo.pan.value=pan
    gain.connect(stereo).connect(this.master)
    gain.gain.setValueAtTime(.00005,s)
    gain.gain.exponentialRampToValueAtTime(v,s+.004)
    gain.gain.setValueAtTime(v,s+Math.min(sustain,seconds*.94))
    gain.gain.exponentialRampToValueAtTime(.00005,s+seconds)
    const osc=type==='noise'?a.createBufferSource():a.createOscillator()
    let freq:AudioParam
    if(osc instanceof OscillatorNode){
      osc.type=type==='noise'?'sawtooth':type;osc.connect(gain);freq=osc.frequency
    }else{
      const filter=a.createBiquadFilter()
      filter.type='bandpass';filter.Q.value=.89
      osc.buffer=this.noise;osc.loop=true;osc.connect(filter).connect(gain);freq=filter.frequency
    }
    freq.setValueAtTime(hz,s);freq.exponentialRampToValueAtTime(end,s+seconds)
    osc.start(s);osc.stop(s+seconds+.02)
  }
  play(k:string){
    if(!this.ctx||this.silent||!preferences.sound||document.hidden)return
    const v=this.voice.bind(this)
    const click=(amp:number,time=0,hz=848)=>{
      v('noise',2850,465,amp,.072,time,.43)
      v('triangle',hz,hz*.52,amp*.36,.084,time,.31)
    }
    const knock=(amp:number,time=0)=>{
      v('noise',446,111,amp,.267,time)
      v('sine',128,40,amp*.97,.28,time)
    }
    switch(k){
      case 'tap':click(.11,0,670);break
      case 'grip':v('noise',1030,420,.22,.12);break
      case 'shoe':knock(.117);break
      case 'rattle':click(.34,0,1430);break
      case 'handOn':case 'pawl':click(.32,0,1170);knock(.14,.04);break
      case 'handOff':click(.27);knock(.25,.032);break
      case 'gear':click(.37,0,579);click(.36,.051,297);knock(.183,.067);break
      case 'wall':case 'speed':click(.31,0,1490);knock(.22);break
      case 'grind':case 'needClutch':
        v('sawtooth',145,73,.16,.347,0,.1,.19)
        for(let j=0;j<8;j++)click(.154,j*.038,870+j*65)
        break
      case 'ignite':
        click(.264,0,462)
        v('noise',730,1680,.22,.49,0,0,.136)
        v('sawtooth',52,172,.107,.43,0,0,.19)
        knock(.226,.247);break
      case 'lug':knock(.132);break
      case 'stall':
        v('triangle',85,27,.35,.48,0,0,.173)
        knock(.334,.022);knock(.19,.23);knock(.13,.372);break
      case 'horn':case 'beep':{
        const back=k==='beep'
        const base=back?368:407
        for(const t of back?[0,.26]:[0]){
          const dt=back?.159:.41
          for(const h of [base,base*1.195]){
            v('sawtooth',h*1.005,h*.992,back?.058:.099,dt,t,back?.52:-.16,dt-.067)
            v('sine',h*2,h*1.992,back?.018:.044,dt,t,back?.46:-.16,dt-.05)
          }
        }
        break
      }
      case 'gate':v('noise',345,661,.16,.85,.34,.6,.69);click(.18,1.12);break
      case 'slip':case 'wheelSlip':v('noise',1930,461,.29,.31);break
      case 'cone':knock(.42);v('noise',3230,468,.34,.49);knock(.21,.24);break
      case 'bump':knock(.26);knock(.25,.3);break
      case 'barrier':case 'hit':knock(.62);v('noise',1815,115,.47,.68);click(.24,.1,310);break
      case 'pass':click(.29);v('noise',1522,941,.13,.45);knock(.16,.27);break
      default:return
    }
    this.log.push({kind:k,at:Math.round(performance.now())})
    if(this.log.length>30)this.log.shift()
  }
}
