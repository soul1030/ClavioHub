const assert=require('node:assert/strict');
const M=require('../js/shared/music.js');
const VexReading=require('../js/shared/reading-vexflow.js');
const VF=require('../js/vendor/vexflow/vexflow-bravura.js');
const T=require('../js/shared/pitch-tracker.js');

// 同じ小さな音が、手動感度と周囲の音量に応じて判定対象になるかを確認。
for(const rate of [44100,48000,96000]){
  const tracker=new T(rate);
  const tone=amplitude=>Float32Array.from({length:tracker.size},(_,i)=>amplitude*Math.sin(i*2*Math.PI*440/rate));
  const soft=tone(.0016), loud=tone(.03);
  tracker.setSensitivity(50);
  assert.equal(tracker.threshold,.002);
  assert.equal(tracker.extract(soft),null);
  tracker.setSensitivity(70);
  assert.equal(tracker.extract(soft),69);
  const ambient=tracker.measure(tone(.001));
  const measured=T.noiseFloor([0,ambient,ambient,ambient,.075,.1]);
  assert.equal(measured,ambient);
  tracker.setSensitivity(70,measured);
  assert.equal(tracker.extract(soft),null);
  assert.equal(tracker.extract(loud),69);
  tracker.setSensitivity(100,measured);
  assert.equal(tracker.extract(soft),69);
  assert.equal(tracker.extract(tone(.001)),null);
  tracker.setSensitivity(100,0);
  assert.equal(tracker.extract(tone(0)),null);
  assert.equal(tracker.listen(soft,100),null);
  assert.equal(tracker.listen(soft,200),69);
  tracker.setSensitivity(90);
  assert.equal(tracker.listen(soft,300),null);
  assert.equal(tracker.listen(soft,400),null);
}
console.log('マイク感度と環境音の判定テストに合格しました。');
const profiles=[[1],[1,.47,.23,.15,.08],[.15,1,.19,.12],[.1,1,.05,.04]];
let errors=[],total=0,questions=0;
for(const rate of [44100,48000,96000]){
  const det=new T(rate);
  for(let m=35;m<=85;m++)for(let i=0;i<profiles.length;i++){
    const f=440*Math.pow(2,(m-69)/12);
    const wave=Float32Array.from({length:det.size},(_,j)=>{
      const t=j/rate;
      return .10*Math.exp(-2*t)*profiles[i].reduce((v,a,k)=>v+a*Math.cos(2*Math.PI*f*(k+1)*Math.sqrt(1+.000085*k*k)*t),0);
    });
    const found=det.extract(wave);
    if(found!==m)errors.push([rate,m,i,found]);
    total++;
    if(m===60&&i===1){
      det.reset();
      assert.equal(det.listen(wave,1),null);assert.equal(det.listen(wave,95),60);assert.equal(det.listen(wave,300),null);
      const quiet=new Float32Array(det.size);
      assert.equal(det.listen(quiet,330),null);assert.equal(det.listen(quiet,510),null);
      assert.equal(det.listen(wave,540),null);assert.equal(det.listen(wave,640),60);
    }
  }
}
console.log('Synthesized pitches',total,'errors',errors.length,errors.slice(0,12));
assert.equal(M.natural(28),60);assert.equal(M.natural(22),50);
assert.equal(M.alteration(31,1),1);assert.equal(M.alteration(34,-1),-1);
assert.equal(M.alteration(28,1),0);
// 同じ鍵盤でも綴りを保ち、調号・小節内の直前の変化を重ねて表示しない。
assert.deepEqual(VexReading.spelling({d:28,a:1,explicit:true}),{key:'c#/4',accidental:'#'});
assert.deepEqual(VexReading.spelling({d:29,a:-1,explicit:true}),{key:'db/4',accidental:'b'});
assert.deepEqual(VexReading.spelling({d:31,a:1,explicit:false}),{key:'f#/4',accidental:null});
assert.deepEqual(VexReading.spelling({d:31,a:0,explicit:true}),{key:'f/4',accidental:'n'});
for (const clef of ['treble','bass']) {
  const [lo,hi]=M.ranges[clef][2];
  for(let d=lo;d<=hi;d++) for(const a of [-1,0,1]) {
    const {key}=VexReading.spelling({d,a,explicit:true});
    const pitch=VF.keyProperties(key,clef);
    // VexFlowのintValueはMIDI番号と基準が異なる。音高クラスと五線位置を別々に確認する。
    assert.equal(pitch.intValue%12,(M.natural(d)+a)%12);
    assert.equal(pitch.line,3+(d-(clef==='treble'?34:22))/2);
  }
}
for(const clef of ['treble','bass','both']) for(let key=-7;key<=7;key++)for(let range=0;range<=2;range++)for(const acc of ['off','always','mix']){
  let prev;
  for(let j=0;j<50;j++){
    const q=M.draw({range,acc,clef,key},prev);
    assert.notEqual(q.midi,prev);
    assert(q.midi>=35 && q.midi<=85);
    const [lo,hi]=M.ranges[q.clef][range];
    assert(q.d>=lo && q.d<=hi);
    assert(q.midi>=M.natural(lo-1)&&q.midi<=M.natural(hi+1));
    assert.equal(q.midi,M.natural(q.d)+q.a);
    assert.equal(q.explicit,q.a!==M.alteration(q.d,key));
    if(acc!=='mix')assert.equal(q.explicit,acc==='always');
    assert(!/undefined|NaN/.test(M.score(q,420)));
    questions++;prev=q.midi;
  }
}
console.log('Valid randomized questions',questions);
assert.equal(errors.length,0);
