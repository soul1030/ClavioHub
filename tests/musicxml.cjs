'use strict';

const assert = require('node:assert/strict');
const Hanon = require('../js/shared/hanon.js');
const HanonMusicXML = require('../js/shared/hanon-musicxml.js');
const Score = require('../js/shared/score.js');

// 全曲と表示区間のMusicXMLを、片手ずつ練習譜のイベントと突き合わせる。
function checkVoice(xml,events,staff,fingers) {
  const notes = [];
  let cursor = 0, onset;
  for (const [,tag,content] of xml.matchAll(/<(note|backup)>(.*?)<\/\1>/gs)) {
    const duration = Number(content.match(/<duration>(\d+)<\/duration>/)[1]);
    if (tag==='backup') {
      cursor -= duration;
      continue;
    }
    if (!content.includes('<chord/>')) {
      onset = cursor;
      cursor += duration;
    }
    notes.push({onset,content});
  }
  let i = 0;
  let time = 0;
  for (const event of events) {
    for (const [j,pitch] of (event.pitches.length ? event.pitches : [null]).entries()) {
      const {onset,content:note} = notes[i++];
      assert.equal(onset,time);
      assert.equal(note.includes('<chord/>'),j>0);
      assert.equal(Number(note.match(/<staff>(\d+)<\/staff>/)[1]),staff);
      assert.equal(Number(note.match(/<duration>(\d+)<\/duration>/)[1]),event.hold || event.end-event.start);
      assert.equal(note.includes('<rest/>'),pitch===null);
      if (pitch!==null) {
        const step = 'CDEFGAB'.indexOf(note.match(/<step>(.)<\/step>/)[1]);
        const octave = Number(note.match(/<octave>(\d+)<\/octave>/)[1]);
        assert.equal((octave-3)*7+step,pitch);
        assert.equal(Number(note.match(/<alter>(-?\d+)<\/alter>/)?.[1] || 0),event.alters?.[j] || 0);
      }
      const finger = note.match(/<fingering [^>]+>(\d)<\/fingering>/)?.[1];
      assert.equal(finger ? Number(finger) : undefined,fingers ? event.fingers?.[j] : undefined);
    }
    time += event.end-event.start;
  }
  assert.equal(cursor,time);
  assert.equal(i,notes.length);
}

let barsChecked = 0;
for (const song of Hanon) {
  const piece = HanonMusicXML(song);
  const parts = song.partsPerBar || 1;
  const ticks = song.beats*song.divisions;
  const meter = song.meter || [song.beats,4];
  const quarter = meter[1]===8 ? 4 : song.divisions;
  assert.equal(piece.ticksPerQuarter,quarter);
  assert.equal(piece.length,(song.bars.length-1)*ticks+song.bars.at(-1).right.at(-1).end);
  const xml = piece.excerpt();
  for (const [width,height] of [[300,450],[548,220],[824,290],[748,956],[1346,709]]) {
    for (const hand of ['right','left','both']) {
      for (const size of ['small','normal','large']) {
        const layout = Score.layout(width,height,hand,size,piece.bars.length,piece.fingerRows,piece);
        assert(layout.gap>0 && layout.slots>0 && layout.count>0);
        if (layout.count>1) assert.equal(layout.count%parts,0);
        for (const i of piece.bars.keys()) {
          const {starts} = Score.visible(layout,i,true);
          assert(starts.some(start=>i>=start && i<start+layout.count));
          const manual = Score.visible(layout,i,false);
          assert(manual.starts.includes(Math.floor(i/layout.count)*layout.count));
        }
      }
    }
  }
  assert(!/NaN|undefined/.test(xml));
  assert(xml.includes('<beats>'+meter[0]+'</beats><beat-type>'+meter[1]+'</beat-type>'));
  assert(xml.includes('<divisions>'+quarter+'</divisions>'));
  if (song.number===44) {
    assert.equal((xml.match(/<time-modification>/g)||[]).length,(song.bars.length-1)*24);
    assert.equal((xml.match(/<tuplet type="start"/g)||[]).length,(song.bars.length-1)*8);
  }
  if (song.number===58) assert(xml.includes('<voice>3</voice>') && xml.includes('<voice>4</voice>'));
  if ([31,32,33,35].includes(song.number)) assert(xml.includes('<type>half</type><dot/>'));
  const measures = [...xml.matchAll(/<measure number="(\d+)"[^>]*>([\s\S]*?)<\/measure>/g)];
  assert.equal(measures.length,song.bars.length/parts);
  let fifths;
  for (const [index,[,num,measure]] of measures.entries()) {
    const start = index*parts;
    const bars = song.bars.slice(start,start+parts);
    assert.equal(Number(num),index+1);
    fifths = measure.match(/<fifths>(-?\d+)<\/fifths>/)?.[1] ?? fifths;
    assert.equal(fifths,String(bars[0].fifths || 0));
    const length = (parts-1)*ticks+bars.at(-1).right.at(-1).end;
    const voices = measure.split('<backup><duration>'+length+'</duration></backup>');
    assert.equal(voices.length,2);
    checkVoice(voices[0],bars.flatMap(bar=>bar.right),1,true);
    checkVoice(voices[1],bars.flatMap(bar=>bar.left),2,true);
    barsChecked++;
  }
  for (const [i,bar] of piece.bars.entries()) {
    assert.equal(bar.number,Math.floor(i/parts)+1);
    assert.equal(bar.tick,i*ticks);
    const slice = piece.excerpt(i,i+1);
    const length = bar.right.at(-1).end;
    assert(slice.includes('<fifths>'+bar.fifths+'</fifths>'));
    assert(slice.includes('<backup><duration>'+length+'</duration></backup>'));
    assert.equal(slice.includes('implicit="yes"'),length<ticks*parts);
    for (const part of ['right','left']) {
      const single = piece.excerpt(i,i+1,part,false);
      assert(!single.includes('<fingering'));
      checkVoice(single,bar[part],1,false);
    }
  }
}
console.log('ハノン全60曲のMusicXML '+barsChecked+'小節、片手表示、声部、運指、音高、音価を確認しました。');