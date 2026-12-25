'use strict';

// ハノンのプレビューまたは演奏時にOSMDを読み込む。
const Engraving = (() => {
  let loading;
  function ready() {
    if (window.opensheetmusicdisplay) return Promise.resolve();
    if (!loading) loading = new Promise((resolve,reject)=>{
      const script = document.createElement('script');
      script.src = 'js/vendor/osmd/opensheetmusicdisplay.min.js';
      script.onload = resolve;
      script.onerror = ()=>{
        script.remove();
        loading = null;
        reject(new Error('OSMDの読み込みに失敗しました'));
      };
      document.head.append(script);
    });
    return loading;
  }

  // OSMD の時間軸を一度走査して SVG の音符と関連付ける。休符の区間も位置に含める。
  function indexNotes(osmd,piece,firstBar) {
    const base = piece.bars[firstBar].tick, whole = piece.ticksPerQuarter*4;
    const cursor = osmd.cursor;
    cursor.reset();
    const first = cursor.Iterator.CurrentSourceTimestamp.RealValue;
    for (let i=0;!cursor.Iterator.EndReached && i<piece.length*2;i++) {
      const start = base+Math.round((cursor.Iterator.CurrentSourceTimestamp.RealValue-first)*whole);
      for (const note of cursor.GNotesUnderCursor()) {
        const group = note.getSVGGElement();
        if (!group) continue;
        group.dataset.start = start;
        group.dataset.end = start+Math.round(note.sourceNote.Length.RealValue*whole);
      }
      cursor.next();
    }
  }

  // OSMDの実際の小節位置に背景と番号を付ける。第60番の前半・後半が
  // 1小節にまとまるときは、どちらの拍でも同じ小節を強調する。
  function captions(svg,system,piece,first,end,gap) {
    const parts = piece.partsPerBar || 1;
    const {width,height} = svg.viewBox.baseVal;
    const font = Math.max(10,Math.min(14,gap*1.1))*10/gap;
    const top = font*1.7;
    // 狭い画面の拡大表示でも端の記号や数字が欠けないよう余白を残す。
    const pad = 3;
    svg.setAttribute('viewBox',`-${pad} -${top+pad} ${width+pad*2} ${height+top+pad*2}`);
    const layer = document.createElementNS(svg.namespaceURI,'g');
    let index = first;
    for (const [measure] of system.GraphicalMeasures) {
      const box = measure.PositionAndShape;
      const x = box.AbsolutePosition.x*10, w = box.Size.width*10;
      const bar = piece.bars[index];
      const until = Math.min(end,bar.number*parts);
      const label = bar.number+(parts>1 && until-index===1 ? (index%parts ? ' 後半' : ' 前半') : '')
        +(bar.label ? '　'+bar.label : '');
      const group = document.createElementNS(svg.namespaceURI,'g');
      group.dataset.measure = index;
      group.dataset.until = until;
      group.innerHTML = `<rect class="measure-bg" x="${x}" width="${w}" height="${height}" rx="7"/>
        <path class="pointer" d="M${x+2} ${-.92*font}h${.76*font}l-${.38*font} ${.53*font}Z"/>
        <text class="number" x="${x+font*1.12}" y="${-.38*font}" fill="currentColor" font-weight="600" font-size="${font}"></text>`;
      const text = group.querySelector('text');
      text.textContent = label;
      if (label.length*font>w-font*1.3) {
        text.setAttribute('textLength',Math.max(1,w-font*1.3));
        text.setAttribute('lengthAdjust','spacingAndGlyphs');
      }
      layer.append(group);
      index = until;
    }
    svg.prepend(layer);
  }

  async function render(piece,{first,end,hand,fingers,width,gap,labels=false,preview=false}) {
    await ready();
    const holder = document.createElement('div');
    holder.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;left:0;top:0;width:${width}px`;
    document.body.append(holder);
    let osmd;
    try {
      osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay(holder,{
        backend:'svg', autoResize:false, keepWarm:false, drawTitle:false, drawComposer:false,
        drawCredits:false, drawPartNames:false, drawPartAbbreviations:false,
        drawMeasureNumbers:false,
        drawFingerings:fingers, fingeringPosition:'aboveorbelow', followCursor:false,
        drawMetronomeMarks:false, stretchLastSystemLine:true, defaultColorMusic:'#24223a'
      });
      Object.assign(osmd.EngravingRules,{
        PageTopMargin:1,PageTopMarginNarrow:1,PageBottomMargin:1,PageLeftMargin:1.5,
        PageRightMargin:1.5,SystemLeftMargin:0,SystemRightMargin:0,
        FingeringPositionFromXML:true,RenderPedals:true
      });
      await osmd.load(piece.excerpt(first,end,hand,fingers));
      osmd.Zoom = gap/10;
      for (let attempt=0;attempt<12;attempt++) {
        osmd.render();
        if (osmd.GraphicSheet.MusicPages[0].MusicSystems.length===1) break;
        osmd.Zoom *= .9;
      }
      const svg = holder.querySelector('svg');
      const systems = osmd.GraphicSheet.MusicPages[0].MusicSystems;
      if (!svg || systems.length!==1) throw new Error('楽譜を1段に配置できません');
      if (!preview) indexNotes(osmd,piece,first);
      if (labels) captions(svg,systems[0],piece,first,end,osmd.Zoom*10);
      svg.classList.add('engraved');
      svg.setAttribute('role','img');
      svg.removeAttribute('height');
      svg.removeAttribute('width');
      svg.remove();
      return svg;
    } finally {
      osmd?.dispose();
      holder.remove();
    }
  }

  return {render};
})();
