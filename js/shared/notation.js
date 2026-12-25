'use strict';

// 五線上の音高は両手とも C3 = 0。各音の時刻は拍あたりの divisions で表す。
// 一部のパートに臨時記号が付いても、同時に鳴る音は左右で同じ横位置を使う。
const Notation = (() => {
  const music = typeof module === 'undefined' ? Music : require('./music.js');
  const cache = new WeakMap();
  const barPlans = new WeakMap();
  const line = (x,y,x2,y2,w) =>
    `<path d="M${x} ${y}L${x2} ${y2}" stroke="currentColor" stroke-width="${w}"/>`;

  // 各拍の音域をまとめ、加線の数と記号の切替回数が少ない組合せを選ぶ。
  // 保持音の後に続く内声も同じ五線位置で読む。
  function positionsFor(notes,song) {
    const beats = new Map();
    for (const note of notes) {
      const id = Math.floor(note.start/song.divisions);
      if (!beats.has(id)) beats.set(id,{start:note.start,pitches:[]});
      beats.get(id).pitches.push(...note.pitches);
    }
    const choices = [-2,-1,0,1,2,3].map(i=>({
      high:i>0, shift:i>0 ? i-1 : i, center:i>0 ? 13+7*(i-1) : 1+7*i
    }));
    // 中央のドをまたぐ広い和音は、通常のどちらの音部記号でも加線が多くなる。
    choices.push({high:true,shift:-1,center:6},{high:false,shift:1,center:8});
    let paths = [];
    for (const {pitches} of beats.values()) {
      paths = choices.map(choice=>{
        const offsets = pitches.map(p=>Math.abs(p-choice.center));
        const far = Math.max(0,...offsets);
        const crossing = choice.high ? choice.shift<0 : choice.shift>0;
        const cost = (crossing ? 36 : 0) + Math.max(0,far-9)**2*24 + Math.max(0,far-6)**2*.35
          + Math.abs(choice.shift)*4 + far*.22;
        if (!paths.length) return {cost,list:[choice]};
        let best;
        for (const path of paths) {
          const last = path.list.at(-1);
          const change = last===choice ? 0 : last.high===choice.high ? 6 : 12;
          const total = path.cost+cost+change;
          if (!best || total<best.cost) best = {cost:total,list:[...path.list,choice]};
        }
        return best;
      });
    }
    const best = paths.sort((a,b)=>a.cost-b.cost)[0];
    return [...beats.values()].map(({start},i)=>({start,...best.list[i]}));
  }

  function plan(bar,song) {
    if (barPlans.has(bar)) return barPlans.get(bar);
    const extra = new Map(), symbols = new Map(), staves = {};
    const changes = new Set();
    for (const part of ['right','left']) {
      const notes = bar[part];
      const places = positionsFor(notes,song);
      staves[part] = places;
      const last = new Map();
      let previous;
      for (const note of notes) {
        const place = places.findLast(p=>p.start<=note.start);
        if (previous && previous.high!==place.high) changes.add(note.start);
        const marks = [];
        note.pitches.forEach((pitch,j)=>{
          const alter = note.alters?.[j] || 0;
          const written = last.get(pitch) ?? music.alteration((pitch%7+7)%7,bar.fifths || 0);
          if (alter !== written) marks.push({pitch,alter});
          last.set(pitch,alter);
        });
        symbols.set(note,marks);
        const close = note.pitches.some((p,k)=>k && p===note.pitches[k-1]+1);
        const pad = marks.length*.86 + (close ? 1.12 : 0);
        extra.set(note.start,Math.max(extra.get(note.start)||0,pad));
        previous = place;
      }
    }
    const positions = new Map(), clefs = new Map();
    const times = [...extra.keys()].sort((a,b)=>a-b);
    let width = .3;
    for (const t of times) {
      if (changes.has(t)) {
        clefs.set(t,width+1.5);
        width += 3;
      }
      width += extra.get(t);
      positions.set(t,width+.98);
      width += 1.96;
    }
    const result = {width:width+.3,positions,symbols,staves,clefs};
    barPlans.set(bar,result);
    return result;
  }

  function minWidth(song) {
    if (!cache.has(song.bars)) {
      let width = 8;
      for (const bar of song.bars) width = Math.max(width,plan(bar,song).width+3+keyWidth(bar.fifths));
      cache.set(song.bars,width);
    }
    return cache.get(song.bars);
  }

  function sign(alter) {
    if (alter===2) return '<path d="M-10 -10h7l3 6 3-6h7v7L4 0l6 3v7H3L0 4l-3 6h-7V3l6-3-6-3Z"/>';
    return music.marks[alter];
  }

  function keyWidth(fifths) {
    return fifths ? Math.abs(fifths)*.95+.45 : 0;
  }

  function signature(fifths,high,x,cy,s,cancel = false) {
    if (!fifths) return '';
    const offsets = fifths>0 ? [-4,-1,-5,-2,1,-3,0] : [0,-3,1,-2,2,-1,3];
    const symbol = sign(cancel ? 0 : Math.sign(fifths));
    let out = '<g class="signature">';
    for (let j=0;j<Math.abs(fifths);j++) {
      const y = cy+(offsets[j]+(high ? 0 : 2))*s/2;
      out += `<g transform="translate(${x+(.56+.95*j)*s} ${y}) scale(${s/24})">${symbol}</g>`;
    }
    return out+'</g>';
  }

  function flags(note,song) {
    if (note.hold || !note.pitches.length) return 0;
    const len = note.end-note.start;
    if (song.divisions===3 && len===1) return 1;
    const quarter = song.meter?.[1]===8 ? 4 : song.divisions;
    return Math.max(0,Math.floor(Math.log2(quarter/len)));
  }

  function stemGroups(notes,song) {
    const groups = [];
    for (const note of notes) {
      const last = groups.at(-1);
      const count = flags(note,song);
      const beat = Math.floor(note.start/song.divisions);
      if (count && last?.count===count && last.beat===beat) last.notes.push(note);
      else groups.push({notes:[note],count,beat});
    }
    return groups;
  }

  function clef(high,x,cy,s) {
    return `<g transform="translate(${x} ${cy+(high?s:-s)}) scale(${s/24})">${music.clefGlyph(high)}</g>`;
  }

  function octaveMark(x,x2,y,shift,s) {
    const text = (7*Math.abs(shift)+1)+(Math.abs(shift)===1 ? 'v' : 'm')+(shift>0 ? 'a' : 'b');
    const length = Math.min(2.5*s,Math.max(1.8*s,(x2-x)*.78));
    const dir = Math.sign(shift);
    return `<text x="${x}" y="${y+.35*s}" font-size="${s}" font-style="italic" font-weight="600" textLength="${length}" lengthAdjust="spacingAndGlyphs">${text}</text>
      <path d="M${x+length} ${y}H${x2}v${.46*s*dir}" stroke="currentColor" stroke-width="${s*.09}" stroke-dasharray="${.36*s} ${.18*s}" fill="none"/>`;
  }

  function staff(song,bar,part,start,cy,x,width,s,guide,fingers) {
    const {positions,symbols,width:units,staves,clefs} = plan(bar,song);
    const getX = note => x+width*(note.wholeRest ? .5 : positions.get(note.start)/units);
    const groups = stemGroups(bar[part],song);
    let out = '';
    const places = staves[part];
    for (const [i,place] of places.entries()) {
      if (i && place.high!==places[i-1].high) {
        out += clef(place.high,x+width*clefs.get(place.start)/units,cy,s*.8);
      }
      if (place.shift && (!i || place.shift!==places[i-1].shift)) {
        const next = places.find(p=>p.start>place.start && p.shift!==place.shift);
        const last = bar[part].findLast(n=>!next || n.start<next.start);
        const begin = x+width*positions.get(place.start)/units;
        out += octaveMark(begin-1*s,getX(last)+1*s,cy-Math.sign(place.shift)*5.58*s,place.shift,s);
      }
    }
    for (const group of groups) {
      const {notes,count} = group;
      const {high,shift} = places.findLast(p=>p.start<=notes[0].start);
      const center = high ? 13 : 1;
      const pitches = notes.flatMap(note=>note.pitches);
      const midpoint = (Math.max(...pitches)+Math.min(...pitches))/2;
      const dir = midpoint < center+7*shift ? 1 : -1;
      const getY = p => cy+(center+7*shift-p)*s/2;
      const first = getX(notes[0]), last = getX(notes.at(-1));
      const stemX = nx => nx+.55*s*dir;
      // オクターブ和音の跳躍では、外側の符幹を短くして上下の余白に収める。
      // 連桁のある側にオクターブ記号が付く場合は、その分の高さを空ける。
      const edge = Math.max(...pitches.map(p=>dir*(cy-getY(p))/s));
      const limit = dir*shift>0 ? 4.78 : 5.93;
      const beam = cy-dir*s*Math.min(limit,edge+2.55+.38*count);
      if (count && notes.length>1) {
        for (let j=0;j<count;j++) {
          const y = beam+.74*s*dir*j;
          out += line(stemX(first)-s*.06,y,stemX(last)+s*.06,y,s*.43);
        }
        if (song.divisions===3) {
          out += `<text x="${(first+last)/2}" y="${beam+s*(.4-dir)}" font-size="${s*1.2}" text-anchor="middle" font-style="italic">3</text>`;
        }
      }
      for (const note of notes) {
        const nx = getX(note);
        const length = note.hold || note.end-note.start;
        const quarter = song.meter?.[1]===8 ? 4 : song.divisions;
        const whole = length>=4*quarter, hollow = length>=2*quarter;
        out += `<g data-start="${start+note.start}" data-end="${start+note.start+length}">`;
        if (!note.pitches.length) {
          if (note.wholeRest) {
            out += `<rect x="${nx-.7*s}" y="${cy-s}" width="${s*1.4}" height="${s*.5}"/>`;
          } else if (length<quarter) {
            const hooks = Math.round(Math.log2(quarter/length));
            out += `<g transform="translate(${nx} ${cy}) scale(${s})">`;
            out += line(.52,-.98,.12-.27*(hooks-1),1+(hooks-1),.14);
            for (let j=0;j<hooks;j++) out += `<path transform="translate(${-.24*j} ${j})" d="M.56-.96Q.18-.47-.12-.9A.31.31 0 1 0-.5-.51Q.05-.25.51-.78Z"/>`;
            out += '</g>';
          } else if (length>=quarter*2) {
            out += `<rect x="${nx-.7*s}" y="${cy-(whole ? 1 : .5)*s}" width="${s*1.4}" height="${s*.5}"/>`;
          } else {
            out += `<path transform="translate(${nx} ${cy}) scale(${s})" d="M-.28 -1.52L.39-.66Q-.36.11.4.64L.35.72Q-.6.41-.05 1.49Q-.98.87-.34.47Q-.16.4.09.51L-.43-.23Q.28-.91-.32-1.45Z"/>`;
          }
          out += '</g>';
          continue;
        }
        const ledgers = new Set();
        for (const p of note.pitches) {
          const offset = p-center-7*shift;
          for (let k=6;k<=Math.abs(offset);k+=2) ledgers.add(Math.sign(offset)*k);
        }
        for (const k of ledgers) {
          const y = cy-k*s/2;
          out += line(nx-.86*s,y,nx+.86*s,y,.105*s);
        }
        symbols.get(note).forEach(({pitch,alter},j)=>{
          out += `<g transform="translate(${nx-(1.13+.8*j)*s} ${getY(pitch)}) scale(${s/25})">${sign(alter)}</g>`;
        });
        note.pitches.forEach((pitch,j)=>{
          const ny = getY(pitch);
          const adjacent = note.pitches[j-dir]===pitch-dir;
          const headX = nx + (adjacent ? 1.1*s*dir : 0);
          out += `<ellipse cx="${headX}" cy="${ny}" rx="${(whole ? .76 : .63)*s}" ry="${.44*s}" transform="rotate(-19 ${headX} ${ny})" ${hollow ? 'fill="white" stroke="currentColor" stroke-width="'+.18*s+'"' : ''}/>`;
          if (length===3*quarter || length===1.5*quarter) {
            const dot = ny-((pitch-center-shift*7)%2===0 ? .5*s : 0);
            out += `<circle cx="${nx+1.03*s}" cy="${dot}" r="${.16*s}"/>`;
          }
        });
        if (!whole) {
          const root = getY(dir>0 ? Math.min(...note.pitches) : Math.max(...note.pitches));
          const sx = stemX(nx);
          const tip = count ? beam : getY(dir>0 ? Math.max(...note.pitches) : Math.min(...note.pitches))-3*s*dir;
          out += line(sx,root,sx,tip,.12*s);
          if (count && notes.length===1) for (let j=0;j<count;j++) {
            out += `<path transform="translate(${sx} ${beam+j*.74*s*dir}) scale(${s} ${s*dir})" d="M0 0Q.12 .6 .58 1.05Q1.2 1.64 .64 2.5Q.91 1.31 0 .87Z"/>`;
          }
        }
        out += '</g>';
        if (fingers && note.fingers) note.fingers.forEach((finger,j)=>{
          const fy = part==='right' ? cy-6.2*s-j*guide.step-1
            : cy+6.2*s+(note.fingers.length-j-1)*guide.step+guide.fontSize;
          out += `<text class="finger" data-hand="${part}" x="${nx}" y="${fy}" text-anchor="middle" font-size="${Math.min(guide.fontSize,2*s)}">${finger}</text>`;
        });
      }
    }
    return out;
  }

  return {minWidth,plan,staff,signature,keyWidth};
})();
if (typeof module !== 'undefined') module.exports = Notation;
