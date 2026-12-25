'use strict';
const assert = require('node:assert/strict');
const Hanon = require('../js/shared/hanon.js');
const Score = require('../js/shared/score.js');
const Notation = require('../js/shared/notation.js');

assert.equal(Hanon.length,60);
assert.equal(new Set(Hanon.map(song => song.id)).size,60);
assert.equal(new Set(Hanon.map(song =>
  JSON.stringify(song.bars.map(bar => bar.right.map(note => note.pitches))))).size,60);
const pitches = notes => notes.map(note => note.pitches[0]);
assert.deepEqual(pitches(Hanon[0].bars[0].right),[0,2,3,4,5,4,3,2]);
assert.deepEqual(pitches(Hanon[0].bars[14].left),[11,9,8,7,6,7,8,9]);
assert.deepEqual(pitches(Hanon[11].bars.at(-2).right),[0,4,2,3,4,3,2,3]);
assert.deepEqual(Hanon[19].bars.at(-1).right[0].pitches,[2,7]);
assert.deepEqual(pitches(Hanon[30].bars[0].right),[2,9,8,9,7,9,6,9,5,9,4,9]);
assert.deepEqual(pitches(Hanon[30].bars[0].left),[-7,0,-1,0,-2,0,-3,0,-4,0,-5,0]);
assert.deepEqual(Hanon[31].meter,[6,8]);
assert.equal(Hanon[38].sections.length,36);
const fm = Hanon[38].bars[Hanon[38].sections[13].start];
assert.equal(fm.fifths,-4);
const plan = Notation.plan(fm,Hanon[38]);
assert.deepEqual(fm.right.flatMap(note=>plan.symbols.get(note)),[{pitch:9,alter:0}]);
assert.equal(Hanon[43].divisions,3);
assert.equal(Hanon[57].bars[0].right[0].hold,4);
assert.equal(Hanon[59].partsPerBar*Hanon[59].beats*Hanon[59].divisions,32);
for (const n of [41,53,56,57]) assert.equal(Hanon[n-1].sections.length,24);
const midi = note => note.pitches.map((p,j)=>48+12*Math.floor(p/7)+
  [0,2,4,5,7,9,11][(p%7+7)%7]+(note.alters?.[j]||0));
assert.deepEqual(Hanon[39].bars[0].right.flatMap(midi),Array.from({length:12},(_,i)=>48+i));
assert.deepEqual(Hanon[52].bars[0].right.map(n=>midi(n)[0]),[60,62,64,65,67,69,71,72]);
for (const {start,label} of Hanon[38].sections) {
  const notes = Hanon[38].bars.slice(start,start+7).flatMap(bar=>bar.right.flatMap(midi));
  assert.equal(notes[28]-notes[0],48,label);
  assert(notes.slice(1,29).every((v,i)=>v>notes[i]),label);
  assert(notes.slice(29).every((v,i)=>v<notes[i+28]),label);
  assert.equal(notes[6]-notes[0],11,label);
  assert.equal(notes[50]-notes[0],label.includes('旋律') ? 10 : 11,label);
}

let layouts = 0;
for (const [i,song] of Hanon.entries()) {
  assert.equal(song.number,i+1);
  if (i >= 30) {
    for (const [k,section] of song.sections.entries()) {
      assert.equal(song.bars[section.start].label,section.label);
      assert.equal(section.start%(song.partsPerBar||1),0);
      if (k) assert(section.start>song.sections[k-1].start);
    }
    for (const [index,bar] of song.bars.entries()) {
      for (const r of bar.right) {
        const l = bar.left.find(n=>n.start===r.start);
        if (l) assert(!midi(l).some(p=>midi(r).includes(p)),song.title+' 同じ鍵盤の重複 '+index);
      }
      for (const part of ['right','left']) {
        let tick = 0;
        for (const note of bar[part]) {
          assert.equal(note.start,tick);
          assert(Number.isInteger(note.end) && note.end>tick);
          tick = note.end;
          const keys = midi(note);
          assert(keys.every((n,j)=>n>=21 && n<=108 && (!j || n>keys[j-1])),song.title+' '+index);
          if (note.fingers) {
            assert.equal(note.fingers.length,keys.length);
            assert(note.fingers.every(n=>Number.isInteger(n) && n>=1 && n<=5));
            assert.equal(new Set(note.fingers).size,note.fingers.length);
          }
        }
        assert.equal(tick,song.beats*song.divisions);
      }
      const layout=Score.layout(380,720,'both','normal',song.bars.length,null,song);
      const svg=Score.system(song,'both',index,{...layout,count:1});
      assert(!/NaN|Infinity|undefined|class="finger"/.test(svg),song.title+' '+index);
      assert.equal((svg.match(/data-start=/g)||[]).length,bar.left.length+bar.right.length);
    }
  } else {
    assert.equal(song.beats, i<20 ? 2 : 4);
    assert.equal(song.divisions,4);
    assert(song.bars.length >= 28);
  }
  const length = song.bars.length;
  if (i<30) for (const bar of song.bars.slice(0,-1)) {
    assert.equal(bar.right.length,song.beats*4);
    assert.equal(bar.left.length,bar.right.length);
    for (let k=0; k<bar.right.length; k++) {
      assert.equal(bar.right[k].pitches[0]-bar.left[k].pitches[0],7);
      for (const part of ['left','right']) {
        const note = bar[part][k];
        assert.equal(note.start,k);
        assert.equal(note.end,k+1);
        assert([1,2,3,4,5].includes(note.fingers[0]));
        if (k) {
          const prev=bar[part][k-1];
          const move=(note.pitches[0]-prev.pitches[0])*(note.fingers[0]-prev.fingers[0]);
          assert(part==='left' ? move<0 : move>0, song.title+' '+part+' '+k);
        }
      }
    }
  }
  for(const [w,h] of [[300,450],[548,220],[824,290],[748,956],[1346,709]]) {
    for(const hand of ['right','left','both']) for(const size of ['small','normal','large']) {
      const layout=Score.layout(w,h,hand,size,length,song.fingerRows,song);
      const seen=[];
      for(let index=0;index<length;index++) {
        const active=Score.visible(layout,index,true);
        assert(active.starts.some(start=>start<=index && start+layout.count>index));
        if(index%active.pageSize===0) {
          for(const start of Score.visible(layout,index,false).starts) {
            for(let j=start;j<Math.min(length,start+layout.count);j++)seen.push(j);
          }
        }
      }
      assert.deepEqual(seen,song.bars.map((_,k)=>k));
      for(const start of [0,Math.min(14,Math.floor(length/2)),length-1]) {
        const svg=Score.system(song,hand,start,layout);
        assert(!/NaN|undefined|Infinity/.test(svg));
        const height=Number(svg.match(/viewBox="0 0 [\d.]+ (\d+)"/)[1]);
        assert(height*(layout.split?1:layout.slots)<=h);
        const notes=song.bars.slice(start,start+layout.count).flatMap(bar=>
          hand==='both' ? [...bar.right,...bar.left] : bar[hand]);
        assert.equal((svg.match(/data-start=/g)||[]).length,notes.length);
        assert.equal((svg.match(/class="finger"/g)||[]).length,notes.flatMap(n=>n.fingers||[]).length);
      }
      layouts++;
    }
  }
}
console.log('ハノン全60番、練習譜の表示'+layouts+'通りを確認しました。');
