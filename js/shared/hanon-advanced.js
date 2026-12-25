'use strict';

// G. Schirmer 版を基にした練習譜。音高は C3 = 0 の全音階上の位置。
// 変化量は半音単位で保持し、同じ鍵盤でも嬰音と変音を区別する。
const HanonAdvanced = (() => {
  const seq = (n, fn) => Array.from({length:n}, (_,i) => fn(i));
  const mod = (n, m) => ((n % m) + m) % m;
  const repeat = (n, values) => seq(n, () => values).flat();
  const steps = (root, pattern, dir = 1) => Array.from(pattern, p => root + dir * Number(p));
  const oct = p => [p, p+7];
  const transpose = (tone, by) => Array.isArray(tone) ? tone.map(p => transpose(p, by))
    : typeof tone === 'number' ? tone + by : {...tone,p:tone.p + by};

  // 1小節の両パートを独立して組み、同時に鳴る音だけを配列で渡す。
  // 空の和音は休符。長さの指定がない場合は小節を等分する。
  function piece(beats, divisions = 4, meter = [beats,4]) {
    const bars = [], sections = [];
    let fifths = 0;
    const ticks = beats * divisions;
    const fingerRows = {right:0,left:0};
    function part(side, values, digits, durations) {
      let time = 0;
      return values.map((value, i) => {
        const chord = Array.isArray(value) ? value : [value];
        const pitches = chord.map(t => t.p ?? t);
        const alters = chord.map(t => t.a || 0);
        const start = time;
        time += durations ? durations[i] : ticks / values.length;
        const event = {pitches,start,end:time};
        if (alters.some(Boolean)) event.alters = alters;
        if (digits?.[i]) {
          event.fingers = Array.from(String(digits[i]), Number);
          fingerRows[side] = Math.max(fingerRows[side],event.fingers.length);
        }
        return event;
      });
    }
    function add(r, l = transpose(r,-7), rf, lf, lengths, leftLengths = lengths) {
      bars.push({fifths,right:part('right',r,rf,lengths),left:part('left',l,lf,leftLengths)});
    }
    function section(label,key) {
      const index = key ? Math.floor(keys.indexOf(key)/2) : 0;
      fifths = index>6 ? 12-index : -index;
      sections.push({label, start:bars.length});
    }
    function finish() {
      for (const {label,start} of sections) bars[start].label = label;
      return {bars, sections, beats, divisions, meter, fingerRows};
    }
    return {add,section,finish};
  }

  function extensions() {
    const {add,finish} = piece(3);
    const narrow = [0,7,6,7,5,7,4,7,3,7,2,7];
    for (let i=0;i<14;i++) add(steps(i+2,narrow),steps(i-7,narrow),'154535251515','512131415151');
    add([16],[7]);
    for (let i=0;i<14;i++) add(steps(23-i,narrow,-1),steps(14-i,narrow,-1),'512131415151','154535251515');
    add([4,[]],[[-7,0,2],[]],null,null,[8,4]);
    return finish();
  }

  function thumb(n) {
    const compound = n <= 33;
    const {add,finish} = compound ? piece(2,6,[6,8]) : piece(n === 35 ? 3 : 2);
    if (n === 32) {
      const f = '121212121212';
      add(repeat(3,[0,1,0,-1]),undefined,f,f);
      for (let i=0;i<24;i+=4) add(steps(i,'012321234543'),undefined,f,f);
      for (let i=22;i>=6;i-=4) {
        const tail = i===6 ? [-4,-5] : [-2,-3];
        add(steps(i,[0,-1,0,1,0,-1,-2,-3,-2,-3,...tail]),undefined,f,f);
      }
    } else if (n === 33) {
      const rf = '123132123132', lf = '132123132123';
      add(steps(0,'012321012321'),undefined,rf,lf);
      for (let i=0;i<24;i+=2) add(steps(i,'012321123432'),undefined,rf,lf);
      for (let i=24;i>=4;i-=2) add(steps(i,'012321123432',-1),undefined,lf,rf);
    } else if (n === 36) {
      const a = '14321432', b = '12341234';
      add([0,1,0,-1,0,2,1,0],undefined,a,b);
      for (let i=1;i<=13;i+=2) add(steps(i,'02101321'),undefined,a,b);
      add(steps(15,[0,2,1,0,-1,1,0,-1]),undefined,a,b);
      for (let i=14;i>=2;i-=2) add(steps(i,[0,-2,-1,0,-1,-3,-2,-1]),undefined,b,a);
    } else {
      const [pattern,r,l] = n === 34
        ? ['01234321','12341432','14321234']
        : ['010123454321','121234515432','151543212345'];
      for (let i=0;i<15;i++) add(steps(i,pattern),undefined,r,l);
      for (let i=0;i<14;i++) {
        if (n === 34) add(steps(14-i,'01233210'),undefined,r,l);
        else add(steps(18-i,pattern,-1),undefined,l,r);
      }
    }
    add([0]);
    return finish();
  }

  function heldThumb() {
    const {add,section,finish} = piece(4);
    // 原譜の指示通り、押さえておく鍵は打鍵に数えない。
    section('親指の練習');
    for (const [pattern, rhythm] of [
      ['0101','4444'],['2121','4444'],['011011','422422'],['211211','422422'],
      ['00110011','22222222'],['22112211','22222222'],['22110011','22222222'],
      ['21012101','22222222'],['211211','422422'],['0101','4444'],['00','88'],['0',[16]]
    ]) {
      add(steps(14,pattern,2),steps(0,pattern,2),'1'.repeat(8),'1'.repeat(8),Array.from(rhythm,Number));
    }
    return {...finish(),hint:'右手はレ・ファ・ラ（D5・F5・A5）、左手はシ・レ・ファ（B2・D3・F3）を音を出さずに押さえ、親指で譜面の音を弾きます。'};
  }

  function preparation() {
    const {add,section,finish} = piece(2);
    for (const contrary of [false,true]) {
      section(contrary ? '反行' : '並行');
      for (const dir of [1,-1]) {
        const r = dir === 1 ? '12312345' : '54321321';
        const l = dir === 1 ? '54321321' : '12312345';
        for (let i=0;i<15;i++) {
          const notes = steps(dir === 1 ? i : 21-i,'01234567',dir);
          if (contrary) add(notes.map(p=>7+p),seq(8,j=>dir===1 ? i-j : 7-i+j),r,r);
          else add(notes,undefined,r,l);
        }
        const p = dir === 1 ? 15 : 6;
        if (contrary) add([7+p],[dir===1 ? 15 : -8]);
        else add([p]);
      }
    }
    return finish();
  }

  const natural = [0,2,4,5,7,9,11];
  const semitone = p => 12*Math.floor(p/7)+natural[mod(p,7)];
  function chromaticTone(value, flat = false) {
    const index = natural.findIndex(t => t >= mod(value,12));
    const p = 7*Math.floor(value/12) + (natural[index] === mod(value,12) || flat ? index : index-1);
    return {p,a:value-semitone(p)};
  }
  // 調名、主音の位置、主音の変化量、右手・左手の上行運指（1オクターブ）。
  const keys = [
    ['C',0,0,'1231234','5432132'],['Am',-2,0,'1231234','5432132'],
    ['F',3,0,'1234123','5432132'],['Dm',1,0,'1231234','5432132'],
    ['B♭',-1,-1,'2123123','3214321'],['Gm',4,0,'1231234','5432132'],
    ['E♭',2,-1,'3123412','3214321'],['Cm',0,0,'1231234','5432132'],
    ['A♭',-2,-1,'3412312','3214321'],['Fm',3,0,'1234123','5432132'],
    ['D♭',1,-1,'2312341','3214321'],['B♭m',-1,-1,'2123123','3214321'],
    ['G♭',4,-1,'2341231','4321321'],['E♭m',2,-1,'3123412','3214321'],
    ['B',-1,0,'1231234','4321432'],['G♯m',-3,1,'3412312','3214321'],
    ['E',2,0,'1231234','5432132'],['C♯m',0,1,'3412312','3214321'],
    ['A',-2,0,'1231234','5432132'],['F♯m',3,1,'3412312','4321321'],
    ['D',1,0,'1231234','5432132'],['Bm',-1,0,'1231234','4321432'],
    ['G',4,0,'1231234','5432132'],['Em',2,0,'1231234','5432132']
  ];
  function scale(key, kind = '') {
    const [name,root,alter] = key;
    const intervals = name.endsWith('m') ? [0,2,3,5,7,8,10] : natural;
    return i => {
      const degree = mod(i,7);
      const raised = name.endsWith('m') && ((kind === 'harmonic' && degree === 6) || (kind === 'melodic' && degree >= 5));
      const target = semitone(root)+alter+12*Math.floor(i/7)+intervals[degree]+Number(raised);
      return {p:root+i,a:target-semitone(root+i)};
    };
  }
  function scaleFinger(key,i,left) {
    const f = key[left ? 4 : 3];
    if (!left && i===28 && f[0]==='1') return '5';
    if (left && i && f[0]==='5' && i%7===0) return '1';
    return f[mod(i,7)];
  }

  function scales() {
    const {add,section,finish} = piece(2);
    for (const key of keys) {
      const minor = key[0].endsWith('m');
      for (const form of (minor ? ['harmonic','melodic'] : ['major'])) {
        section(key[0] + ({major:' 長調',harmonic:' 和声的短音階',melodic:' 旋律的短音階'}[form]),key);
        const up = scale(key,form), down = form === 'melodic' ? scale(key) : up;
        for (let b=0;b<7;b++) {
          const degrees = seq(8,j=>28-Math.abs(28-8*b-j));
          add(degrees.map((i,j)=>(8*b+j<28 ? up : down)(i)),undefined,
            degrees.map(i=>scaleFinger(key,i,false)),degrees.map(i=>scaleFinger(key,i,true)));
        }
        const bass = i=>[down(i-7),down(i)];
        const tonic = [4,7,9,11].map(down);
        const dominant = scale(key,'harmonic');
        const low = semitone(key[1])+key[2]-24;
        add([down(0),[4,7,9].map(down)],[low < -27 ? down(-7) : bass(-7),bass(0)]);
        add([[5,7,10].map(down),[4,6,8,10].map(dominant)],[bass(3),bass(-3)]);
        add([tonic],[bass(0)]);
      }
    }
    return finish();
  }

  function chromaticScales() {
    const {add,section,finish} = piece(3);
    // 短3度と長6度は同じ音程の転回。反行では中間で両手の向きが入れ替わる。
    for (const [label,r,l,span,opposite,alternate] of [
      ['オクターブ',0,-12,48],['短3度',3,0,48],['長6度',0,-9,48],['短6度',0,-8,48],
      ['反行・オクターブ',36,-24,24,true],['反行・短3度',39,-24,24,true],
      ['反行・長3度',40,-24,24,true],['別の運指',12,0,24,false,true]
    ]) {
      section(label);
      function run(start,dir,b) {
        const notes = [], digits = [];
        for (let j=0;j<12;j++) {
          const t = b*12+j;
          const value = start+dir*(span-Math.abs(t-span));
          const pitch = chromaticTone(value,(t<span ? dir : -dir)<0);
          const pc = mod(value,12);
          const finger = alternate ? (start===r ? '131341313134' : '431313431313')[pc]
            : pitch.a ? 3 : (start===r ? [0,5] : [4,11]).includes(pc) ? 2 : 1;
          notes.push(pitch);
          digits.push(finger);
        }
        return [notes,digits];
      }
      for (let b=0;b<span/6;b++) {
        const [right,rf] = run(r,opposite ? -1 : 1,b);
        const [left,lf] = run(l,1,b);
        add(right,left,rf,lf);
      }
      add([chromaticTone(r,true),[]],[chromaticTone(l,true),[]],null,null,[8,4]);
    }
    return finish();
  }

  function arpeggios() {
    const {add,section,finish} = piece(3);
    for (const key of keys) {
      section(key[0],key);
      const tone = scale(key);
      const chord = i => tone(7*Math.floor(i/3)+[0,2,4][i%3]);
      const sharpRoot = !!key[2];
      const r = sharpRoot ? '412' : '123';
      const l = sharpRoot ? '321' : '142';
      for (const dir of [1,-1]) {
        const indices = seq(12,j=>dir===1 ? j : 12-j);
        add(indices.map(chord),undefined,indices.map(i=>i===12 && !sharpRoot ? 5 : r[i%3]),
          indices.map(i=>i===0 && !sharpRoot ? 5 : l[i%3]));
      }
      add([tone(0),[]],undefined,null,null,[8,4]);
    }
    return finish();
  }

  function sevenths(diminished) {
    const {add,section,finish} = piece(2);
    const roots = natural;
    for (const root of roots) {
      section('C D E F G A B'.split(' ')[natural.indexOf(root)]+(diminished ? 'dim7' : '7'));
      const chord = i => chromaticTone(root+12*Math.floor(i/4)+(diminished ? [0,3,6,9] : [0,4,7,10])[i%4],
        i%4===3 || (diminished && i%4===1));
      add([0,1,2,3,4,3,2,1].map(chord),undefined,'12345432','54321234');
      add(seq(8,chord),undefined,'12341234','54321432');
      add([8,9,10,11,12,11,10,9].map(chord),undefined,'12345432','14321234');
      add([8,7,6,5,4,3,2,1].map(chord),undefined,'14321432','14321432');
    }
    if (!diminished) {
      section('終止');
      add(steps(7,'01234567'),transpose(steps(7,'01234567'),-14),'12312341','54321321');
      add(steps(16,'01234567',-1),transpose(steps(16,'01234567',-1),-14),'54321321','12312345');
      add(steps(8,'01234321'),transpose(steps(8,'01234321'),-14),'12345432','54321234');
      add(steps(0,'65432345'),undefined,'43212123','23454543');
    }
    add(diminished ? [5] : [[2,4,7]],diminished ? [-2] : [[-7,0]]);
    return finish();
  }

  function repeated(n) {
    const triplets = n === 44;
    const count = triplets ? 3 : 4;
    const f = (triplets ? '321' : '4321').repeat(4);
    const {add,section,finish} = piece(4,count);
    const group = values => add(values.flatMap(p=>Array(count).fill(p)),undefined,f,f);
    section('同音連打');
    for (let j=0;j<4;j++) group([0,0,0,0]);
    if (triplets) {
      section('音階');
      for (let i=0;i<24;i+=4) group(steps(i,'0123'));
      for (let i=24;i>0;i-=4) group(steps(i,'0123',-1));
      section('分散音型');
      for (let i=0;i<14;i++) group(steps(i,'0253'));
      for (const i of [14,11,9,7,5,3]) group(steps(i,'0020'));
      group([1,1,-1,-1]);
    } else {
      section('上行');
      for (let i=0;i<20;i+=2) group(steps(i,'0011'));
      section('下行');
      for (let i=19;i>0;i-=2) group(steps(i,[0,3,2,-1]));
    }
    add([0]);
    return finish();
  }

  function pairs() {
    const {add,section,finish} = piece(4);
    for (const digits of ['12','23','34','45','13','24']) {
      section('指 ' + digits[0] + '・' + digits[1]);
      const reverse = digits[1]+digits[0];
      for (let i=0;i<4;i++) {
        const notes = seq(16,j=>7+Math.ceil((i<2 ? i*16+j : 63-i*16-j)/2));
        add(notes,undefined,(i<2 ? digits : reverse).repeat(8),(i<2 ? reverse : digits).repeat(8));
      }
    }
    add([7]);
    return finish();
  }

  function trills() {
    const {add,section,finish} = piece(4);
    const reflect = digits => Array.from(digits,d=>6-d);
    const trill = (p, digits, next = digits) => {
      const rf = digits.repeat(4)+next.repeat(4);
      add(repeat(8,digits[0]<digits[1] ? [p,p+1] : [p+1,p]),undefined,rf,reflect(rf));
    };
    const pairs = ['12','32','34','54','34','32'];
    section('準備');
    pairs.forEach((digits,i)=>trill([0,1,2,3,2,1][i],digits));
    section('上行');
    for (let p=0;p<21;p++) trill(p,pairs[p%4],p%4===3 ? '21' : pairs[p%4]);
    section('下行');
    for (let p=20;p>=0;p--) trill(p,['21','23','43','45'][p%4]);
    section('指替え');
    for (const [a,b] of [['12','13'],['23','24'],['34','35'],['45','35'],['34','24'],['23','13']]) trill(0,a,b);
    add(repeat(8,[0,1]),undefined,'2313231323132313','4231423142314231');
    add([0]);
    return finish();
  }

  const thirds = p => [p,p+2];
  const sixths = p => [p,p+5];
  const arch = (i,peak) => peak-Math.abs(peak-i);
  function detached() {
    const {add,section,finish} = piece(4);
    for (const chord of [thirds,sixths]) {
      const wide = chord === sixths, rf = wide ? '15' : '24', lf = wide ? '51' : '42';
      section(wide ? '6度' : '3度');
      function play(r,l=r) {
        const offset = r===l ? 0 : -7;
        add(r.map(p=>chord(p+7)),l.map(p=>chord(p+offset)),r.map(()=>rf),l.map(()=>lf));
      }
      for (const [p,q] of [[0,1],[2,3],[4,3],[2,1]]) play(repeat(8,[p]).concat(repeat(8,[q])));
      const up = seq(16,i=>i), down = seq(16,i=>15-i);
      play(up);
      play(down);
      play(up.slice(0,8).concat(down.slice(8)),down.slice(8).concat(up.slice(0,8)));
      play(up,down.map(p=>p-7));
      play(down,up.map(p=>p-7));
      play(up.slice(0,8).concat(down.slice(8)),seq(16,i=>-arch(i,8)));
      play(seq(16,i=>arch(i,8)),seq(16,i=>i-8));
      play(seq(16,i=>-arch(i,8)),seq(16,i=>arch(i,8)-8));
    }
    add([[7,12]],[[0,5]]);
    return finish();
  }

  function stretches() {
    const {add,section,finish} = piece(4);
    for (const gap of [5,6]) {
      section(gap === 5 ? '6度' : '7度');
      const pattern = [0,gap,2,gap+2,1,gap+1,3,gap+3];
      for (let i=0;i<8;i++) {
        const notes = seq(16,j=>{
          const k = i*16+j, base = 9+2*Math.floor(k/8);
          return k<64 ? base+pattern[j%8] : 9+gap+16-2*Math.floor((k-64)/8)-pattern[j%8];
        });
        const a='14251425'.repeat(2), b='52415241'.repeat(2);
        add(notes,transpose(notes,-14),i<4 ? a : b,i<4 ? b : a);
      }
      add([[7,14]],[[-7,0]]);
    }
    return finish();
  }

  const rightThirds = ['13','24','35','12','13','24','35'];
  const leftThirds = ['53','42','31','53','42','31','21'];
  function legato() {
    const {add,section,finish} = piece(4);
    section('3度のレガート');
    function play(values) {
      add(values.map(thirds),undefined,values.map(i=>rightThirds[mod(i,7)]),
        values.map(i=>leftThirds[mod(i,7)]));
    }
    for (let i=0;i<4;i++) play(repeat(4,[0,1,2,1]));
    for (let i=0;i<16;i+=2) play(steps(i,'0121212123232323'));
    for (let i=16;i>0;i-=2) play(steps(i,'0121212123232323',-1));
    section('3度の音階');
    for (let b=0;b<3;b++) play(seq(16,i=>arch(b*16+i,24)));
    section('短3度の半音階');
    for (let b=0;b<6;b++) {
      const notes = seq(16,i=>{
        const c = arch(b*16+i,48);
        return [chromaticTone(c,b>=3),chromaticTone(c+3,b<3)];
      });
      add(notes,undefined,seq(16,i=>i%2 ? '24' : '13'),seq(16,i=>i%2 ? '42' : '53'));
    }
    add([thirds(0)]);
    return finish();
  }

  const octaveDigit = t => [1,3,6,8,10].includes(mod(semitone(t.p)+t.a,12)) ? '4' : '5';
  function octavePrep() {
    const {add,section,finish} = piece(4);
    function octaves(notes) {
      const tones = notes.map(t=> typeof t==='number' ? {p:t+7,a:0} : t);
      const chords = tones.map(t=>[t,transpose(t,7)]);
      add(chords,transpose(chords,-14),tones.map(t=>'1'+octaveDigit(t)),tones.map(t=>octaveDigit(t)+'1'));
    }
    section('反復');
    for (let i=0;i<16;i+=2) octaves(seq(16,j=>arch(i+Math.floor(j/8),8)));
    for (const descending of [false,true]) {
      section(descending ? '下行' : '上行');
      const type = descending ? -1 : 1;
      for (let i=0;i<14;i++) octaves(seq(16,j=>type*(i+arch(j,8))+(descending ? 14 : 0)));
    }
    section('半音階');
    for (let i=0;i<6;i++) octaves(seq(16,j=>chromaticTone(arch(16*i+j,48),i>=3)));
    add([oct(0)],[oct(-14)]);
    return finish();
  }

  function scalesInThirds() {
    const {add,section,finish} = piece(2);
    for (const index of [0,22,20,18,16,2,4,6,8,1,3,5]) {
      const key = keys[index];
      section(key[0],key);
      const tone = scale(key,'harmonic');
      const chord = i=>[tone(i+7),tone(i+9)];
      for (let b=0;b<7;b++) {
        const values = seq(8,j=>arch((8*b+j)%28,14));
        add(values.map(chord),undefined,values.map(i=>rightThirds[i%7]),values.map(i=>leftThirds[i%7]));
      }
      add([chord(0)]);
    }
    return finish();
  }

  // 第53・56・57番では両手の基音が2オクターブ離れる。
  function octaves(n) {
    const {add,section,finish} = piece(n===56 ? 4 : 2);
    for (const key of keys) {
      section(key[0],key);
      const tone = scale(key,'harmonic');
      const pattern = n===57 ? [0,4,2,7,4,9,7,11,9,14,11,14,9,11,7,9,4,7,2,4,0,2,-3,-1]
        : seq(32,i=>i<29 ? arch(i,14) : [-1,0,-1][i-29]);
      for (let i=0;i<pattern.length;i+=8) {
        const r = [], rf = [], lf = [];
        pattern.slice(i,i+8).forEach((degree,j)=>{
          const bottom = tone(7+degree);
          const pair = [bottom,transpose(bottom,7)];
          const finger = octaveDigit(bottom);
          if (n===56) {
            const desc = i+j>=16;
            r.push(...(desc ? pair.reverse() : pair));
            rf.push(...(desc ? [finger,1] : [1,finger]));
            lf.push(...(desc ? [1,finger] : [finger,1]));
          } else {
            r.push(pair);
            rf.push('1'+finger);
            lf.push(finger+'1');
          }
        });
        add(r,transpose(r,-14),rf,lf);
      }
    }
    add([oct(9)],[oct(-5)]);
    return finish();
  }

  function chordTrills(n) {
    const {add,section,finish} = piece(4);
    const wide = n===59;
    const chord = wide ? sixths : thirds;
    const a = wide ? '14' : '13', b = wide ? '25' : '24';
    const c = wide ? '52' : '53', d = wide ? '41' : '42';
    section(n===55 ? '3声のトリル' : wide ? '6度のトリル' : '3度のトリル');
    if (wide) add(repeat(8,[chord(9),chord(10)]),repeat(8,[chord(-5),chord(-4)]),repeat(8,[a,b]),repeat(8,[c,d]));
    for (let i=0;i<14;i++) {
      const up = i<7;
      const root = arch(i,7);
      const lower = wide ? 9 : 7;
      const left = wide ? -5 : 0;
      const tones = wide ? (up ? [0,1,1,2] : [2,1,1,0]) : (up ? [0,1,2,1] : [2,1,0,1]);
      const rf = wide ? (up ? [a,b,a,b] : [b,a,b,a]) : (up ? [a,b,'35',b] : ['35',b,a,b]);
      const lf = wide ? (up ? [c,d,c,d] : [d,c,d,c]) : (up ? [c,d,'31',d] : ['31',d,c,d]);
      const expand = pattern => repeat(4,pattern.slice(0,2)).concat(repeat(4,pattern.slice(2)));
      const notes = seq(16,j=>root+tones[2*Math.floor(j/8)+j%2]);
      const rightChord = n!==55 || up;
      const leftChord = n!==55 || !up;
      add(notes.map(p=>rightChord ? chord(p+lower) : p+lower+2),
        notes.map(p=>leftChord ? chord(p+left) : p+left),
        rightChord ? expand(rf) : repeat(8,[2,3]),leftChord ? expand(lf) : repeat(8,[5,4]));
    }
    add([chord(7)],[chord(0)]);
    if (n===54 || n===55) {
      section(n===54 ? '別の運指' : '4声のトリル');
      for (let i=0;i<10;i++) {
        const root = arch(i,5);
        const notes = repeat(8,[thirds(root+7),thirds(root+8)]);
        add(notes,undefined,repeat(8,i<5 ? ['12','34'] : ['23','45']),repeat(8,i<5 ? ['54','32'] : ['43','21']));
      }
    } else {
      section('6度の音階');
      for (let bar=0;bar<8;bar++) {
        const notes = seq(16,j=>arch((16*bar+j)%32,16));
        add(notes.map(p=>sixths(9+p)),notes.map(p=>sixths(p-5)),repeat(8,[a,b]),repeat(8,[c,d]));
      }
    }
    add([chord(7)],[chord(0)]);
    return finish();
  }

  function sustained() {
    const {add,section,finish} = piece(4);
    for (const contrary of [false,true]) {
      section(contrary ? '反行' : '並行');
      for (let b=0;b<14;b++) {
        function phrase(left) {
          const notes = [];
          for (let j=0;j<4;j++) {
            const i = b*4+j;
            const p = (contrary ? arch(i%14,7)*(left ? -1 : 1) : arch(i%28,14))+(left ? -7 : 7);
            notes.push(oct(p),...repeat(3,[thirds(p+2)]));
          }
          return notes;
        }
        add(phrase(false),phrase(true),repeat(4,['15','23','23','23']),repeat(4,['51','42','42','42']));
      }
    }
    add([[7,9,11,14]],[[-7,-5,-3,0]]);
    const score = finish();
    for (const bar of score.bars.slice(0,-1)) {
      for (const side of ['right','left']) {
        for (const note of bar[side]) if (note.start%4===0) note.hold = 4;
      }
    }
    return {...score,hint:'拍の頭のオクターブを押さえたまま、内側の音を短く3回弾きます。'};
  }

  // 第60番。各組は右手の2打・左手の2打。1拍の中でこれを4回交互に弾く。
  // 32分音符が32個並ぶ小節は2拍ずつに分け、拍子と小節番号は4拍で数える。
  function tremolo() {
    const {add,section,finish} = piece(2,8,[4,4]);
    const sharp = p=>({p,a:1});
    const flat = p=>({p,a:-1});
    const theme = [
      [[9,11],7,[0,2],4], [[10,11],[8,10],[-1,1],4],
      [[9,11],7,[0,2],4], [[12,14],9,[-2,2],5], [[12,14],9,[0,2],5],
      [[11,13],8,[1,4],6], [[sharp(8),10,12],7,-6,1],
      [[8,11],5,-3,4], [[8,11],5,-3,3],
      [[9,11],7,[0,2],4], [[9,sharp(11)],8,[-1,1],2],
      [[9,12],7,[-3,-1],2], [[11,15],10,[-4,-2],1],
      [[11,14],9,[-3,0],2], [[11,13],10,[-3,1],4],
      [[11,14],9,[0,2],4],
      [[14,16,18],11,[0,2,4],7], [[14,17,18],11,[-1,1],6],
      [[14,16,18],11,[0,2,4],7], [[17,20,22],14,[-2,2],5], [[17,20,22],14,[0,2],5],
      [[15,18,20],13,[1,4,6],8], [[15,17,19],sharp(14),[1,3,5],8],
      [[13,15,18],11,[-3,-1,1],4], [[13,15,18],11,[-3,-1,1],3],
      [[14,16,18],11,[0,2,4],7], [[15,sharp(16)],11,[0,1],6],
      [[13,15,19],12,[-2,0,2],5], [[17,20,22],14,[-6,-2],1], [[17,20,22],14,[-4,-2],1],
      [[16,19,21],14,[-3,0,2],4], [[16,18,20],15,[-3,-1,1],4],
      [[14,16,19],12,[0,2,4],7]
    ];
    function block(pattern) {
      const [a,b,c,d] = pattern;
      const right = repeat(4,[a,b]), left = repeat(4,[c,d]);
      const digit = (p,high,lh) => {
        const size = Array.isArray(p) ? p.length : 1;
        const shape = high ? ['','5','35','235','1235'][size] : ['','1','12','123','1235'][size];
        return lh ? Array.from(shape,t=>6-t).join('') : shape;
      };
      return {right,left,rf:[digit(a,true,false),digit(b,false,false)],lf:[digit(c,false,true),digit(d,true,true)]};
    }
    function half(a,b=a) {
      const x = block(a), y = block(b);
      add(x.right.concat(y.right),x.left.concat(y.left),x.rf,x.lf);
    }
    function cadence(a) {
      const {right,left,rf,lf} = block(a);
      add([right[0],[]],[left[0],[]],rf.slice(0,1),lf.slice(0,1));
    }
    function exposition(recap) {
      const t = theme;
      half(t[0]); half(t[1]);
      half(t[2]); half(t[3],t[4]);
      half(t[5]); half(t[6]);
      half(t[7]); half(t[8]);
      half(t[9]); half(t[10]);
      half(t[11]); half(t[12]);
      half(t[13]); half(t[14]);
      half(t[15]); half(t[15]);
      half(t[16]); half(t[17]);
      half(t[18]); half(t[19],t[20]);
      half(t[21]); half(t[22]);
      half(t[23]); half(t[24]);
      half(t[25]); half(t[26]);
      half(t[27]); half(t[28],t[29]);
      half(t[30]); half(t[31]);
      half(t[32]);
      if (recap) half(t[32]);
      else cadence([[12,14,16,19],12,[0,2,4,7],7]);
    }
    section('トレモロ');
    exposition(false);
    section('左手から始める音型');
    const a = [[14,16],9,5,7], b = [[15,17],10,sharp(4),6];
    const c = [[12,15],8,3,5], d = [[12,14],7,sharp(1),3];
    half(a); half(b,a); half(c); half(c);
    half(d); half([13,7,sharp(1),3],[12,7,sharp(1),3]);
    half([[9,sharp(11)],5,sharp(2),4]); half([11,9,[0,2],5]);
    half(a); half(b,a); half(c); half([[10,12],sharp(7),3,5]);
    half(a); half([[9,11],8,-5,2]); half(theme[0]); cadence([[7,9,11],7,[0,2,4],7]);
    section('和音の移動');
    const e = [[14,16],9,5,7], f = [[14,17],10,5,7], g = [[14,18],11,[1,7],9];
    half([9,[14,16],5,7]); half([9,[14,16],5,7]);
    half(f); half([[14,sharp(17)],sharp(10),flat(5),7]);
    half(g); half(g); half([[14,19],12,[sharp(3),7],8]); half([[14,19],12,[3,7],8]);
    half([[14,16],11,[4,7],9]); half([[11,13,16],9,-3,4],[[11,13,15],9,-3,4]);
    half([[9,11,14],7,-6,0]); cadence([[7,9,11,14],7,[-6,0],0]);
    half([[16,19,21],14,[2,4],7]); half([[18,21],14,[2,4],7],[[18,sharp(21)],sharp(14),[2,4],7]);
    half([[18,22],15,[3,6],8]); half([[18,22],15,[sharp(0),6],7]);
    half([[18,20,22],15,[3,6],8]); half([[16,18,20],14,-5,2]);
    half([[14,16,19],12,-2,5]); cadence([[12,14,16,19],12,[-2,5],5]);
    section('再現部への移行');
    const h = [[14,16],12,[4,6],8], j = [[14,17],12,[4,6],8];
    half(h); half(j,h); half([[16,20],14,[5,7],9],[[16,18],14,[5,7],9]);
    half([[12,17],10,[1,5],8],[[10,15],12,[3,5],8]);
    half(e); half([[9,sharp(11)],8,[1,3],5]); half([[10,13],8,3,5]); half([[12,14],9,5,7]);
    half([[14,16],12,[-2,0],2]); half([[14,17],12,[-2,0],2],[[14,16],12,[-2,0],2]);
    half([[16,20],14,[-2,0],2],[[16,18],14,[-2,0],2]);
    half([[12,17],10,[-5,-2],1],[[10,15],12,[-3,-1],1]);
    half([[12,14],9,[-5,-2],1]); half([[sharp(8),10,12],7,[-5,-3,-1],2]);
    half(theme[0]); half([[9,11],7,-5,2],[[9,11],7,-7,0]);
    half([[9,11],7,-9,-2]); half([[9,11],7,-12,-5],[[9,11],7,-14,-7]);
    half([[9,11],7,-16,-9]); cadence([[7,9,11],7,[-16,-9],-9]);
    section('再現部');
    exposition(true);
    section('コーダ');
    half(theme[30]); half(theme[30]);
    const high = [[21,23,25],18,[-5,-3,0],2];
    half(high); half([[21,23,25],18,[-3,0,2],4],high);
    half([[23,25,28],21,[-7,-5,-3],0]); half([[23,25,28],21,[-7,-5,-3],0]);
    add([[21,23,25,28]],[[-7,-5,-3,0]]);
    add([[]],[[]]);
    return {...finish(),partsPerBar:2};
  }

  function build(n) {
    if (n === 31) return extensions();
    if (n <= 36) return thumb(n);
    switch (n) {
      case 37: return heldThumb();
      case 38: return preparation();
      case 39: return scales();
      case 40: return chromaticScales();
      case 41: return arpeggios();
      case 42: case 43: return sevenths(n===42);
      case 44: case 47: return repeated(n);
      case 45: return pairs();
      case 46: return trills();
      case 48: return detached();
      case 49: return stretches();
      case 50: return legato();
      case 51: return octavePrep();
      case 52: return scalesInThirds();
      case 53: case 56: case 57: return octaves(n);
      case 54: case 55: case 59: return chordTrills(n);
      case 58: return sustained();
      case 60: return tremolo();
      default: throw new RangeError('ハノンの番号が範囲外です');
    }
  }
  return build;
})();
if (typeof module !== 'undefined') module.exports = HanonAdvanced;
