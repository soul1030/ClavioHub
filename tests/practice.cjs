'use strict';
const assert=require('node:assert/strict');
const Music=require('../js/shared/music.js');
const Tempo=require('../js/shared/metronome.js');
const Tracker=require('../js/shared/pitch-tracker.js');
let phrases=0;
for (const clef of ['treble','bass','both']) for (const key of [...Array.from({length:15},(_,i)=>i-7),'mixed'])
for (const acc of ['off','mix','always']) for (const range of ['0','1','2']) for (const n of [4,8]) {
  const cfg={clef,key,acc,range};
  for(let sample=0;sample<10;sample++) {
    const notes=Music.phrase(cfg,n,60);
    assert.equal(notes.length,n);
    assert.deepEqual(Music.restore(notes,cfg,n),notes);
    let prev=60;
    const marks=new Map();
    for(const [i,q] of notes.entries()) {
      if(i%4===0) marks.clear();
      assert.equal(q.clef,notes[0].clef);
      assert.equal(q.k,notes[0].k);
      const onset=marks.get(q.d)??Music.alteration(q.d,q.k);
      assert.equal(q.explicit,q.a!==onset);
      if (acc==='always') assert(q.explicit);
      if (acc==='off') assert(!q.explicit);
      marks.set(q.d,q.a);
      assert.equal(q.midi,Music.natural(q.d)+q.a);
      assert.notEqual(q.midi,prev);
      prev=q.midi;
    }
    for (const width of [280,940]) {
      const result=Music.phraseLayout(notes,width);
      assert.equal(result.split,n===8&&width===280);
      assert.equal(result.columns,result.split?4:n);
      assert.equal(result.height,result.split?520:260);
      assert(result.step>=88);
      assert.equal(result.width,result.prefix+result.columns*result.step+32);
    }
    phrases++;
  }
}
// The same written F stays natural until the next bar in G major.
const written=[[31,0],[33,0],[31,0],[32,0],[31,1],[33,0],[31,0],[32,0]]
  .map(([d,a])=>({d,a,clef:'treble',k:1}));
const rebuilt=Music.restore(written,{key:1,range:1,clef:'treble',acc:'mix'},8);
assert.deepEqual(rebuilt.map(n=>n.explicit),[true,false,false,false,false,false,true,false]);
assert.deepEqual(rebuilt.map(n=>n.midi),[65,69,65,67,66,69,65,67]);
assert.equal(Music.restore([null],{clef:'both'},1),null);
console.log('Phrase generation, bar accidentals and layout at 2 widths passed:',phrases);

const tap=Tempo.tapTempo();
assert.equal(tap(0),null);
assert.equal(tap(500),120);
assert.equal(tap(1000),120);
assert.equal(tap(4000),null);
assert.equal(tap(4750),80);
assert.equal(Tempo.clean({bpm:0}).bpm,30);
assert.equal(Tempo.clean({bpm:999}).bpm,240);
assert.equal(Tempo.clean({meter:'invalid'}).meter,'4/4');
let total=0;
for(const meter of Tempo.meters) for(const bpm of [30, 60, 83, 120, 179, 240]) {
  const cfg=Tempo.clean({meter,bpm});
  const ctx={currentTime:0};
  const times=[];
  const clock=new Tempo.Clock(ctx,cfg,()=>{});
  clock.tick=(at,i)=>times.push([at,i,Tempo.strength(i,cfg)]);
  const per=meter==='6/8'?20/bpm:60/bpm;
  for(let i=0;ctx.currentTime<90;i++) {
    clock.fill();
    ctx.currentTime += [.013,.019,.027,.034][i%4];
  }
  for(const [j,[when,i,accent]] of times.entries()){
    assert(Math.abs(when-(.035+per*j))<1e-8);
    assert.equal(i,j%Number(meter[0]));
    assert.equal(accent,i===0?2:meter==='6/8'&&i===3?1:0);
    total++;
  }
  ctx.currentTime+=4.6;
  const already=times.length;
  clock.fill();
  assert(times.slice(already).every(([at])=>at>=ctx.currentTime));
}
const quiet={currentTime:0};
const visual=new Tempo.Clock(quiet,Tempo.clean({volume:0,bpm:60}),()=>{});
visual.fill();
assert.equal(visual.notes.size,0);
assert.equal(visual.queue.length,1);
quiet.currentTime=.535;
visual.change(Tempo.clean({volume:0,bpm:120}));
assert(Math.abs(visual.next-.785)<1e-9);
visual.stop();
assert.equal(visual.queue.length,0);
console.log('Metronome onsets at 4 meters / 6 tempos, tap input, silent mode and tempo changes passed:',total);

// Feed the pitch tracker the synthesized clicks alone, without an instrument.
for(const rate of [44100,48000]) for(const meter of Tempo.meters) for(const bpm of [60,120,240]){
  const tr=new Tracker(rate);
  const cfg=Tempo.clean({meter,bpm});
  const dt=Tempo.beatLength(cfg);
  const s=new Float32Array(tr.size);
  for(let ms=30;ms<=3000;ms+=30){
    for(let i=0;i<s.length;i++){
      const t=ms/1000-(s.length-i)/rate;
      const k=Math.floor(t/dt), u=t-k*dt;
      if(t<0||u>.034){s[i]=0;continue;}
      const a=Tempo.strength(k%Number(meter[0]),cfg);
      const peak=[.19,.26,.34][a];
      const gain=u<.0015 ? peak*u/.0015 : peak*(.00001/peak)**((u-.0015)/.0325);
      s[i]=Math.sin(u*2*Math.PI*[850,1160,1550][a])*gain;
    }
    assert.equal(tr.listen(s,ms),null,'click wrongly counted at '+[rate,meter,bpm,ms]);
  }
}
console.log('Synthesized click isolation in a clean signal passed.');
