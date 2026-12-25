'use strict';

// 演奏用の大譜表。座標は CSS px、divisions は1拍あたりの目盛り数。
const Score = (() => {
  const music = typeof module === 'undefined' ? Music : require('./music.js');
  const notation = typeof module === 'undefined' ? Notation : require('./notation.js');
  const sizes = {small: .78, normal: 1, large: 1.28};
  const staffHeight = hand => hand === 'both' ? 16.5 : 8;

  // 指番号の余白は曲内で一定にし、和音の段に移っても五線の位置を保つ。
  function fingerSpace(hand, gap, fingers) {
    const fontSize = Math.min(18, Math.max(11, Math.round(gap * 1.06)));
    const step = fontSize + 2;
    const above = hand === 'left' ? 0 : (fingers?.right || 0) * step;
    const below = hand === 'right' ? 0 : (fingers?.left || 0) * step;
    return {fontSize, step, above, below};
  }

  function layout(width, height, hand, size, length, fingers = null, song = null) {
    const split = width >= 440 && height < 440 && width > height * 1.35;
    const lineWidth = split ? (width - 12) / 2 : width;
    if (song?.excerpt) {
      // OSMD は連桁の傾きと音域に合わせて指番号を置く。固定の運指欄は不要。
      // 2段以上を残しつつ、和音には上下の余白を多めにとる。
      const chords = song.fingerRows.right>1 || song.fingerRows.left>1;
      const depth = (hand==='both' ? 23 : 13) + (chords ? 4 : 0) + (fingers ? 2 : 0);
      const units = notation.minWidth(song);
      const scale = {small:.76,normal:.95,large:1.14}[size];
      const target = Math.min(18,10+lineWidth/120,(lineWidth-15)/(7+units));
      const rows = split ? 1 : Math.max(2,Math.min(4,Math.floor(height/(target*scale*depth+16))));
      const gap = Math.max(1,Math.min(target,(height/rows-12)/depth)*scale);
      let count = Math.max(1,Math.min(4,Math.floor((lineWidth/gap-7)/units)));
      const parts = song.partsPerBar || 1;
      if (count>=parts) count -= count%parts;
      const slots = Math.min(split ? 2 : rows,Math.ceil(length/count));
      return {split,width:lineWidth,gap,count,slots,length,fingers};
    }
    const preferred = Math.min(19, 9.5 + lineWidth / 120) * sizes[size];
    const dense = Boolean(song?.divisions);
    const depth = dense ? (hand === 'both' ? 26 : 13) : staffHeight(hand);
    const minBarWidth = dense ? notation.minWidth(song) : 0;
    function requiredHeight(gap) {
      const {above, below} = fingerSpace(hand, gap, fingers);
      return gap * depth + 22 + above + below;
    }
    const rows = split ? 1 : Math.min(4, Math.max(2, Math.floor(height / requiredHeight(preferred))));
    // 五線の間隔と指番号の余白を合わせて収まる上限を求める。
    // 指番号の実寸で計算することで、大サイズを選んだときの逆転を防ぐ。
    const available = height / rows;
    let limit = Math.min((lineWidth - 24) / (dense ? 7 + minBarWidth : 21), (available - 22) / depth);
    if (requiredHeight(limit) > available) {
      let low = 0, high = limit;
      while (high - low > .05) {
        const mid = (low + high) / 2;
        if (requiredHeight(mid) <= available) low = mid;
        else high = mid;
      }
      limit = low;
    }
    const scale = {small:.82, normal:.93, large:1}[size];
    const gap = Math.max(1, Math.min(preferred, limit, Math.max(8, limit * scale)));
    // 音が多い小節にも余白を残す。小節数を減らしてから五線を縮める。
    const spaces = (lineWidth - 24) / gap;
    const count = dense ? Math.min(4, Math.max(1, Math.floor((spaces - 7) / minBarWidth)))
      : spaces >= 48 && !split && width > height ? 4 : spaces >= 27 ? 2 : 1;
    const slots = Math.min(split ? 2 : rows, Math.ceil(length / count));
    return {split, width:lineWidth, gap, count, slots, length, fingers};
  }

  // 自動の場合は、弾き終えた枠だけを先の段に差し替える。
  function visible(layout, bar, auto) {
    const {count, slots, length} = layout;
    const pageSize = count * slots;
    const first = Math.floor(bar / pageSize) * pageSize;
    const starts = [];
    for (let i = 0; i < slots; i++) {
      let start = first + i * count;
      if (auto) {
        if (start + count <= bar && start + pageSize < length) start += pageSize;
        if (start >= length) start -= pageSize;
      }
      if (start < length) starts.push(start);
    }
    return {starts, first, pageSize};
  }

  const line = (x, y, x2, y2, weight) =>
    `<path d="M${x} ${y}L${x2} ${y2}" stroke="currentColor" stroke-width="${weight}"/>`;

  function noteGlyph(note, high, cy, x, width, s, paired) {
    const {pitches, start, end} = note;
    if (!pitches.length) {
      return `<path transform="translate(${x} ${cy}) scale(${s})" d="M-.28 -1.52 L.39 -.66 Q-.36 .11 .4 .64 L.35 .72 Q-.6 .41 -.05 1.49 Q-.98 .87 -.34 .47 Q-.16 .4 .09 .51 L-.43 -.23 Q.28 -.91 -.32 -1.45Z"/>`;
    }
    const duration = end - start;
    const ys = pitches.map(n => cy + ((high ? 6 : 1) - n) * s / 2);
    const upper = Math.min(...ys), lower = Math.max(...ys);
    const up = upper + lower > 2 * cy;
    const dir = up ? 1 : -1;
    const stem = x + dir * s * .55;
    const root = up ? lower : upper;
    const tip = (up ? upper : lower) - dir * s * 3.15;
    let out = '';
    for (const y of ys) {
      if (Math.abs(y - cy) >= s * 2.99) out += line(x - s * .9, y, x + s * .9, y, s * .11);
      const whole = duration === 8;
      const angle = whole ? 0 : -22;
      out += `<g transform="translate(${x} ${y}) rotate(${angle})">`;
      if (duration >= 4) {
        const r = whole ? .78 : .64;
        out += `<path fill-rule="evenodd" transform="scale(${s})" d="M-${r} 0a${r} .46 0 1 0 ${2*r} 0a${r} .46 0 1 0 -${2*r} 0 M-.44 0a.44 .19 0 1 0 .88 0a.44 .19 0 1 0 -.88 0"/>`;
      } else {
        out += `<ellipse rx="${s * .64}" ry="${s * .445}"/>`;
      }
      out += '</g>';
    }
    if (duration === 3) {
      const dotY = root - (pitches[0] % 2 === 0 ? s / 2 : 0);
      out += `<circle cx="${x + s * 1.07}" cy="${dotY}" r="${s * .155}"/>`;
    }
    if (duration !== 8) out += line(stem, root - dir * s * .09, stem, tip, s * .12);
    // サンプルの連桁は同じ高さの八分音符のペアのみ。
    if (duration === 1 && paired && start % 2 === 0) {
      out += line(stem - s * .055, tip, stem + width / 8 + s * .055, tip, s * .43);
    } else if (duration === 1 && !paired) {
      out += `<path transform="translate(${stem} ${tip}) scale(${s})" d="M0 0Q.12 .6 .58 1.05Q1.2 1.64 .64 2.5Q.91 1.31 0 .87Z"/>`;
    }
    return out;
  }




  function system(song, hand, first, layout, preview = false) {
    const {gap:s, width, count} = layout;
    const bars = song.bars.slice(first, first + count);
    const both = hand === 'both';
    const x0 = both ? 11 + 1.1 * s : 10;
    const guide = fingerSpace(hand, s, layout.fingers);
    const dense = Boolean(song.divisions);
    const margin = dense ? 6.5 : 4;
    const y = margin * s + (preview ? 0 : 19) + guide.above;
    const lowY = both ? y + (dense ? 13 : 8.5) * s : y;
    const height = Math.ceil(lowY + margin * s + guide.below);
    const top = y - 2 * s, bottom = lowY + 2 * s;
    const end = width - 12;
    const staves = both ? [['right',y],['left',lowY]] : [[hand,y]];
    let lines = line(x0, top, x0, bottom, s * .12);
    let symbols = '', highlights = '';
    if (both) {
      symbols += `<path transform="translate(${x0-3} ${top}) scale(${s*.105} ${(bottom-top)/100})" d="M0 0C-12 12 -1 37 -11 50C-1 63 -12 88 0 100C-15 90 -3 62 -13 50C-3 38 -15 10 0 0Z"/>`;
    }
    const clefs = {};
    const keySpace = notation.keyWidth(bars[0].fifths);
    for (const [part, cy] of staves) {
      const high = clefs[part] = dense ? notation.plan(bars[0],song).staves[part][0].high : part === 'right';
      for (let r = -2; r <= 2; r++) lines += line(x0, cy + r*s, end, cy + r*s, Math.max(.8, .075*s));
      symbols += `<g transform="translate(${x0 + 1.72*s} ${cy + (high ? s : -s)}) scale(${s/24})">${music.clefGlyph(high)}</g>`;
      symbols += notation.signature(bars[0].fifths,high,x0+3.55*s,cy,s);
      if (first === 0) for (const row of [-1,1]) {
        const meter = song.meter || [song.beats || 4,4];
        symbols += `<text x="${x0 + (4.5+keySpace)*s}" y="${cy + (row + .88)*s}" text-anchor="middle" font-size="${2.55*s}" font-family="Georgia,serif" font-weight="bold">${meter[row<0 ? 0 : 1]}</text>`;
      }
    }

    let x = x0 + ((first === 0 ? 5.75 : 3.8) + keySpace) * s;
    const changes = bars.map((bar,i)=>dense && i>0 && staves.some(([part])=>
      notation.plan(bars[i-1],song).staves[part].at(-1).high!==notation.plan(bar,song).staves[part][0].high));
    const rekeys = bars.map((bar,i)=>i>0 && bar.fifths!==bars[i-1].fifths);
    const padding = bars.map((bar,i)=>(changes[i] ? 3 : 0) + (rekeys[i]
      ? notation.keyWidth(bars[i-1].fifths)+notation.keyWidth(bar.fifths) : 0));
    const weights = bars.map((bar,i) => dense ? Math.max(8,notation.plan(bar,song).width)+padding[i]
      : hand !== 'left' && bar.right.length === 8 ? 1.65 : 1);
    const unit = (end - x) / weights.reduce((a,b) => a+b, 0);
    bars.forEach((bar, i) => {
      const index = first + i, w = unit * weights[i];
      const parts = song.partsPerBar || 1;
      const number = bar.number ?? (Math.floor(index/parts)+1);
      const label = (bar.label || '').replaceAll('&','&amp;').replaceAll('<','&lt;');
      const caption = (number===0 ? '弱起' : String(number)) + (index%parts ? ' 後半' : '') + (label ? '　' + label : '');
      const last = index === song.bars.length - 1 && !song.continues;
      if (!preview) {
        highlights += `<g data-measure="${index}">
          <rect class="measure-bg" x="${x}" y="${top-1.46*s}" width="${w}" height="${bottom-top+3*s}" rx="8"/>
          <path class="pointer" d="M${x+3} 8h10l-5 7Z"/>
          <text class="number" x="${x+17}" y="16" font-size="${Math.max(8,Math.min(12,(w-20)/caption.length))}" font-weight="600">${caption}</text>
        </g>`;
      }
      for (const [part, cy] of staves) {
        if (dense) {
          const places = notation.plan(bar,song).staves[part];
          const inset = padding[i]*s;
          if (places[0].high!==clefs[part]) {
            const high = places[0].high;
            symbols += `<g transform="translate(${x+1.5*s} ${cy+(high ? .8 : -.8)*s}) scale(${s/30})">${music.clefGlyph(high)}</g>`;
          }
          if (rekeys[i]) {
            const from = bars[i-1].fifths;
            const at = x+(changes[i] ? 3 : 0)*s;
            const high = places[0].high;
            symbols += notation.signature(from,high,at,cy,s,true);
            symbols += notation.signature(bar.fifths,high,at+notation.keyWidth(from)*s,cy,s);
          }
          clefs[part] = places.at(-1).high;
          symbols += notation.staff(song,bar,part,bar.tick ?? index*song.beats*song.divisions,cy,x+inset,w-inset,s,guide,layout.fingers);
          continue;
        }
        const paired = bar[part].length === 8;
        for (const note of bar[part]) {
          const inset = bar.right.length === 8 || note.end - note.start === 1 ? .5 : 1;
          const nx = x + w * (note.start + inset) / 8;
          const glyph = noteGlyph(note, part === 'right', cy, nx, w, s, paired);
          symbols += `<g data-start="${index*8+note.start}" data-end="${index*8+note.end}">${glyph}</g>`;
          if (layout.fingers && note.fingers) {
            note.fingers.forEach((finger, j) => {
              const fy = part === 'right'
                ? cy - 3.15*s - 2 - j * guide.step
                : cy + 3.8*s + (note.fingers.length - j) * guide.step - 2;
              symbols += `<text class="finger" data-hand="${part}" x="${nx}" y="${fy}" text-anchor="middle" font-size="${guide.fontSize}">${finger}</text>`;
            });
          }
        }
      }
      x += w;
      if (last || (index+1)%parts===0) lines += line(x, top, x, bottom, s * (last ? .36 : .12));
      if (last) lines += line(x - .5*s, top, x - .5*s, bottom, s * .12);
    });
    const parts = song.partsPerBar || 1;
    const label = (Math.floor(first/parts)+1) + (bars.length > 1 ? '〜' + Math.ceil((first+bars.length)/parts) : '') + '小節目';
    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}" fill="currentColor">
      ${highlights}<g opacity=".76">${lines}</g>${symbols}
    </svg>`;
  }

  return {layout, visible, system, minWidth:notation.minWidth};
})();
if (typeof module !== 'undefined') module.exports = Score;
