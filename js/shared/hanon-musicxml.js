'use strict';

// 演奏時計は1拍あたりの刻み数、MusicXMLは四分音符あたりの刻み数で表す。
function HanonMusicXML(song) {
  const notation = typeof module === 'undefined' ? Notation : require('./notation.js');
  const {beats,divisions,meter=[beats,4]} = song;
  const quarter = meter[1]===8 ? divisions*2/3 : divisions;
  const parts = song.partsPerBar || 1;
  const ticks = beats*divisions;
  const bars = song.bars.map((bar,i)=>({
    fifths:0, ...bar, tick:i*ticks, number:Math.floor(i/parts)+1
  }));

  function notes(event,part,staff,fingers,inner) {
    const duration = event.hold || event.end-event.start;
    const triplet = divisions===3 && duration===1;
    const dotted = duration===3*quarter;
    const type = triplet ? 'eighth' : dotted ? 'half'
      : {1:'whole',2:'half',4:'quarter',8:'eighth',16:'16th',32:'32nd'}[4*quarter/duration];
    const position = part==='right' ? 'above' : 'below';
    const voice = inner ? staff+2 : staff;
    const offset = event.start%divisions;
    const first = offset===(inner ? 1 : 0);
    const last = offset+duration===divisions;
    const mark = first ? 'begin' : last ? 'end' : 'continue';
    const flags = {eighth:1,'16th':2,'32nd':3}[type] || 0;
    let beam = '';
    for (let i=1;i<=flags;i++) beam += `<beam number="${i}">${mark}</beam>`;
    const tuplet = triplet && (first || last) ? `<tuplet type="${first ? 'start' : 'stop'}" bracket="no"/>` : '';
    const ratio = triplet ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '';
    const pitches = event.pitches.length ? event.pitches : [null];
    return pitches.map((p,i)=>{
      const step = 'CDEFGAB'[(p%7+7)%7];
      const alter = event.alters?.[i] || 0;
      const pitch = p===null ? '<rest/>'
        : `<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ''}<octave>${3+Math.floor(p/7)}</octave></pitch>`;
      const finger = fingers && event.fingers?.[i];
      const technical = finger ? `<technical><fingering placement="${position}">${finger}</fingering></technical>` : '';
      const symbols = (i ? '' : tuplet)+technical;
      const notations = symbols ? '<notations>'+symbols+'</notations>' : '';
      return `<note>${i ? '<chord/>' : ''}${pitch}<duration>${duration}</duration><voice>${voice}</voice>`
        + `<type>${type}</type>${dotted ? '<dot/>' : ''}${ratio}<staff>${staff}</staff>${i ? '' : beam}${notations}</note>`;
    }).join('\n');
  }

  function clef(staff,high) {
    return `<clef number="${staff}"><sign>${high ? 'G' : 'F'}</sign><line>${high ? 2 : 4}</line></clef>`;
  }

  function octave(staff,shift,stop) {
    const type = stop ? 'stop' : shift>0 ? 'down' : 'up';
    return `<direction><direction-type><octave-shift type="${type}" size="${Math.abs(shift)*7+1}" number="${staff}"/></direction-type><staff>${staff}</staff></direction>`;
  }

  // 第60番は端末用データが半小節単位。保存時は前後半を同じ4/4小節に収める。
  // 画面で半小節だけを開いたときは、その区間だけの不完全小節を作る。
  function excerpt(first=0,end=bars.length,hand='both',fingers=true) {
    const hands = hand==='both' ? ['right','left'] : [hand];
    const clefs = {};
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<score-partwise version="4.0">',
      `<work><work-title>${song.title}（ClavioHub 練習譜）</work-title></work>`,
      '<identification><creator type="composer">Charles-Louis Hanon</creator></identification>',
      '<part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>',
      '<part id="P1">'
    ];
    for (let i=first;i<end;) {
      const {number,fifths} = bars[i];
      const to = Math.min(end,number*parts);
      // 第21〜30番の最後は二分音符で終わる短い小節。
      const duration = (to-i-1)*ticks + bars[to-1].right.at(-1).end;
      const partial = duration<ticks*parts;
      xml.push(`<measure number="${number}"${partial ? ' implicit="yes"' : ''}>`);
      const attributes = [];
      if (i===first) attributes.push(`<divisions>${quarter}</divisions>`);
      if (i===first || bars[i-1].fifths!==fifths) attributes.push(`<key><fifths>${fifths}</fifths></key>`);
      if (i===first) {
        attributes.push(`<time><beats>${meter[0]}</beats><beat-type>${meter[1]}</beat-type></time><staves>${hands.length}</staves>`);
      }
      hands.forEach((part,k)=>{
        const high = notation.plan(bars[i],song).staves[part][0].high;
        if (clefs[part]!==high) attributes.push(clef(k+1,high));
        clefs[part] = high;
      });
      if (attributes.length) xml.push('<attributes>'+attributes.join('')+'</attributes>');
      hands.forEach((part,k)=>{
        const staff = k+1;
        if (k) xml.push(`<backup><duration>${duration}</duration></backup>`);
        let shift = 0;
        for (let j=i;j<to;j++) {
          const places = notation.plan(bars[j],song).staves[part];
          let heldUntil = 0;
          for (const event of bars[j][part]) {
            const place = places.find(p=>p.start===event.start);
            if (place) {
              if (shift && shift!==place.shift) xml.push(octave(staff,shift,true));
              if (place.high!==clefs[part]) {
                xml.push('<attributes>'+clef(staff,place.high)+'</attributes>');
                clefs[part] = place.high;
              }
              if (place.shift && shift!==place.shift) xml.push(octave(staff,place.shift,false));
              shift = place.shift;
            }
            xml.push(notes(event,part,staff,fingers,event.start<heldUntil));
            // 第58番は保持するオクターブと内声を分け、最初の十六分音符の後に戻る。
            if (event.hold) {
              heldUntil = event.start+event.hold;
              xml.push(`<backup><duration>${heldUntil-event.end}</duration></backup>`);
            }
          }
        }
        if (shift) xml.push(octave(staff,shift,true));
      });
      if (to===bars.length) xml.push('<barline location="right"><bar-style>light-heavy</bar-style></barline>');
      xml.push('</measure>');
      i = to;
    }
    xml.push('</part></score-partwise>');
    return xml.join('\n');
  }

  const length = bars.at(-1).tick+bars.at(-1).right.at(-1).end;
  return {...song,meter,bars,excerpt,length,ticksPerQuarter:quarter};
}
if (typeof module !== 'undefined') module.exports = HanonMusicXML;
