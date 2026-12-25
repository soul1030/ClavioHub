'use strict';
const Music = (() => {
  const letters='CDEFGAB', solfege=['ド','レ','ミ','ファ','ソ','ラ','シ'];
  const semitones=[0,2,4,5,7,9,11];
  const keys=['変ハ長調','変ト長調','変ニ長調','変イ長調','変ホ長調','変ロ長調','ヘ長調','ハ長調','ト長調','ニ長調','イ長調','ホ長調','ロ長調','嬰ヘ長調','嬰ハ長調'];
  const names=['C♭','G♭','D♭','A♭','E♭','B♭','F','C','G','D','A','E','B','F♯','C♯'];
  const ranges={treble:[[28,35],[28,40],[26,42]],bass:[[21,28],[16,28],[14,30]]};
  const natural=d=>12*(Math.floor(d/7)+1)+semitones[d%7];
  const alteration=(d,k)=>(k>0?'FCGDAEB':'BEADGCF').slice(0,Math.abs(k)).includes(letters[d%7])?Math.sign(k):0;
  const keyName=k=>keys[k+7]+' ('+names[k+7]+')';
  const sign=a=>a<0?'♭':a>0?'♯':'';
  const pitchName=m=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][m%12]+(Math.floor(m/12)-1);
  function spelled(q) {
    const mark=sign(q.a);
    return solfege[q.d%7]+mark+'（'+letters[q.d%7]+mark+Math.floor(q.d/7)+'）';
  }
  const pick=list=>list[Math.floor(Math.random()*list.length)];
  function draw(cfg,prev,first=false) {
    const clef=cfg.clef==='both'?pick(['treble','bass']):cfg.clef;
    const k=cfg.key==='mixed'?pick([-3,-2,-1,0,1,2,3]):Number(cfg.key);
    const [lo,hi]=ranges[clef][cfg.range];
    let pool=[];
    const show=cfg.acc==='always'||(cfg.acc==='mix'&&Math.random()<0.5);
    for(let d=lo;d<=hi;d++) {
      const base=alteration(d,k);
      const options=show?(base===0?[-1,1]:[0]):[base];
      for(const a of options){
        const midi=natural(d)+a;
        if(midi!==prev)pool.push({clef,k,d,a,midi,explicit:show});
      }
    }
    if(first && clef==='treble' && !k && !show)return pool.find(q=>q.d===32);
    return pick(pool);
  }
  // Each clef is anchored to its namesake line. One staff space is 24 SVG units.
  const treble=`<path fill-rule="evenodd" d="M-8 16 C-41 2 -18 -33 9 -21 C41 -7 23 37 -7 29 C-40 22 -33 -12 -14 -29 C4 -46 27 -59 14 -91 C-5 -81 -6 -61 -2 -39 L12 39 C16 66 -17 65 -17 49 C-17 37 1 37 1 49 C1 54 -3 57 -8 57 C4 61 11 51 9 40 L-5 -38 C-10 -65 -10 -91 14 -111 C43 -65 12 -38 -9 -20 C-36 3 -25 25 -5 27 C17 30 25 0 7 -8 C-8 -15 -23 4 -8 16 Z"/>`;
  const bass=`<path d="M-21 1 C-22 -26 8 -31 21 -15 C37 7 8 38 -22 48 L-23 46 C3 33 16 9 11 -12 C7 -29 -14 -23 -18 -7 C-6 -17 5 3 -9 8 C-16 10 -21 7 -21 1Z"/><circle cx="34" cy="-12" r="3.6"/><circle cx="34" cy="12" r="3.6"/>`;
  const marks={
    '1':'<path d="M-5 -22V26 M5 -26V22" stroke="currentColor" stroke-width="2.2"/><path d="M-10 -8L10 -14V-7L-10 -1Z M-10 7L10 1V8L-10 14Z"/>',
    '-1':'<path fill-rule="evenodd" d="M-5 -31H-2.6V-5C11 -17 17 -1 4 7L-5 13ZM-2.6 9C9 -1 5 -12 -2.6 -2Z"/>',
    '0':'<path d="M-6 -23H-4V-7L6 -11V23H4V7L-6 11ZM-4 -2V6L4 3V-5Z" fill-rule="evenodd"/>'
  };
  // A phrase keeps one clef and key. Within each four-note bar, the written
  // accidental is relative to the last occurrence at this exact staff position.
  function phrase(cfg, size, previous) {
    const first=draw(cfg,previous);
    const {clef,k}=first, [lo,hi]=ranges[clef][cfg.range];
    const notes=[], active=new Map();
    for(let i=0;i<size;i++) {
      if(i%4===0)active.clear();
      const last=notes.at(-1);
      const change=cfg.acc==='always'||(cfg.acc==='mix' && Math.random()<.42);
      let note=first;
      if(last) {
        const options=[];
        for(let d=Math.max(lo,last.d-3); d<=Math.min(hi,last.d+3); d++) {
          if(d===last.d)continue;
          const base=active.get(d)??alteration(d,k);
          const possible=change ? (base===0 ? [-1,1] : [0]) : [base];
          for(const a of possible){
            const midi=natural(d)+a;
            if(midi===last.midi)continue;
            const weight=[0,6,3,1][Math.abs(d-last.d)];
            for(let j=0; j<weight;j++)options.push({clef,k,d,a,midi,explicit:change});
          }
        }
        note=pick(options);
      }
      active.set(note.d,note.a);
      notes.push(note);
    }
    return notes;
  }
  function restore(notes,cfg,size) {
    if(!Array.isArray(notes) || notes.length!==size || ![1,4,8].includes(size))return null;
    const restored=[], active=new Map();
    for(const [i,q] of notes.entries()){
      if(i%4===0)active.clear();
      if(!q || !['treble','bass'].includes(q.clef) || !Number.isInteger(q.k)
        || Math.abs(q.k)>(cfg.key==='mixed'?3:7) || !Number.isInteger(q.d) || ![-1,0,1].includes(q.a)
        || (cfg.clef!=='both' && q.clef!==cfg.clef) || (cfg.key!=='mixed' && q.k!==Number(cfg.key))
        || (i && (q.clef!==notes[0].clef || q.k!==notes[0].k)))return null;
      const {clef,k,d,a}=q, [lo,hi]=ranges[clef][cfg.range];
      const explicit=(active.get(d)??alteration(d,k))!==a;
      const midi=natural(d)+a;
      if(d<lo || d>hi || midi===restored.at(-1)?.midi ||
        (cfg.acc==='off' && explicit) || (cfg.acc==='always' && !explicit)) return null;
      restored.push({clef,k,d,a,midi,explicit});
      active.set(d,a);
    }
    return restored;
  }
  const line=(a,b,c,d,w)=>`<path d="M${a} ${b}L${c} ${d}" stroke="currentColor" stroke-width="${w}" />`;
  function clefGlyph(isTreble) {
    return isTreble ? treble + line(-3.4,-39,10.4,39,3) : bass;
  }
  function stave(q,width,blank=false) {
    const t=q.clef==='treble';
    const left=-(width/2)+3, right=-left;
    const pos=q.k>0?[-4,-1,-5,-2,1,-3,0]:[0,-3,1,-2,2,-1,3];
    let out='';
    for(let i=-2;i<=2;i++)out+=line(left,i*24,right,i*24,1.65);
    out+=line(left,-49,left,49,2.1)+line(right,-49,right,49,2.1);
    out+=`<g transform="translate(${left+49} ${t?24:-24})">${clefGlyph(t)}</g>`;
    if(blank)return out;
    for(let i=0;i<Math.abs(q.k);i++)out+=`<g transform="translate(${left+106+i*25} ${(pos[i]+(t?0:2))*12})">${marks[Math.sign(q.k)]}</g>`;
    return out;
  }
  function glyph(q,x,style) {
    const y=((q.clef==='treble'?34:22)-q.d)*12;
    let out='';
    for(let v=72;v<=Math.abs(y);v+=24)out+=line(x-24,v*Math.sign(y),x+24,v*Math.sign(y),2.6);
    const dir=y>0?1:-1;
    return out+`<g class="${style}" transform="translate(${x},${y})">${q.explicit?'<g transform="translate(-38 0)">'+marks[q.a]+'</g>':''}
      <ellipse rx="16.4" ry="11.2" transform="rotate(-23)"/>${line(dir*14.25,dir*-3,dir*14.25,-dir*83,3.2)}</g>`;
  }
  function score(q,width,blank=false) {
    const x=Math.max(0,-width/2+138+Math.abs(q.k)*25+(q.explicit?32:0));
    return stave(q,width,blank)+(blank?'':glyph(q,x,'target'));
  }
  function phraseLayout(notes,px) {
    const prefix=118+Math.abs(notes[0].k)*25;
    const split=notes.length===8 && px<(prefix+8*89)*.78;
    const columns=split?4:notes.length;
    const width=Math.max(prefix+columns*88+32,Math.min(1160,Math.round(px*1.28)));
    const step=(width-prefix-32)/columns;
    const height=split?520:260;
    return {prefix,split,columns,width,step,height};
  }
  function fromPitch(midi){
    const d=Math.floor(midi/12-1)*7+[0,0,1,1,2,3,3,4,4,5,5,6][midi%12];
    const a=midi-natural(d);
    return {d,a,midi,explicit:!!a,k:0,clef:midi<60?'bass':'treble'};
  }
  return {phrase,restore,phraseLayout,draw,natural,alteration,keyName,pitchName,spelled,stave,score,ranges,solfege,fromPitch,clefGlyph,marks};
})();
if(typeof module!=='undefined')module.exports=Music;
