'use strict';

// 簡易譜はハ長調・4/4拍子。右手の C は C4、左手の C は C3。
// 1文字は四分音符、[音, 拍数] で長さを指定。- は休符、同時に弾く音は連記。
const Songs = (() => {
  function measure(notes) {
    let tick = 0;
    return Array.from(notes, item => {
      const [name, beats] = Array.isArray(item) ? item : [item, 1];
      const pitches = name === '-' ? [] : Array.from(name, c => 'CDEFGAB'.indexOf(c));
      const start = tick;
      tick += beats * 2;
      return {pitches, start, end:tick};
    });
  }

  // 運指例は [小節番号, その小節の何音目か, 指番号...]。両方の番号は1から数え、
  // 休符も1音分として扱う。和音は低い音から順に指を指定する。
  function song({id, title, bpm, collections}, melody, bass, hints = {}) {
    const bars = melody.map((notes, i) => ({
      right:measure(notes),
      left:measure(Array.from(bass[i], name => [name, 2]))
    }));
    const fingerRows = {right:0, left:0};
    for (const hand of ['right','left']) {
      for (const [bar, position, ...fingers] of hints[hand] || []) {
        bars[bar-1][hand][position-1].fingers = fingers;
        fingerRows[hand] = Math.max(fingerRows[hand], fingers.length);
      }
    }
    return {id, title, bpm, collections, bars, fingerRows};
  }

  return [
    song({id:'joy', title:'よろこびの歌', bpm:96, collections:['classical']}, [
      'EEFG', 'GFED', 'CCDE', [['E',1.5],['D',.5],['D',2]],
      'EEFG', 'GFED', 'CCDE', [['D',1.5],['C',.5],['C',2]]
    ], ['CG','CG','CG','CG', 'CG','CG','CG','GC'], {
      right:[[1,1,3], [1,4,5], [3,1,1], [5,1,3], [7,1,1], [8,1,2]],
      left:[[1,1,5], [1,2,1], [5,1,5], [8,1,1], [8,2,5]]
    })
  ];
})();
if (typeof module !== 'undefined') module.exports = Songs;
