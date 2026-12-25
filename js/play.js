'use strict';

(() => {
  const setup = $('setup'), form = $('options'), menu = $('playMenu');
  const sheet = $('score'), stage = $('performance');
  let beats, divisions, ticksPerBar, totalTicks;
  let song, original, hand, size, auto, bpm, layout;
  let previewKey, scoreView, pendingStart;
  let clock, audioCheck, frame, timeline, startTime, startedAt, position, tick, bar;
  let running = false, finished = false;
  const names = {right:'右手', left:'左手', both:'両手'};

  const collections = ['study', 'classical', 'favorites'];
  const favoriteKey = 'claviohub.favorites.v1';
  const favorites = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(favoriteKey));
    if (Array.isArray(saved)) {
      for (const id of saved) if (typeof id === 'string') favorites.add(id);
    }
  } catch { /* 保存先が使えない場合も、この画面ではお気に入りを使える。 */ }

  let collection = 'study', selected, selectedRow;

  function updateFavoriteButton(button, piece) {
    const active = favorites.has(piece.id);
    const label = active ? 'お気に入りから外す' : 'お気に入りに追加';
    button.setAttribute('aria-pressed', String(active));
    if (button === $('setupFavorite')) {
      button.setAttribute('aria-label', label);
      button.title = label;
    } else {
      $('favoriteLabel').textContent = label;
    }
  }

  function selectPiece(piece, row) {
    if (selectedRow) selectedRow.setAttribute('aria-current', 'false');
    selected = piece;
    selectedRow = row;
    $('selection').hidden = !piece;
    $('selectedTitle').textContent = piece ? piece.title : '';
    if (!piece) return;
    row.setAttribute('aria-current', 'true');
    updateFavoriteButton($('toggleFavorite'), piece);
  }

  const shelves = {
    study:[
      {name:'ハノン', initial:'H', color:'jade', count:60, pieces:Hanon},
      {name:'ブルグミュラー', initial:'B', color:'red', count:25},
      {name:'ツェルニー', initial:'C', color:'indigo', count:30}
    ],
    classical:[
      {name:'ベートーヴェン', initial:'B', color:'purple', label:'Beethoven',
        titles:['エリーゼのために','月光 第1楽章','悲愴 第2楽章'], pieces:Songs.filter(s => s.collections.includes('classical'))},
      {name:'ショパン', initial:'C', color:'slate', label:'Chopin',
        titles:['ノクターン 第2番','別れの曲','幻想即興曲']},
      {name:'ドビュッシー', initial:'D', color:'jade', label:'Debussy',
        titles:['月の光','アラベスク 第1番','亜麻色の髪の乙女']}
    ]
  };
  const shelfIndex = {study:0, classical:0};
  let rangeStart = 1;

  function showShelves() {
    const groups = shelves[collection];
    const panel = $('shelves');
    panel.hidden = !groups;
    panel.replaceChildren();
    if (!groups) return;
    panel.setAttribute('aria-label', collection === 'study' ? '教本' : '作曲家');
    groups.forEach((group, i) => {
      const button = document.createElement('button');
      button.className = 'shelf ' + group.color;
      button.setAttribute('aria-pressed', String(i === shelfIndex[collection]));
      const cover = document.createElement('span');
      cover.className = 'book';
      cover.setAttribute('aria-hidden','true');
      cover.textContent = group.initial;
      const title = document.createElement('span');
      title.textContent = group.name;
      const detail = document.createElement('small');
      detail.textContent = group.label || group.count + (i === 2 ? '番練習曲' : 'の練習曲');
      title.append(detail);
      button.append(cover);
      button.append(title);
      button.onclick = () => {
        if (shelfIndex[collection] === i) return;
        shelfIndex[collection] = i;
        if (collection === 'study') rangeStart = 1;
        for (const child of panel.children) child.setAttribute('aria-pressed', String(child === button));
        showPieces();
      };
      panel.append(button);
    });
  }

  function showRanges(group) {
    const ranges = $('ranges');
    ranges.replaceChildren();
    ranges.hidden = !group?.count || group.count <= 20;
    if (ranges.hidden) return;
    for (let start = 1; start <= group.count; start += 20) {
      const button = document.createElement('button');
      button.textContent = start + '〜' + Math.min(start + 19, group.count);
      button.setAttribute('aria-pressed', String(start === rangeStart));
      button.onclick = () => {
        rangeStart = start;
        showPieces();
        ranges.children[(start-1)/20].focus();
      };
      ranges.append(button);
    }
  }

  function showPieces(preferred) {
    const group = shelves[collection]?.[shelfIndex[collection]];
    const numbered = collection === 'study';
    const list = $('songList');
    list.replaceChildren();
    list.classList.toggle('numberGrid', numbered);
    $('libraryTitle').textContent = group ? group.name : $(collection + 'Tab').textContent;
    showRanges(group);
    let pieces;
    if (numbered) {
      pieces = Array.from({length:Math.min(20,group.count-rangeStart+1)}, (_,i) => {
        const number = rangeStart + i;
        return group.pieces?.[number-1] || {number, title:group.name + ' 第' + number + '番'};
      });
    } else if (group) {
      pieces = [...(group.pieces || []), ...group.titles.map(title => ({title}))];
    } else {
      pieces = [...Songs,...Hanon].filter(piece => favorites.has(piece.id));
    }

    const current = pieces.includes(preferred) ? preferred : pieces.find(piece => piece.id);
    for (const piece of pieces) {
      const row = document.createElement('button');
      row.className = 'piece';
      row.textContent = numbered ? String(piece.number) : piece.title;
      row.setAttribute('aria-label', piece.title + (piece.id ? '' : ' 準備中'));
      list.append(row);
      if (!piece.id) {
        row.disabled = true;
        continue;
      }
      row.setAttribute('aria-haspopup', 'dialog');
      row.dataset.favorite = String(favorites.has(piece.id));
      row.onclick = () => {
        selectPiece(piece, row);
        if (original !== piece) {
          $('bpm').value = piece.bpm;
          original = piece;
          populateSections();
        }
        openSettings();
      };
      if (piece === current) selectPiece(piece, row);
    }
    if (!current) selectPiece(null, null);
    $('emptyList').hidden = Boolean(current);
    $('emptyList').textContent = collection === 'favorites'
      ? 'お気に入りの楽曲はまだありません。' : '楽曲は準備中です。';
  }

  function switchTab(key) {
    collection = key;
    for (const name of collections) {
      const tab = $(name + 'Tab');
      const active = name === key;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    const id = key + 'Tab';
    $('libraryPanel').setAttribute('aria-labelledby', id);
    showShelves();
    showPieces(selected);
    $(id).focus();
  }

  collections.forEach((key, index) => {
    const tab = $(key + 'Tab');
    tab.onclick = () => switchTab(key);
    tab.onkeydown = event => {
      const count = collections.length;
      const keys = {
        ArrowLeft:(index + count - 1) % count,
        ArrowRight:(index + 1) % count,
        Home:0, End:count - 1
      };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      switchTab(collections[keys[event.key]]);
    };
  });
  showShelves();
  showPieces();

  function focusSelection() {
    (selectedRow || $(collection + 'Tab')).focus();
  }

  function toggleFavorite(piece) {
    if (favorites.has(piece.id)) favorites.delete(piece.id);
    else favorites.add(piece.id);
    try { localStorage.setItem(favoriteKey, JSON.stringify([...favorites])); } catch {}
    if (collection === 'favorites') {
      showPieces(original?.id === piece.id ? original : piece);
      if (!setup.open) focusSelection();
    } else {
      selectedRow.dataset.favorite = String(favorites.has(piece.id));
      updateFavoriteButton($('toggleFavorite'), piece);
    }
    if (setup.open) updateFavoriteButton($('setupFavorite'), piece);
  }
  $('toggleFavorite').onclick = () => toggleFavorite(selected);
  $('setupFavorite').onclick = () => toggleFavorite(song);
  setup.addEventListener('close', () => {
    if (stage.hidden && document.activeElement === document.body) focusSelection();
  });

  function populateSections() {
    const select = $('section');
    $('sectionRow').hidden = !(original.sections?.length > 1);
    select.replaceChildren();
    const option = (value,label) => {
      const item = document.createElement('option');
      item.value = value;
      item.textContent = label;
      select.append(item);
    };
    option('all','練習譜を通して弾く');
    if (original.sections?.length>1) {
      original.sections.forEach(({label},i)=>option(String(i),label));
    }
    select.value = 'all';
  }

  function selectSection() {
    const value = $('section').value;
    song = original;
    if (value!=='all') {
      const index = Number(value);
      const {start,label} = original.sections[index];
      const end = original.sections[index+1]?.start;
      song = {...original,bars:original.bars.slice(start,end),sectionName:label};
    }
    if (song.id.startsWith('hanon-')) song = HanonMusicXML(song);
    previewKey = null;
    $('preview').replaceChildren();
    $('practiceHint').hidden = !song.hint;
    $('practiceHint').textContent = song.hint || '';
    const length = Math.ceil(song.bars.length/(song.partsPerBar || 1));
    $('setupTitle').textContent = '演奏設定　' + length + ' 小節';
  }

  function openSettings() {
    selectSection();
    $('songTitle').textContent = song.title;
    updateFavoriteButton($('setupFavorite'), song);
    setup.showModal();
    updateSettings();
  }

  async function previewHanon(width,gap,fingers) {
    // テンポのドラッグやプレビュー自身の高さ変更では作り直さない。
    const key = [song.id,$('section').value,width,hand,size,Boolean(fingers)].join('/');
    if (previewKey===key) return;
    previewKey = key;
    const preview = $('preview');
    try {
      const svg = await Engraving.render(song,{first:0,end:1,hand,width,gap,fingers:Boolean(fingers),preview:true});
      if (!setup.open || previewKey!==key) return;
      svg.setAttribute('aria-label',song.title+'　練習範囲の冒頭');
      preview.replaceChildren(svg);
    } catch (error) {
      if (!setup.open || previewKey!==key) return;
      console.error(error);
      preview.textContent = '譜面を読み込めませんでした。';
    }
  }

  function updateSettings() {
    if (!setup.open) return;
    hand = form.elements.hand.value;
    size = form.elements.size.value;
    auto = form.elements.turn.value === 'auto';
    bpm = Number($('bpm').value);
    const disabled = !auto && !$('clicks').checked;
    $('bpm').disabled = disabled;
    $('tempo').textContent = disabled ? '指定なし' : bpm + ' BPM';
    const width = $('preview').clientWidth;
    if (width < 100) return;
    const minWidth = song.divisions ? 7 + Score.minWidth(song) : 19;
    const gap = Math.min({small:7,normal:9,large:11}[size], (width-24)/minWidth);
    const count = song.divisions ? 1 : width >= gap*27+24 ? 2 : 1;
    const fingers = $('fingering').checked ? song.fingerRows : null;
    if (song.excerpt) return previewHanon(width,gap,fingers);
    $('preview').innerHTML = Score.system(song, hand, 0, {width,gap,count,fingers}, true);
  }
  form.oninput = event => {
    if (event.target === $('section')) selectSection();
    updateSettings();
  };
  form.onsubmit = event => {
    event.preventDefault();
    updateSettings();
    setup.close();
    $('catalog').hidden = true;
    stage.hidden = false;
    $('nowPlaying').textContent = song.title + (song.sectionName ? '　' + song.sectionName : '');
    $('pager').hidden = auto;
    sheet.classList.toggle('musicxml',Boolean(song.excerpt));
    sheet.replaceChildren();
    layout = null;
    beats = song.beats || 4;
    divisions = song.divisions || 2;
    ticksPerBar = beats * divisions;
    const last = song.bars.at(-1);
    totalTicks = (song.bars.length - 1) * ticksPerBar + Math.max(last.left.at(-1).end, last.right.at(-1).end);
    window.scrollTo(0,0);
    begin();
  };
  setup.addEventListener('click', event => {
    if (event.target !== setup) return;
    const r = setup.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom) setup.close();
  });

  function highlight() {
    if (!auto) return;
    for (const node of sheet.querySelectorAll('[data-measure]')) {
      const from = Number(node.dataset.measure);
      node.classList.toggle('current',from===bar || (from<bar && bar<Number(node.dataset.until)));
    }
    for (const node of sheet.querySelectorAll('[data-start]')) {
      node.classList.toggle('sounding', tick >= node.dataset.start && tick < node.dataset.end);
    }
    $('status').textContent = tick < 0 ? 'あと ' + Math.ceil(-tick / divisions) + ' 拍' : tempoLabel();
  }

  // 画面上の段と次の1段だけを保持する。先読み中に選曲・回転・ページ移動を
  // した場合は、古い描画結果を新しい画面に差し込まない。
  function createScoreView(piece,part,settings) {
    const {width,gap,count,length,fingers} = settings;
    const cache = new Map();
    let version = 0;
    const view = {draw,failed:false};

    function line(first) {
      if (cache.has(first)) return cache.get(first);
      const end = Math.min(first+count,length);
      const result = Engraving.render(piece,{first,end,hand:part,width,gap,fingers:Boolean(fingers),labels:true})
        .then(svg=>{
          const from = piece.bars[first].number, to = piece.bars[end-1].number;
          svg.setAttribute('aria-label',piece.title+'　第'+from+(from===to ? '' : '〜'+to)+'小節');
          return svg;
        }).catch(error=>{
          // ライブラリの読込に失敗しても、練習の途中で空白の段を作らない。
          console.error(error);
          view.failed = true;
          const holder = document.createElement('div');
          holder.innerHTML = Score.system(piece,part,first,settings);
          return holder.firstElementChild;
        });
      cache.set(first,result);
      return result;
    }

    async function draw(starts) {
      const id = ++version;
      const lines = await Promise.all(starts.map(line));
      if (view!==scoreView || id!==version) return;
      lines.forEach((svg,i)=>{
        svg.dataset.first = starts[i];
        const old = sheet.children[i];
        if (!old) sheet.append(svg);
        else if (old!==svg) old.replaceWith(svg);
        svg.classList.toggle('completed',auto && starts[i]+count<=bar);
      });
      while (sheet.children.length>starts.length) sheet.lastElementChild.remove();
      highlight();
      if (view.failed) notice('OSMDを読み込めない段は従来の譜面で表示しています。');
      const next = Math.max(...starts)+count;
      for (const key of cache.keys()) if (!starts.includes(key) && key!==next) cache.delete(key);
      if (next<length && !view.failed) line(next);
    }
    return view;
  }

  function display(force) {
    const {starts, first, pageSize} = Score.visible(layout, bar, auto);
    if (!auto) {
      $('prev').disabled = first === 0;
      $('next').textContent = first + pageSize >= song.bars.length ? '終了' : '次へ ›';
      const parts = song.partsPerBar || 1;
      const from = Math.floor(first/parts)+1;
      const to = Math.ceil(Math.min(first+pageSize,song.bars.length)/parts);
      $('page').textContent = (from===to ? from : from+'〜'+to) + ' / ' + Math.ceil(song.bars.length/parts) + ' 小節';
    }
    if (scoreView) return scoreView.draw(starts);
    // 同じ場所に残る段には触れず、弾き終えた段だけを次の譜面に更新する。
    starts.forEach((start, i) => {
      const old = sheet.children[i];
      if (force || !old || Number(old.dataset.first) !== start) {
        const html = Score.system(song, hand, start, layout);
        if (old) old.outerHTML = html;
        else sheet.insertAdjacentHTML('beforeend', html);
        sheet.children[i].dataset.first = start;
      }
      sheet.children[i].classList.toggle('completed', auto && start + layout.count <= bar);
    });
    while (sheet.children.length > starts.length) sheet.lastElementChild.remove();
    highlight();
  }

  function resize() {
    if (stage.hidden || sheet.clientWidth < 150 || sheet.clientHeight < 100) return;
    const width = sheet.clientWidth, height = sheet.clientHeight;
    if (layout && layout.screenWidth===width && layout.screenHeight===height) return;
    const fingers = $('fingering').checked ? song.fingerRows : null;
    layout = Score.layout(width,height,hand,size,song.bars.length,fingers,song);
    layout.screenWidth = width;
    layout.screenHeight = height;
    if (song.excerpt) {
      sheet.style.setProperty('--systems',layout.split ? 1 : layout.slots);
      scoreView = createScoreView(song,hand,layout);
    }
    sheet.classList.toggle('split', layout.split);
    return display(true);
  }
  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(sheet);
    new ResizeObserver(updateSettings).observe($('preview'));
  } else {
    window.addEventListener('resize', () => { resize(); updateSettings(); });
  }

  function flip(direction) {
    if (auto || !running) return;
    if (!layout) return;
    const {first, pageSize} = Score.visible(layout, bar, false);
    const next = first + direction * pageSize;
    if (next >= song.bars.length) return pause(true);
    bar = Math.max(0,next);
    display(false);
  }
  $('prev').onclick = () => flip(-1);
  $('next').onclick = () => flip(1);

  // クリックと描画は同じ時計を参照し、描画遅延を累積させない。
  const secondsPerTick = () => 60 / bpm / divisions;
  function advance() {
    if (!running) return;
    position = startedAt + Math.max(0, timeline() - startTime) / secondsPerTick();
    if (auto && position >= totalTicks) return pause(true);
    const now = Math.floor(position);
    if (auto && now !== tick) {
      const previous = bar;
      tick = now;
      bar = Math.max(0, Math.floor(tick / ticksPerBar));
      if (layout && previous !== bar) display(false);
      else highlight();
    }
    frame = requestAnimationFrame(advance);
  }

  function silence() {
    clearTimeout(audioCheck);
    if (clock) clock.stop();
    clock = null;
  }

  function stop() {
    running = false;
    pendingStart = null;
    cancelAnimationFrame(frame);
    silence();
  }

  function useSilentClock() {
    silence();
    startedAt = position;
    timeline = () => performance.now() / 1000;
    startTime = timeline();
  }

  function audioUnavailable() {
    useSilentClock();
    notice('メトロノームを再生できません。音声なしで続けます。');
  }

  function resume() {
    if (menu.open) menu.close();
    $('pause').focus({preventScroll:true});
    running = true;
    if (!scoreView?.failed) notice('');
    startedAt = position;
    if ($('clicks').checked) {
      try {
        const ctx = context();
        const cycle = beats * (song.partsPerBar || 1);
        const cfg = Metronome.clean({bpm, meter:cycle + '/4', accent:true});
        clock = new Metronome.Clock(ctx, cfg, () => {});
        const nextBeat = Math.ceil(position / divisions);
        clock.index = (nextBeat % cycle + cycle) % cycle;
        startTime = clock.next;
        clock.next += (nextBeat * divisions - position) * secondsPerTick();
        if (auto) clock.endTime = startTime + (totalTicks - position) * secondsPerTick() - .001;
        clock.start();
        timeline = () => ctx.currentTime;
        // 音声の開始をブラウザが保留した場合も譜めくりを止めない。
        audioCheck = setTimeout(() => {
          if (ctx.state !== 'running') audioUnavailable();
        }, 900);
      } catch {
        audioUnavailable();
      }
    } else useSilentClock();
    if (auto) advance();
  }

  const tempoLabel = () => (song.meter?.[1]===8 ? '♩. = ' : '♩ = ') + bpm;

  async function begin() {
    stop();
    finished = false;
    layout = scoreView = null;
    notice('');
    bar = 0;
    position = tick = auto ? -4 * divisions : 0;
    $('status').textContent = $('clicks').checked ? tempoLabel() : names[hand];
    const ready = resize();
    if (ready) {
      pendingStart = ready;
      await ready;
      if (pendingStart!==ready) return;
      pendingStart = null;
    }
    resume();
  }

  function pause(done = false) {
    if (!running && !pendingStart) return;
    stop();
    finished = done;
    $('menuTitle').textContent = done ? '演奏終了' : '一時停止';
    $('resume').hidden = done;
    $('restart').textContent = done ? 'もう一度弾く' : '最初から';
    $('restart').className = done ? 'primary' : 'outline';
    menu.showModal();
  }

  function returnToCatalog() {
    stop();
    layout = scoreView = null;
    sheet.replaceChildren();
    if (menu.open) menu.close();
    stage.hidden = true;
    $('catalog').hidden = false;
    focusSelection();
  }

  $('pause').onclick = () => pause();
  $('resume').onclick = resume;
  $('restart').onclick = begin;
  $('change').onclick = () => { returnToCatalog(); openSettings(); };
  $('back').onclick = returnToCatalog;
  menu.addEventListener('cancel', event => {
    event.preventDefault();
    if (finished) returnToCatalog();
    else resume();
  });
  document.addEventListener('keydown', event => {
    if (!running || event.repeat) return;
    if (event.key === 'Escape' || event.code === 'Space') {
      event.preventDefault();
      pause();
    } else if (!auto && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault();
      flip(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', () => pause());
})();
