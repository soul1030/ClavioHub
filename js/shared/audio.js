'use strict';
let audio,mutedUntil=0;
function context(){
  if(!audio||audio.state==='closed')audio=new (window.AudioContext||window.webkitAudioContext)();
  if(audio.state==='suspended'||audio.state==='interrupted')audio.resume().catch(()=>{});
  return audio;
}
function tone(m){
  mutedUntil=performance.now()+1050;
  document.dispatchEvent(new Event('claviohub:tone'));
  try{
    const ctx=context(), t=ctx.currentTime,f=440*2**((m-69)/12);
    [1,.42,.18,.09,.035,.015].forEach((level,i)=>{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.frequency.value=f*(i+1)*Math.sqrt(1+.00009*i*i);
      o.connect(g).connect(ctx.destination);
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(.19*level,t+.008);
      g.gain.exponentialRampToValueAtTime(.00001,t+.9/(1+i*.32));
      o.start(t);o.stop(t+.93);
    });
  }catch{notice('音を再生できません。ブラウザの音声設定をご確認ください。')}
}
window.addEventListener('pagehide',()=>{
  if(audio && audio.state!=='closed')audio.close().catch(()=>{});
  audio=null;
});
