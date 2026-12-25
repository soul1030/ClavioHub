'use strict';
// YIN difference function over the most recent analysis window, sampled at ~12 kHz.
class PitchTracker {
  constructor(rate) {
    this.stride=Math.max(1,Math.floor(rate/12000));
    this.hz=rate/this.stride;
    this.maxLag=Math.ceil(this.hz/50);
    this.minLag=Math.floor(this.hz/2600);
    this.n=Math.ceil(this.hz*0.038);
    this.samples=new Float32Array(this.maxLag+this.n+1);
    this.size=2**Math.ceil(Math.log2(this.samples.length*this.stride));
    this.diff=new Float32Array(this.maxLag+1);
    this.threshold=0.002;
    this.reset();
  }
  // 同じ処理を通した音量で環境音と演奏を比較する。短い物音の影響は抑える。
  static noiseFloor(levels) {
    const sorted=levels.filter(Number.isFinite).sort((a,b)=>a-b);
    return sorted[Math.floor(sorted.length*.35)] || 0;
  }
  setSensitivity(percent,noise=0) {
    // 手動の50%は従来の下限。高感度でも環境音を超える余裕を残す。
    const sensitivity=Math.max(0,Math.min(100,percent));
    const manual=.002*10**((50-sensitivity)/50);
    const margin=1.5+(100-sensitivity)*.015;
    this.threshold=Math.max(manual,noise*margin);
    // 感度の変更だけで、鳴り続けている音を新たな打鍵として数えない。
    this.candidate=null;
  }
  reset(){ this.candidate=null;this.start=0;this.last=null;this.quiet=0;this.level=0; }
  measure(input) {
    const x=this.samples;
    let at=input.length-x.length*this.stride,energy=0;
    for(let i=0;i<x.length;i++){
      let v=0;
      for(let j=0;j<this.stride;j++)v+=input[at++];
      x[i]=v/this.stride;
      energy+=x[i]*x[i];
    }
    this.level=Math.sqrt(energy/x.length);
    return this.level;
  }
  extract(input) {
    if(this.measure(input)<this.threshold)return null;
    const x=this.samples, f=this.diff;
    const energy=this.level*this.level*x.length;
    let sum=0;
    f[0]=1;
    for(let tau=1;tau<=this.maxLag;tau++){
      let val=0;
      for(let i=0;i<this.n;i++){
        const delta=x[i]-x[i+tau];
        val+=delta*delta;
      }
      sum+=val;
      f[tau]=sum?val*tau/sum:1;
    }
    let p=this.minLag;
    while(p<this.maxLag-1 && f[p]>0.15)p++;
    if(p>=this.maxLag-1)return null;
    while(p<this.maxLag && f[p+1]<f[p])p++;
    if(p>=this.maxLag)return null;
    // Compare fractional periods, so integer rounding doesn't favor the octave below.
    const error=(period)=>{
      const k=Math.floor(period),r=period-k;
      let e=0;
      for(let i=0;i<this.n-2;i++){
        const j=i+k,a=x[j-1],b=x[j],c=x[j+1],d=x[j+2];
        const interp=b+.5*r*(c-a+r*(2*a-5*b+4*c-d+r*(3*(b-c)+d-a)));
        e+=(x[i]-interp)**2;
      }
      return e*x.length/(this.n*energy);
    };
    const minimum=(period)=>{
      for(const h of [.32,.16,.08,.04,.02]){
        const mid=error(period),lo=error(period-h),hi=error(period+h);
        if(lo<mid||hi<mid)period+=lo<hi?-h:h;
      }
      return period;
    };
    let refined=minimum(p);
    if(2*refined+2<this.maxLag){
      const residual=error(refined);
      if(residual>.015){
        const twice=minimum(2*refined);
        if(error(twice)<residual*.35)refined=twice;
      }
    }
    const midi=69+12*Math.log2(this.hz/refined/440);
    return Math.abs(midi-Math.round(midi))<.40?Math.round(midi):null;
  }
  listen(input,time) {
    const m=this.extract(input);
    if(m===null) {
      this.candidate=null;
      if(!this.quiet)this.quiet=time;
      if(time-this.quiet>110)this.last=null;
      return null;
    }
    this.quiet=0;
    if(this.candidate!==m){this.candidate=m;this.start=time;}
    if(time-this.start<85||m===this.last)return null;
    this.last=m;
    return m;
  }
}
if(typeof module!=='undefined')module.exports=PitchTracker;
