'use strict';
const assert = require('node:assert/strict');
const Score = require('../js/shared/score.js');
const Songs = require('../js/shared/songs.js');
const Metronome = require('../js/shared/metronome.js');

const joy = Songs.find(song => song.id === 'joy');
assert.equal(joy.bars.length,8);
assert.equal(new Set(Songs.map(song => song.id)).size, Songs.length);
const devices = [[300,450],[370,790],[548,220],[824,289],[824,343],[748,965],[790,520],[1004,709],[1346,709]];
let cases = 0;
for (const song of Songs) {
  assert(typeof song.id === 'string' && song.id.trim());
  assert(song.collections.length > 0);
  assert.deepEqual(song.collections,['classical']);
  for (const bar of song.bars) {
    for (const notes of [bar.right,bar.left]) {
      let tick = 0;
      for (const note of notes) {
        assert.equal(note.start, tick);
        assert(note.pitches.every(n => n >= 0 && n <= 6));
        if (note.fingers) {
          assert(note.pitches.length > 0);
          assert.equal(note.fingers.length, note.pitches.length);
          assert(note.fingers.every(n => Number.isInteger(n) && n >= 1 && n <= 5));
          assert.equal(new Set(note.fingers).size, note.fingers.length);
        }
        assert([1,2,3,4,8].includes(note.end - note.start));
        tick = note.end;
      }
      assert.equal(tick, 8);
    }
  }

  const length = song.bars.length;
  for (const [width,height] of devices) for (const hand of ['right','left','both'])
  for (const fingers of [null,song.fingerRows]) for (const size of ['small','normal','large']) {
    const layout = Score.layout(width, height, hand, size, length, fingers);
    const normal = Score.layout(width, height, hand, 'normal', length, fingers);
    if (size === 'large') assert(layout.gap >= normal.gap);
    if (size === 'small') assert(layout.gap <= normal.gap);
    const {count,slots,split} = layout;
    assert.equal(split, width === 548 || width === 824);
    assert(slots >= 2 && layout.gap > 0);
    const seen = [];
    for (let first = 0; first < length; first += count*slots) {
      const manual = Score.visible(layout, first, false);
      for (const start of manual.starts) {
        const svg = Score.system(song, hand, start, layout);
        assert(!/NaN|Infinity|undefined/.test(svg));
        const [,w,h] = svg.match(/viewBox="0 0 ([0-9.]+) ([0-9.]+)"/);
        assert(+w * (split ? 2 : 1) <= width);
        assert(+h * (split ? 1 : slots) <= height);
        const bars = [...svg.matchAll(/data-measure="(\d+)"/g)].map(m => Number(m[1]));
        seen.push(...bars);
        const expected = bars.flatMap(i => {
          const bar = song.bars[i];
          return hand === 'both' ? [...bar.right, ...bar.left] : bar[hand];
        });
        assert.equal((svg.match(/data-start=/g) || []).length, expected.length);
        const labels = [...svg.matchAll(/class="finger" data-hand="(right|left)" x="([^"]+)" y="([^"]+)"[^>]*>([1-5])<\/text>/g)];
        assert.deepEqual(labels.map(m => +m[4]), fingers ? expected.flatMap(note => note.fingers || []) : []);
        for (const [,part,x,y] of labels) {
          assert(hand === 'both' || part === hand);
          assert(+x > 0 && +x < +w && +y > 19 && +y < +h);
        }
      }
    }
    assert.deepEqual(seen, Array.from({length},(_,i) => i));
    const preview = Score.system(song, hand, 0, layout, true);
    assert.equal(preview.includes('class="finger"'), Boolean(fingers));
    for (let bar = 0; bar < length; bar++) {
      const {starts} = Score.visible(layout, bar, true);
      const active = Math.floor(bar/count);
      assert.equal(new Set(starts).size, slots);
      assert.equal(starts[active % slots], active * count);
      if ((active+1)*count < length) {
        assert.equal(starts[(active+1) % slots], (active+1)*count);
      }
      if (bar) {
        const before = Score.visible(layout, bar-1, true).starts;
        starts.forEach((n,i) => {
          if (before[i] !== n) assert.equal(before[i]+count,bar);
        });
      }
    }
    cases++;
  }
}

// 弱起や抜粋の途中から描く場合も、曲頭からの経過時間を使う。
const excerpt = {beats:1,divisions:6,meter:[3,8],continues:true,bars:[
  {number:0,tick:0,right:[{pitches:[16],start:0,end:1},{pitches:[15],alters:[1],start:1,end:2}],
    left:[{pitches:[],start:0,end:2}]},
  {number:1,tick:2,right:[{pitches:[16],start:0,end:1},{pitches:[],start:1,end:2}],
    left:[{pitches:[],start:0,end:6,wholeRest:true}]}
]};
const pickup = Score.system(excerpt,'both',0,{width:520,gap:10,count:2});
assert.match(pickup,/>弱起</);
assert.match(pickup,/data-start="2" data-end="3"/);
assert.match(pickup,/data-start="2" data-end="8"/);
assert(!/NaN|Infinity|undefined/.test(pickup));

// 4拍の予備拍の後に8小節。最終小節の後に余分なクリックを予約しない。
const ctx = {currentTime:0};
const clock = new Metronome.Clock(ctx, Metronome.clean({bpm:100}), () => {});
const clicks = [];
clock.tick = (at, i) => clicks.push(i);
clock.endTime = clock.next + 36 * .6 - .001;
for (; ctx.currentTime < 23; ctx.currentTime += .02) clock.fill();
assert.deepEqual(clicks, Array.from({length:36},(_,i) => i % 4));
console.log(Songs.length + '曲の音価・両手と片手・譜めくり・クリック終了を確認しました。表示条件', cases, '通り');
