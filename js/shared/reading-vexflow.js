'use strict';

// 読譜練習の出題データから直接VexFlowで描画する。
const VexReading = (() => {
  const keys = ['Cb','Gb','Db','Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#'];
  let loading, rendered;

  function ready() {
    if (!loading) {
      loading = new Promise((resolve,reject)=>{
        if (window.VexFlow) return resolve();
        const script = document.createElement('script');
        script.src = 'js/vendor/vexflow/vexflow-bravura.js';
        script.onload = resolve;
        script.onerror = ()=>{ script.remove(); reject(new Error('VexFlowの読み込みに失敗しました')); };
        document.head.append(script);
      }).then(async()=>{
        const fonts = await document.fonts.load('40px Bravura');
        if (!fonts.length) throw new Error('楽譜フォントを読み込めません');
        return window.VexFlow;
      }).catch(error=>{ loading = null; throw error; });
    }
    return loading;
  }

  // MIDI音高を音名に変換し直すと異名同音が入れ替わるため、出題時の五線位置を使う。
  function spelling(q) {
    const sign = ['b','','#'][q.a+1];
    return {
      key:'cdefgab'[q.d%7]+sign+'/'+Math.floor(q.d/7),
      accidental:q.explicit ? (sign || 'n') : null
    };
  }

  function draw(V,host,notes,layout) {
    // レイアウト上の五線間隔24をVexFlowの10に換算する。
    const width = layout.width*10/24, height = layout.height*10/24;
    const rows = layout.split ? 2 : 1, rowHeight = height/rows;
    const columns = notes.length/rows;
    host.replaceChildren();
    const renderer = new V.Renderer(host,V.Renderer.Backends.SVG);
    renderer.resize(width,height);
    const context = renderer.getContext();
    const svg = host.querySelector('svg');
    // resize() が与える実寸を取り除き、CSSで表示領域に合わせる。
    host.style.width = '';
    svg.style.width = '';
    svg.style.height = '';
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    svg.setAttribute('aria-hidden','true');
    const {clef,k} = notes[0];
    const single = notes.length===1;
    const points = [];
    for (let row=0;row<rows;row++) {
      const cy = rowHeight*(row+.5);
      const bars = columns===8 ? 2 : 1;
      let x = 1.5;
      for (let bar=0;bar<bars;bar++) {
        const end = bars===2 && !bar ? (layout.prefix+4*layout.step)*10/24 : width-1.5;
        const stave = new V.Stave(x,cy-60,end-x);
        if (!bar) {
          stave.addClef(clef);
          if (k) stave.addKeySignature(keys[k+7]);
        } else stave.setBegBarType(V.BarlineType.NONE);
        stave.setContext(context).draw();
        const start = row*columns+bar*4;
        const symbols = notes.slice(start,start+4).map(q=>{
          const {key,accidental} = spelling(q);
          const note = new V.StaveNote({clef,keys:[key],duration:'q',autoStem:true});
          if (accidental) note.addModifier(new V.Accidental(accidental),0);
          return note;
        });
        const voice = new V.Voice().setMode(V.Voice.Mode.SOFT).addTickables(symbols);
        new V.Formatter().joinVoices([voice]).formatToStave([voice],stave,{stave});
        const center = note=>(note.getNoteHeadBeginX()+note.getNoteHeadEndX())/2;
        if (single) symbols[0].setXShift(Math.max(0,width/2-center(symbols[0])));
        voice.draw(context,stave);
        for (const symbol of symbols) points.push({x:center(symbol),y:cy});
        x = end;
      }
    }
    const groups = Array.from(svg.querySelectorAll('.vf-stavenote'));
    if (groups.length!==notes.length) throw new Error('描画された音数が一致しません');
    const marker = document.createElementNS(svg.namespaceURI,'g');
    marker.setAttribute('class','readingMarker');
    marker.innerHTML = '<rect x="-13.3" y="-44.5" width="26.6" height="89" rx="7.5"/><path d="M-3.3 51L0 46L3.3 51Z"/>';
    svg.prepend(marker);
    return {host,notes,width:layout.width,height:layout.height,marker,groups,points};
  }

  // 弾く音が変わったときは譜面を組み直さず、色と目印だけを更新する。
  function show(V,host,notes,index,layout) {
    if (!rendered || rendered.host!==host || rendered.notes!==notes ||
        rendered.width!==layout.width || rendered.height!==layout.height) {
      rendered = draw(V,host,notes,layout);
    }
    const {marker,groups,points} = rendered;
    groups.forEach((group,i)=>{
      group.classList.toggle('played',i<index);
      group.classList.toggle('target',i===index);
      group.classList.toggle('ahead',i>index);
    });
    if (notes.length===1 || !points[index]) marker.setAttribute('display','none');
    else {
      marker.removeAttribute('display');
      marker.setAttribute('transform',`translate(${points[index].x} ${points[index].y})`);
    }
  }

  return {ready,show,spelling};
})();
if (typeof module!=='undefined') module.exports = VexReading;
