'use strict';

(() => {
  // 小さな記譜例は、端末に音楽用フォントがなくても読めるように描く。
  const picture = body => '<svg viewBox="0 0 56 48" fill="currentColor" aria-hidden="true">'+body+'</svg>';
  const lines = '<path d="M3 12h50M3 18h50M3 24h50M3 30h50M3 36h50" stroke="currentColor" opacity=".55"/>';
  const clef = treble => picture(lines+'<g transform="translate(28 '+(treble?30:18)+') scale(.25)">'+Music.clefGlyph(treble)+'</g>');
  function note(value,dotted=false) {
    let shape = '<ellipse cx="24" cy="34" rx="6.2" ry="4.1" transform="rotate(-20 24 34)"';
    shape += value<=2 ? ' fill="none" stroke="currentColor" stroke-width="2.3"/>' : '/>';
    if (value>1) shape += '<path d="M29 33V7" stroke="currentColor" stroke-width="2"/>';
    for (let i=8;i<=value;i*=2) {
      shape += '<path d="M28 '+(i===8?6:14)+'q2 6 7 10 6 5 1 12 2-8-8-12Z"/>';
    }
    if (dotted) shape += '<circle cx="37" cy="33" r="2.3"/>';
    return picture(shape);
  }
  function keys(x) {
    return picture('<rect x="4" y="8" width="48" height="32" rx="3" fill="white" stroke="currentColor" stroke-width="1.5"/>'+
      '<path d="M11 8v32M18 8v32M25 8v32M32 8v32M39 8v32M46 8v32" stroke="currentColor"/>'+
      '<path d="M8 8h5.5v19H8zM15.5 8H21v19h-5.5zM29 8h5.5v19H29zM36.25 8h5.5v19h-5.5zM43.5 8H49v19h-5.5z"/>'+
      '<circle cx="'+x+'" cy="'+(x===11?21:34)+'" r="2.5" fill="'+(x===11?'white':'currentColor')+'"/>');
  }
  const bar = picture(lines+'<path d="M6 11v26M50 11v26" stroke="currentColor" stroke-width="2"/>');
  const repeat = picture(lines+'<path d="M36 11v26" stroke="currentColor" stroke-width="2"/><path d="M40 11h5v26h-5z"/><circle cx="29" cy="21" r="1.8"/><circle cx="29" cy="27" r="1.8"/>');
  const dots = picture('<ellipse cx="26" cy="31" rx="7" ry="4.5" transform="rotate(-20 26 31)"/><path d="M32 30V6" stroke="currentColor" stroke-width="2"/><circle cx="26" cy="42" r="2"/>');

  // 第1線を0とし、線から間へ進むごとに1を足す。調号・臨時記号のない譜例。
  function readingStaff(treble,steps,anchor) {
    const label=treble?'ト音':'ヘ音';
    const bottom=treble?30:18; // ミ（E4）とソ（G2）
    const names=steps.map(step=>Music.solfege[(bottom+step)%7]);
    const spacing=Math.min(76,164/(steps.length-1));
    const notes=steps.map((step,i)=>{
      const x=148+(i-(steps.length-1)/2)*spacing, y=74-6*step;
      const tone=anchor===undefined || i===anchor ? 'var(--violet)' : 'var(--ink)';
      const ledger=step<=-2 || step>=10
        ? `<path d="M-12 ${step<=-2?86:14}h24" stroke="currentColor" stroke-width="1.5"/>` : '';
      return `<g transform="translate(${x} 0)" fill="${tone}">
        ${ledger}
        <ellipse cy="${y}" rx="8" ry="5.4" transform="rotate(-19 0 ${y})"/>
        <text class="readingName" y="112">${names[i]}</text>
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 256 122" role="img" aria-label="${label}記号、${names.join('、')}">
      <path d="M8 26h240M8 38h240M8 50h240M8 62h240M8 74h240" stroke="currentColor" opacity=".65"/>
      <g transform="translate(29 ${treble?62:38}) scale(.5)" fill="currentColor">${Music.clefGlyph(treble)}</g>
      <text x="29" y="111" font-size="13" fill="currentColor">${label}</text>
      ${notes}
    </svg>`;
  }

  function examples(treble,bass=treble,anchor) {
    return {html:readingStaff(true,treble,anchor)+readingStaff(false,bass,anchor)};
  }

  // ハ長調を0として、完全5度上がるごとに五線上の音名は4つ先に進む。
  const signatures=Array.from({length:15},(_,index)=>{
    const k=index-7;
    const root=(4*k+28)%7;
    const minor=(root+5)%7;
    const sign=degree=>['♭','','♯'][Music.alteration(degree,k)+1];
    const minorName=['変','','嬰'][Music.alteration(minor,k)+1]+'ハニホヘトイロ'[minor]+'短調';
    const major=Music.keyName(k).split(' ')[0];
    const label=k===0?'調号なし':(k>0?'♯':'♭')+Math.abs(k)+'個';
    const pitchCode=degree=>'CDEFGAB'[degree]+sign(degree);
    return {k,root,minor,major,minorName,label,
      majorCode:pitchCode(root),minorCode:pitchCode(minor)+'m'};
  });

  // 同じ鍵盤を使う異名同音の調は同じ扇形に置く。下側の3区画だけ表記が2通りある。
  function circleIndex(position,selected) {
    const k=signatures[selected].k;
    if (position===5 && k===-7) return 0;
    if (position===7 && k===7) return 14;
    const flatSide=position>6 || (position===6 && k<0);
    return 7+position-(flatSide?12:0);
  }

  function wheelContents(selected,mode) {
    const key=signatures[selected];
    const point=(r,angle)=>[Math.sin(angle)*r,-Math.cos(angle)*r].map(n=>n.toFixed(2));
    function sector(position,ring) {
      const index=circleIndex(position,selected);
      const item=signatures[index];
      const major=ring==='major';
      const name=major?item.major:item.minorName;
      const code=major?item.majorCode:item.minorCode;
      const on=index===selected && ring===mode;
      const angle=position*Math.PI/6;
      const start=angle-Math.PI/12, end=angle+Math.PI/12;
      const outer=major?177:120, inner=major?120:63;
      const [x,y]=point((outer+inner)/2,angle);
      // 全角のフラットを使う端末でも、内側の調名が扇形から出ないようにする。
      const fit=code.includes('♭')?' textLength="'+(major?27:34)+'" lengthAdjust="spacingAndGlyphs"':'';
      const path=`M${point(outer,start)}A${outer} ${outer} 0 0 1 ${point(outer,end)}
        L${point(inner,end)}A${inner} ${inner} 0 0 0 ${point(inner,start)}Z`;
      return `<g class="fifth ${ring}${index===selected?' paired':''}" role="button"
          data-position="${position}" data-index="${index}" data-mode="${ring}"
          aria-label="${name}（${code}）、${item.label}" aria-pressed="${on}" tabindex="${on?0:-1}">
        <title>${name}（${code}）　${item.label}</title>
        <path d="${path}"/>
        <text x="${x}" y="${y}" dy=".35em"${fit}>${code}</text>
      </g>`;
    }
    const pieces=Array.from({length:12},(_,i)=>sector(i,'major')+sector(i,'minor')).join('');
    return `<circle r="178" fill="white"/>${pieces}
      <g class="wheelCenter" aria-hidden="true">
        <text y="-17" class="wheelCode">${mode==='major'?key.majorCode:key.minorCode}</text>
        <text y="10">${mode==='major'?key.major:key.minorName}</text>
        <text y="35" class="wheelCount">${key.label}</text>
      </g>`;
  }

  function alternateKey(index,mode) {
    const k=signatures[index].k;
    if (Math.abs(k)<5) return '';
    const alternative=index-12*Math.sign(k);
    const other=signatures[alternative];
    return `<button type="button" class="alternateKey" data-index="${alternative}">
      同じ鍵盤の${mode==='major'?other.major:other.minorName}（${other.label}）に切替
    </button>`;
  }

  function scaleRow(tonic,k,name,code,mode,selected) {
    let notes='';
    for (let i=0;i<8;i++) {
      const degree=(tonic+i)%7;
      const alter=Music.alteration(degree,k);
      const pitch=Music.solfege[degree]+['♭','','♯'][alter+1];
      notes+=alter ? '<strong>'+pitch+'</strong>' : '<span>'+pitch+'</span>';
    }
    return `<div class="keyScale ${mode}" aria-current="${selected}">
      <b>${name} <small>${code}</small></b><div>${notes}</div>
    </div>`;
  }

  function signatureDetails({k,root,minor,major,minorName,majorCode,minorCode},mode) {
    const sign=k>0?'♯':'♭';
    const affected=[...(k>0?'FCGDAEB':'BEADGCF')].slice(0,Math.abs(k))
      .map(letter=>Music.solfege['CDEFGAB'.indexOf(letter)]+sign);
    const change=k===0?'調号で変わる音はありません。':k>0?'半音上げる音':'半音下げる音';
    const noteList=affected.map(pitch=>'<b>'+pitch+'</b>').join('');
    const explanation=k===0?'ハ長調の長音階とイ短調の自然短音階は、どちらも白鍵だけで弾けます。'
      : k===1?'ソから白鍵だけで上がると、ミからファが半音です。ファを半音上げると、ミからファ♯が全音、ファ♯からソが半音になります。'
      : k===-1?'ファから白鍵だけで上がると、ラからシが全音です。シを半音下げると、ラからシ♭が半音、シ♭からドが全音になります。'
      : k>0?'最後の'+affected.at(-1)+'から半音上の'+Music.solfege[root]+(Music.alteration(root,k)?'♯':'')+'が、'+major+'の主音です。'
      : '右から2番目の'+affected.at(-2)+'が、'+major+'の主音です。';
    const naturalKeys={'ミ♯':'ファ','シ♯':'ド','ド♭':'シ','ファ♭':'ミ'};
    const whiteKeys=affected.filter(pitch=>naturalKeys[pitch]).map(pitch=>pitch+'は'+naturalKeys[pitch]+'の白鍵');
    const staves=['treble','bass'].map(clef=>{
      const title=clef==='treble'?'ト音記号':'ヘ音記号';
      return `<svg viewBox="-150 -97 300 191" role="img" aria-label="${title}、${affected.join('、')||'調号なし'}">
        ${Music.stave({clef,k},300)}
      </svg>`;
    }).join('');
    const isMajor=mode==='major';
    const majorRow=scaleRow(root,k,major,majorCode,'major',isMajor);
    const minorRow=scaleRow(minor,k,minorName,minorCode,'minor',!isMajor);
    const guidance=isMajor?explanation:
      `${minorName}の主音は${Music.solfege[minor]}${['♭','','♯'][Music.alteration(minor,k)+1]}です。平行調の${major}と同じ調号を使います。`;
    return `${isMajor?majorRow+minorRow:minorRow+majorRow}
      <div class="signatureExample">
        <div class="signatureStaves">${staves}</div>
        <div class="keyChanges"><span>${change}</span>${noteList}</div>
      </div>
      <p class="signatureText">${guidance}${whiteKeys.length?whiteKeys.join('、')+'です。':''}</p>`;
  }

  function signatureLesson(index,mode) {
    const options=signatures.map(({label,major,minorName},i)=>
      `<option value="${i}"${i===index?' selected':''}>${label}　${major}／${minorName}</option>`).join('');
    return `<div class="signatureLesson">
      <div class="fifthsFigure">
        <svg id="fifthsWheel" viewBox="-180 -180 360 360" role="group" aria-label="五度圏。左右キーで調を移動し、上下キーで長調と短調を切り替えます">
          ${wheelContents(index,mode)}
        </svg>
        <div class="wheelLegend"><span class="major">外側・長調</span><span class="minor">内側・短調</span></div>
      </div>
      <div class="signaturePanel">
        <div class="signatureControls">
          <button type="button" id="previousSignature" aria-label="前の調号" ${index===0?'disabled':''}>‹</button>
          <select id="signatureChoice" aria-label="調号を選ぶ">${options}</select>
          <button type="button" id="nextSignature" aria-label="次の調号" ${index===signatures.length-1?'disabled':''}>›</button>
        </div>
        <div id="signatureChart" aria-live="polite">${signatureDetails(signatures[index],mode)}</div>
      </div>
      <div class="signatureFooter">
        <span>短調は自然短音階で表示しています。</span>
        <span id="alternateKey">${alternateKey(index,mode)}</span>
      </div>
    </div>`;
  }

  // 用語、読み・原語、記譜例、説明、検索用の別名、音名を隠したときの問い（読譜のみ）。
  const topics = {
    '楽譜': [
      ['ト音記号','とおんきごう',clef(true),'渦が囲む下から2本目の線がソ（G4）です。右手の譜面によく使います。','高音部記号 treble clef 𝄞'],
      ['ヘ音記号','へおんきごう',clef(false),'2つの点に挟まれた下から4本目の線がファ（F3）です。左手の譜面によく使います。','低音部記号 bass clef 𝄢'],
      ['五線','ごせん',picture(lines),'音の高さを表す5本の線です。線の上と線の間を、下から上へ順に読むと音が一つずつ高くなります。','五線譜 staff'],
      ['加線','かせん',picture(lines+'<path d="M17 42h22" stroke="currentColor" stroke-width="1.6"/><ellipse cx="28" cy="42" rx="5" ry="3.2" transform="rotate(-20 28 42)"/>'),'五線からはみ出す音に足す短い線です。ト音記号の五線の下に1本足した線上の音が、中央のドです。','ledger line'],
      ['大譜表','だいふひょう',picture('<g transform="translate(4 -4) scale(.85 .6)">'+lines+'</g><g transform="translate(4 23) scale(.85 .6)">'+lines+'</g><path d="M6 3v42" stroke="currentColor" stroke-width="2"/>'),'上下の五線をひと組にした譜表です。縦に揃った音は同時に弾きます。音部記号は途中で変わることもあります。','grand staff 両手'],
      ['シャープ','sharp','♯','元の音から半音上げます。ドに付いたらすぐ右の黒鍵、ミに付いたらファの白鍵を弾きます。','嬰記号 えいきごう #'],
      ['フラット','flat','♭','元の音から半音下げます。シに付いたらすぐ左の黒鍵、ドに付いたらシの白鍵を弾きます。','変記号 へんきごう'],
      ['ナチュラル','natural','♮','シャープやフラットの効き目を取り消します。ファ♯に付くと、白鍵のファに戻ります。','本位記号 ほんいきごう'],
      ['調号','ちょうごう','♯♯','音部記号の右に並ぶ♯や♭です。調号が変わるまで、どの高さでも同じ音名に効きます。♯が1つならファを半音上げます。','key signature'],
      ['臨時記号','りんじきごう','♭♮','音符の左に付く♯・♭・♮などです。通常はその小節内の同じ高さの音に、別の記号が付くまで効きます。','accidental'],
      ['小節','しょうせつ',bar,'縦の小節線で区切った楽譜のひとまとまりです。4分の4拍子なら、通常は四分音符4つ分の長さです。','小節線 bar measure'],
      ['反復記号','はんぷくきごう',repeat,'右側に太い線がある記号で、対応する開始記号まで戻ります。開始記号がないときは曲の冒頭に戻ります。','繰り返し リピート repeat'],
      ['オクターブ記号','ottava','8va','五線の上の8vaは、線で示された範囲を1オクターブ高く弾きます。五線の下の8vbなら1オクターブ低く弾きます。','8vb オッターヴァ']
    ],
    '読譜': [
      ['線の音','せんのおと',examples([0,2,4,6,8]),
        '音符の丸い部分（符頭）の真ん中を線が通ります。いちばん下が第1線です。下から順に、ト音記号はミ・ソ・シ・レ・ファ、ヘ音記号はソ・シ・レ・ファ・ラです。',
        'せんの音 線上の音 せんじょうの音 第1線 第2線 第3線 第4線 第5線 五線 ふとう',
        'いちばん下の第1線から順に、5つの音を声に出しましょう。次は一番上の線から下へ読んでみましょう。'],
      ['間の音','かんのおと',examples([1,3,5,7]),
        '符頭が線と線の間に収まります。いちばん下のすき間が第1間です。下から順に、ト音記号はファ・ラ・ド・ミ、ヘ音記号はラ・ド・ミ・ソです。',
        'かんの音 あいだのおと 線の間 第1間 第2間 第3間 第4間 五線',
        '線と線の間にある4つの音を下から読みましょう。ト音記号では第1間のファ、ヘ音記号では第1間のラが出発点です。'],
      ['基準音を決める','きじゅんおん',examples([-2,2],[6,10]),
        'まず、ト音記号の渦が囲む第2線のソ（G4）と、ヘ音記号の点に挟まれた第4線のファ（F3）を覚えます。譜例のドはどちらも中央のド（C4）。鍵盤で同じドを弾いて確かめましょう。',
        '目印 目じるし 基準の音 ランドマーク 加線 相対的に読む 覚え方',
        '両方の譜例から中央のドを探しましょう。残る2つの音は、ト音記号の渦とヘ音記号の2つの点が目印です。'],
      ['隣の音を読む（2度）','にど',examples([1,2,3],[5,6,7],1),
        '紫の基準音から、すぐ上の間とすぐ下の間を見ます。ト音のソから上へ進むとラ、下へ進むとファ。ヘ音のファから上はソ、下はミです。線から隣の間へ、間から隣の線へ進むと2度です。',
        'となりの音 二度 音程 基準音 順次進行 相対的に読む 上行 下行',
        '紫の音はト音のソ、ヘ音のファです。そのすぐ上と下の間にある音を、それぞれ言ってみましょう。'],
      ['ひとつ飛ばしで読む（3度）','さんど',examples([0,2,4],[4,6,8],1),
        '線から隣の線へ、間から隣の間へ進むと、音名を1つ飛ばす3度です。紫のソから上の線へ飛ぶとシ、下の線ならミ。ヘ音のファから上の線はラ、下の線はレです。',
        '一つ飛ばし 1つ飛ばし 三度 音程 跳躍進行 相対的に読む 基準音',
        '紫の音はト音のソ、ヘ音のファです。音名を1つ飛ばして、上の線と下の線の音を読んでみましょう。'],
      ['加線を中央のドから読む','かせん',examples([-3,-2,-1],[9,10,11],1),
        'ト音では五線の下、ヘ音では五線の上に1本足した線が中央のド（C4）です。紫のドのすぐ下はシ、すぐ上はレ。どちらの譜例でも同じ3つの鍵盤を弾きます。',
        'かせんのおと 上加線 下加線 真ん中のド 基準音 相対的に読む',
        '紫の音は中央のドです。加線のすぐ下と上の音を読んで、どちらの譜例も同じ鍵盤で弾けるか試しましょう。'],
      ['音の動きをまとめて読む','おとのうごき',examples([2,2,3,4,3],[6,6,7,8,7],0),
        '最初の音を決めたら「同じ音、上、上、下」と目でたどります。ソから始めてもファから始めても、動きは同じです。調号や臨時記号がある曲では、弾く鍵盤が変わる音も確認します。',
        'まとまり 音型 相対的に覚える 読譜のコツ 上行 下行 同音 フレーズ',
        '紫のソまたはファから始めます。同じ高さが続くところと、上がってから下がるところを探し、5音を続けて読みましょう。'],
      ['一音先を読む','さきよみ',examples([2,3,2,0],[6,7,6,4],0),
        '紫の音を弾いている間に、次の音が上か下か、隣かひとつ飛ばしかを見ます。ゆっくり4音を弾き、慣れたら「読譜」タブで「音名を表示」を外して、最後の跳び方を確かめましょう。',
        '先読み 先を読む 初見 視奏 練習方法 4音 フレーズ',
        'ト音はソ、ヘ音はファから始めます。1音先を見ながらゆっくり弾きましょう。最後の2音は隣同士ですか、ひとつ飛ばしですか？']
    ],
    '音楽理論': [
      ['五度圏','ごどけん',signatureLesson,
        '外側の長調と内側の短調は、同じ調号を使うペアです。Cから時計回りに完全5度ずつ進むと♯が、反時計回りに進むと♭が1個ずつ増えます。円の中の調名を選んでみましょう。',
        '五度圏 5度圏 サークルオブフィフス circle of fifths 平行調 調号の仕組み 調号のしくみ ちょうごう ちょうごうのしくみ key signature シャープ フラット '+signatures.map(s=>[s.label,s.major,s.minorName,s.majorCode,s.minorCode].join(' ')).join(' ')],
      ['調号の仕組み','ちょうごう','♯♭',
        '長音階は、全音（半音2つ分）と半音を「全・全・半・全・全・全・半」の順に並べます。出発点を変えてもこの間隔を保つために、必要な♯や♭を音部記号の右にまとめて書いたものが調号です。',
        '調号のしくみ ちょうごうのしくみ key signature シャープ フラット'],
      ['調号が効く範囲','ちょうごうのはんい','♯♭',
        '調号は小節線を越えて、同じ音名のすべての高さに効きます。ト長調なら、右手の高いファも左手の低いファもファ♯です。調号が変わるところで新しい指定に切り替えます。',
        '有効範囲 オクターブ 両手'],
      ['調号と臨時記号','りんじきごう','♮',
        'ト長調でファに♮が付いたら、そのファは白鍵です。通常、その小節の同じ高さのファにだけ効き、次の小節ではファ♯に戻ります。タイでつないだ音は、そのままの高さで伸ばします。',
        'ナチュラル 本位記号 取り消し 小節線'],
      ['♯が付く順番','シャープ','♯',
        'ファ・ド・ソ・レ・ラ・ミ・シの順に増えます。♯が3個ならファ・ド・ソを半音上げます。最後のソ♯から半音上はラなので、長調ならイ長調です。',
        '調号の覚え方 シャープの順番 嬰記号 長調の見分け方'],
      ['♭が付く順番','フラット','♭',
        'シ・ミ・ラ・レ・ソ・ド・ファの順で、♯とは逆です。2個以上なら右から2番目の♭が長調の主音です。例えば♭が3個ならミ♭が主音の変ホ長調。1個だけならヘ長調です。',
        '調号の覚え方 フラットの順番 変記号 長調の見分け方'],
      ['調と主音','ちょう・しゅおん','Key',
        '音楽の中心になり、そこへ戻ると落ち着いて聞こえる音を主音と呼びます。どの音を主音に、どんな音階をもとにしているかで調が決まります。ハ長調の主音はド、イ短調の主音はラです。',
        '調性 キー tonic'],
      ['長音階','ちょうおんかい','全・半',
        '全音は半音2つ分、半音はすぐ隣の鍵盤までの距離です。長音階の半音は3番目と4番目、7番目と8番目の間です。ハ長調ではミとファ、シとドが半音になります。',
        '長調 メジャースケール major scale 全全半全全全半'],
      ['自然短音階','しぜんたんおんかい','短調',
        '主音から「全・半・全・全・半・全・全」の順に進みます。イ短調ならラ・シ・ド・レ・ミ・ファ・ソ・ラです。短調の曲では、主音へ進む直前の音を半音上げることもあります。',
        '短音階 マイナースケール minor scale 短調 全半全全半全全'],
      ['平行調','へいこうちょう','C / Am',
        '同じ調号を使う長調と短調の組です。長調の主音から半音3つ分下がると、平行調の短調の主音になります。調号だけでは長調か短調か決まらないので、曲の終わりの音や和音も手がかりにします。',
        '関係調 調の見分け方 relative key'],
      ['同主調','どうしゅちょう','C / Cm',
        '主音が同じ長調と短調です。ハ長調とハ短調はどちらもドが主音ですが、ハ長調は調号なし、ハ短調は♭が3個付きます。',
        '関係調 parallel key'],
      ['音程','おんてい','3度',
        '2つの音の高さの隔たりです。ド・レ・ミと両端を含めて数えると、ドからミは3度です。半音4つ分のドとミは長3度、半音3つ分のドとミ♭は短3度です。',
        '度数 長三度 短三度 interval'],
      ['三和音','さんわおん','C',
        'ある音の上に3度ずつ音を重ねて作る和音です。ド・ミ・ソは長三和音で、真ん中のミを半音下げてド・ミ♭・ソにすると短三和音になります。',
        '3和音 コード トライアド triad'],
      ['主要三和音','しゅようさんわおん','Ⅰ Ⅳ Ⅴ',
        '音階の1番目、4番目、5番目の音を土台にした三和音です。ハ長調ならド・ミ・ソ（C）、ファ・ラ・ド（F）、ソ・シ・レ（G）。C→F→G→Cと弾いて、最後に落ち着く響きを聴いてみましょう。',
        'コード進行 主和音 下属和音 属和音 トニック サブドミナント ドミナント']
    ],
    '音と鍵盤': [
      ['中央のド','ちゅうおうのド',keys(7.5),'鍵盤の中央付近で、2つ並んだ黒鍵のすぐ左にある白鍵です。ClavioHubではC4と表示します。','C4 middle C 真ん中のド'],
      ['白鍵','はっけん',keys(14.5),'手前まで伸びている白い鍵盤です。ドから右へ順に、レ・ミ・ファ・ソ・ラ・シと並びます。','はくけん 白い鍵盤'],
      ['黒鍵','こっけん',keys(11),'白鍵の奥にある黒い鍵盤です。2つと3つのまとまりが交互に並び、3つ組のすぐ左の白鍵がファです。','黒い鍵盤'],
      ['音名','おんめい','ABC','ド・レ・ミ・ファ・ソ・ラ・シは、英語の音名でC・D・E・F・G・A・Bです。C4の数字はオクターブの位置を表します。','階名 ドレミ ハニホヘトイロ'],
      ['半音','はんおん','½','白鍵と黒鍵を含めて、すぐ隣の鍵盤までの音の隔たりです。ミとファ、シとドは白鍵同士でも半音です。','semitone'],
      ['全音','ぜんおん','1','半音2つ分の隔たりです。ドとレの間には黒鍵が1つあり、ドからレまでが全音です。','whole tone'],
      ['オクターブ','octave','8度','あるドから次のドまでのように、同じ音名で12半音離れた音程です。C4の1オクターブ上はC5です。','完全八度 8度'],
      ['音階','おんかい','C→C','ある決まりで音を高さの順に並べたものです。ドから次のドまで白鍵だけを順に弾くとハ長調の音階になります。','スケール scale 長音階'],
      ['和音','わおん',picture('<g transform="rotate(-16 28 24)"><ellipse cx="28" cy="15" rx="7" ry="4"/><ellipse cx="28" cy="24" rx="7" ry="4"/><ellipse cx="28" cy="33" rx="7" ry="4"/></g>'),'複数の異なる高さの音を一緒に響かせます。ド・ミ・ソを同時に弾くと、Cの長三和音になります。','コード chord']
    ],
    'リズム': [
      ['拍子','ひょうし','4/4','下の数字は基準になる音符、上の数字はその音符が1小節に入る数です。3/4なら四分音符3つ分です。','拍子記号 4分の4拍子 3/4'],
      ['8分の6拍子','はちぶんのろくびょうし','6/8','1小節が八分音符6つ分です。3つずつまとめ、付点四分音符を1拍として大きく2拍で数えるのが一般的です。','八分の六拍子 複合拍子'],
      ['四分音符','しぶおんぷ',note(4),'四分の四拍子で1拍の長さです。メトロノームを四分音符に合わせたとき、クリックから次のクリックまでが1拍です。','4分音符 ♩ quarter note'],
      ['二分音符','にぶおんぷ',note(2),'四分音符2つ分の長さです。四分の四拍子では2拍伸ばします。','2分音符 half note'],
      ['全音符','ぜんおんぷ',picture('<ellipse cx="28" cy="24" rx="10" ry="6.5"/><ellipse cx="28" cy="24" rx="4" ry="5.5" fill="white" transform="rotate(-24 28 24)"/>'),'四分音符4つ分の長さです。四分の四拍子では1小節いっぱい伸ばします。','whole note'],
      ['八分音符','はちぶおんぷ',note(8),'四分音符の半分の長さです。四分音符1拍の間に2つ、均等に入ります。','8分音符 ♪ eighth note'],
      ['十六分音符','じゅうろくぶおんぷ',note(16),'四分音符の4分の1の長さです。四分音符1拍の間に4つ、均等に入ります。','16分音符 sixteenth note'],
      ['付点','ふてん',note(4,true),'音符や休符の右の点です。元の長さの半分を足します。付点四分音符は八分音符3つ分です。','付点音符 dotted'],
      ['休符','きゅうふ',picture('<path d="M22 6l13 11-5 8 6 8q-15-6-9 10-13-13 4-13l-9-9 6-7z"/>'),'音を休む長さを示します。図の四分休符は四分音符と同じ長さです。休んでいる間も拍を数えます。','四分休符 4分休符 rest'],
      ['三連符','さんれんぷ','3','同じ長さの音符が通常2つ入る時間を3等分して弾きます。八分音符の三連符なら、四分音符1拍に3つ入ります。','3連符 triplet'],
      ['弱起','じゃっき',picture(lines+'<ellipse cx="14" cy="30" rx="4.5" ry="3"/><ellipse cx="40" cy="24" rx="4.5" ry="3"/><path d="M18 30V12M44 24V6M28 12v24" stroke="currentColor" stroke-width="1.8"/>'),'最初の強拍より前に曲が始まることです。弾き始める前の拍も心の中で数えておくと、次の小節に入りやすくなります。','アウフタクト pickup']
    ],
    '強弱・速度': [
      ['ピアノ','piano','p','弱く弾きます。音を小さくしても、旋律のつながりが聞こえるように意識します。','弱く 強弱記号'],
      ['フォルテ','forte','f','強く弾きます。前後の音量と比べて、はっきり響かせたい場所を確かめます。','強く 強弱記号'],
      ['メゾピアノ','mezzo piano','mp','やや弱く弾きます。ピアノ（p）よりも少し大きな音量が目安です。','メッゾピアノ 強弱記号'],
      ['メゾフォルテ','mezzo forte','mf','やや強く弾きます。フォルテ（f）よりも少し控えめな音量が目安です。','メッゾフォルテ 強弱記号'],
      ['ピアニッシモ','pianissimo','pp','とても弱く弾きます。ピアノ（p）よりもさらに小さな音です。','強弱記号'],
      ['フォルティッシモ','fortissimo','ff','とても強く弾きます。フォルテ（f）よりもさらに大きな音です。','強弱記号'],
      ['クレッシェンド','crescendo',picture('<path d="M49 13 7 24l42 11" stroke="currentColor" stroke-width="2.2" fill="none"/>'),'だんだん強く弾きます。記号の開く方向に向かって、少しずつ音量を上げます。','cresc. < 強弱記号'],
      ['デクレッシェンド','decrescendo',picture('<path d="M7 13 49 24 7 35" stroke="currentColor" stroke-width="2.2" fill="none"/>'),'だんだん弱く弾きます。dim.（ディミヌエンド）も、音量を少しずつ下げる指示です。','decresc. dim. > diminuendo 強弱記号'],
      ['テンポ','tempo','BPM','曲を弾く速さです。BPMは1分あたりの拍数です。♩＝60なら四分音符1つが1秒です。','速さ メトロノーム 拍 速度記号'],
      ['アレグロ','allegro','Allegro','速く、快活に弾きます。曲の拍子や雰囲気に合わせて、軽快さを保てる速さを探します。','速度記号'],
      ['アンダンテ','andante','Andante','歩くような落ち着いた速さで弾きます。拍の流れを感じながら旋律をつなげます。','速度記号'],
      ['リタルダンド','ritardando','rit.','だんだん遅く弾きます。拍と拍の間を少しずつ広げます。','速度記号'],
      ['ア・テンポ','a tempo','a tempo','一時的に速さを変えたあと、それまでのテンポに戻します。','アテンポ 速度記号']
    ],
    '奏法': [
      ['指番号','ゆびばんごう','1–5','左右の手とも親指が1、人差し指が2、中指が3、薬指が4、小指が5です。左手で低いドから順に上がるときは、5から始めることがあります。','運指 フィンガリング 指使い'],
      ['レガート','legato','leg.','隣り合う音をなめらかにつなげます。次の鍵盤を押すタイミングで前の指を離す練習をしてみましょう。','スラー'],
      ['スタッカート','staccato',dots,'音を短く切って弾きます。音符の上か下に付いた点が目印です。音符の右にある付点とは位置が違います。','stacc.'],
      ['テヌート','tenuto','ten.','音を十分に保って弾きます。音符の上や下に短い横線で示されることもあります。','保持音'],
      ['アクセント','accent','>','記号が付いた音を、周りの音よりも際立たせて弾きます。','強調'],
      ['タイ','tie',picture('<circle cx="12" cy="19" r="5"/><circle cx="44" cy="19" r="5"/><path d="M12 26q16 12 32 0-16 20-32 0"/>'),'同じ高さの音を弧でつなぎ、長さを足して1つの音として弾きます。後ろの音は弾き直しません。','保持'],
      ['スラー','slur',picture('<circle cx="11" cy="19" r="5"/><circle cx="28" cy="25" r="5"/><circle cx="45" cy="14" r="5"/><path d="M9 26Q26 46 47 22Q28 54 9 26"/>'),'複数の音をひとまとまりにする弧です。ピアノでは、弧の中の音をなめらかにつなげて弾くのが基本です。','フレーズ レガート'],
      ['アルペジオ','arpeggio','arp.','和音を構成する音を順に弾きます。和音の左に縦の波線があれば、通常は低い音から順に素早く鳴らします。','分散和音 アルペッジョ'],
      ['トリル','trill','tr','書かれた音と、そのすぐ上の音を素早く交互に弾く装飾音です。上の音は調号や臨時記号を確認します。','装飾音'],
      ['ダンパーペダル','damper pedal','Ped.','右のペダルです。踏んでいる間は鍵盤から指を離しても響きが残ります。和音が変わるところで踏み替えると響きの濁りを抑えられます。','サステインペダル 右ペダル'],
      ['ソフトペダル','una corda','u.c.','左のペダルです。音量や音色をやわらげるときに使います。tre corde は元に戻す指示です。','弱音ペダル 左ペダル ウナコルダ']
    ]
  };

  document.body.insertAdjacentHTML('beforeend',`
    <dialog id="dictionary" aria-labelledby="dictionaryTitle">
      <div class="dictionaryTop">
        <h2 id="dictionaryTitle"><i data-icon="book"></i>ピアノ辞書</h2>
        <button type="button" class="close" aria-label="辞書を閉じる" autofocus><i data-icon="x"></i></button>
        <label class="dictionarySearch">
          <i data-icon="search"></i>
          <input type="search" id="termSearch" aria-label="用語や記号を検索" autocomplete="off" placeholder="用語や記号を検索（例　シャープ、♯）">
        </label>
      </div>
      <div id="dictionaryTopics" role="group" aria-label="分類"></div>
      <div class="dictionaryInfo">
        <span id="termCount" role="status"></span>
        <label id="readingLabels" hidden><input type="checkbox" id="showNoteNames" checked>音名を表示</label>
        <button type="button" id="help" aria-haspopup="dialog" aria-controls="guide"><i data-icon="help"></i>ClavioHubの使い方</button>
      </div>
      <div id="dictionaryResults" tabindex="0" role="region" aria-label="用語一覧"></div>
    </dialog>`);
  initUI();

  const dialog=$('dictionary'), search=$('termSearch'), filters=$('dictionaryTopics'), results=$('dictionaryResults');
  const all='すべて';
  let active=all;
  const defaultSignature=signatures.findIndex(s=>s.k===1);
  let selectedSignature=defaultSignature;
  let selectedMode='major';
  const normalize = value => value.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
    .replaceAll('♯','#').replace(/[・.]/g,'').trim();
  const terms=Object.entries(topics).flatMap(([topic,items])=>items.map(([title,reading,mark,body,aliases,prompt])=>{
    const symbol=typeof mark==='string' && !mark.startsWith('<svg') ? mark : '';
    return {topic,title,reading,mark,body,prompt,
      name:normalize([title,reading,symbol].join(' ')),
      aliases:normalize(aliases||'').split(/\s+/),
      text:normalize([title,reading,symbol,topic,aliases,body].join(' '))};
  }));

  function termHTML({title,reading,mark,body,prompt}) {
    const heading=`<h3>${title}<span>${reading}</span></h3>`;
    if (mark===signatureLesson) {
      return `<article class="dictionaryTerm theoryTerm">
        ${heading}<p>${body}</p>${signatureLesson(selectedSignature,selectedMode)}
      </article>`;
    }
    if (mark.html) {
      return `<article class="dictionaryTerm readingTerm">
        ${heading}<p class="readingAnswer">${body}</p><p class="readingPrompt">${prompt}</p>
        <div class="readingExamples">${mark.html}</div>
      </article>`;
    }
    return `<article class="dictionaryTerm">
      <div class="termMark${mark.length>4&&!mark.startsWith('<svg')?' longMark':''}" aria-hidden="true">${mark}</div>
      <div>${heading}<p>${body}</p></div>
    </article>`;
  }

  function display() {
    const query=normalize(search.value);
    const words=query.split(/\s+/);
    const matches=terms.filter(term=>(active===all||term.topic===active) && words.every(word=>term.text.includes(word)));
    if (query) {
      const keyQuery=['♭','ふらっと'].includes(query)?'♭1個':['#','しゃーぷ'].includes(query)?'#1個':query;
      const found=signatures.findIndex(s=>[s.major,s.minorName,s.majorCode,s.minorCode,s.label,s.label.replace('個','')].some(value=>normalize(value)===keyQuery));
      if (found!==-1) {
        selectedSignature=found;
        const item=signatures[found];
        selectedMode=[item.minorName,item.minorCode].some(value=>normalize(value)===keyQuery)?'minor':'major';
      }
      // 短い記号でも、説明に含まれる項目より記号そのものを先に表示する。
      const rank=term=>term.name.split(' ').includes(query)?0:term.name.includes(query)?1:term.aliases.includes(query)?2:3;
      matches.sort((a,b)=>rank(a)-rank(b));
    }
    $('termCount').textContent=(query?'検索結果':active===all?'すべての用語':active)+'　'+matches.length+'件';
    // 検索文字列はHTMLに挿入しない。
    $('readingLabels').hidden=active!=='読譜' && !(query && matches.some(term=>term.topic==='読譜'));
    results.innerHTML=matches.map(termHTML).join('');
    if (!matches.length) {
      results.innerHTML='<div class="dictionaryEmpty"><strong>該当する用語がありません</strong><button type="button" class="outline">すべての用語を表示</button></div>';
      results.querySelector('button').onclick=()=>{search.value='';selectTopic(all);search.focus();};
    }
    results.scrollTop=0;
    dialog.scrollTop=0;
  }

  function selectTopic(topic) {
    active=topic;
    for(const button of filters.children) button.setAttribute('aria-pressed',String(button.textContent===topic));
    display();
  }

  for (const topic of [all,...Object.keys(topics)]) {
    const button=document.createElement('button');
    button.type='button';
    button.textContent=topic;
    button.onclick=()=>selectTopic(topic);
    filters.append(button);
  }
  search.oninput=display;
  // 調号を変えても、辞書のスクロール位置や操作中のボタンは保つ。
  function changeSignature(index,mode=selectedMode) {
    if (!signatures[index]) return;
    selectedSignature=index;
    selectedMode=mode;
    const wheel=$('fifthsWheel');
    const wheelFocused=wheel.contains(document.activeElement);
    const alternateFocused=$('alternateKey').contains(document.activeElement);
    $('signatureChoice').value=String(index);
    $('previousSignature').disabled=index===0;
    $('nextSignature').disabled=index===signatures.length-1;
    wheel.innerHTML=wheelContents(index,mode);
    $('signatureChart').innerHTML=signatureDetails(signatures[index],mode);
    $('alternateKey').innerHTML=alternateKey(index,mode);
    if (wheelFocused) wheel.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    if (alternateFocused) $('alternateKey').querySelector('button')?.focus({preventScroll:true});
  }
  results.addEventListener('change',event=>{
    if (event.target.id==='signatureChoice') changeSignature(Number(event.target.value));
  });
  results.addEventListener('click',event=>{
    const sector=event.target.closest('.fifth');
    if (sector) return changeSignature(Number(sector.dataset.index),sector.dataset.mode);
    if (event.target.matches('.alternateKey')) return changeSignature(Number(event.target.dataset.index));
    if (event.target.id==='previousSignature') changeSignature(selectedSignature-1);
    if (event.target.id==='nextSignature') changeSignature(selectedSignature+1);
  });
  results.addEventListener('keydown',event=>{
    const sector=event.target.closest('.fifth');
    if (!sector) return;
    let position=Number(sector.dataset.position), mode=sector.dataset.mode;
    switch (event.key) {
      case 'ArrowLeft': position=(position+11)%12; break;
      case 'ArrowRight': position=(position+1)%12; break;
      case 'ArrowUp': mode='major'; break;
      case 'ArrowDown': mode='minor'; break;
      case 'Enter': case ' ': break;
      default: return;
    }
    event.preventDefault();
    changeSignature(circleIndex(position,selectedSignature),mode);
  });
  $('openDictionary').onclick=()=>{
    search.value='';
    selectedSignature=defaultSignature;
    selectedMode='major';
    $('showNoteNames').checked=true;
    selectTopic(all);
    dialog.showModal();
  };
  $('help').onclick=()=>$('guide').showModal();
})();
