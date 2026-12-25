'use strict';
// Load each HTML document in its own JavaScript context. No network or browser required.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const load = name => fs.readFileSync(path.join(root, name), 'utf8');

function openPage(page, incomingHash = '', storage) {
  const ids = {}, links = [], dialogs = [], timers = new Map();
  const html = load((page === 'home' ? 'index' : page) + '.html');
  let signal, stopped = false, amplitude = 0, now = 1200;
  class Item {
    constructor() {
      this.dataset = {};
      this.children = [];
      this.style = {};
      this.events = {};
      this.classList = {add(){}, remove(){}, toggle(){}};
    }
    addEventListener(name, fn) { (this.events[name] ||= []).push(fn); }
    dispatchEvent(e) { for (const fn of this.events[e.type] || []) fn(e); }
    setAttribute(k,v) { this[k] = v; }
    removeAttribute(k) { delete this[k]; }
    getAttribute(k) { return this[k]; }
    append(c) { this.children.push(c); }
    add(c) { this.append(c); }
    replaceChildren() { this.children = []; }
    getBoundingClientRect() { return {width:800, height:220}; }
    querySelectorAll() { return []; }
    querySelector(s) {
      if (s.includes('data-pitch')) return this.children.find(c => c.dataset.pitch == +s.match(/\d+/)[0]);
      return new Item();
    }
    showModal() { this.open = true; }
    focus() {}
    close() { this.open = false; this.dispatchEvent({type:'close'}); }
    insertAdjacentHTML(position, text) {
      for (const [element,tag,id] of text.matchAll(/<(\w+)[^>]*?\sid="([^"]+)"[^>]*>/g)) {
        assert(!ids[id], 'Duplicate ID ' + id);
        ids[id] = new Item();
        ids[id].hidden=/\shidden[\s>]/.test(element);
        ids[id].disabled=/\sdisabled[\s>]/.test(element);
        for (const [,key,value] of element.matchAll(/(aria-[\w-]+)="([^"]*)"/g)) ids[id].setAttribute(key,value);
        if (tag === 'dialog') dialogs.push(ids[id]);
      }
      if (ids.config && !ids.config.elements) {
        ids.config.elements = {clef:{}, key:{}, acc:{}, range:{}};
      }
    }
  }
  const body = new Item();
  body.insertAdjacentHTML('beforeend', html);
  for (const [,tag] of html.matchAll(/<(a [^>]+)>/g)) {
    const node = ids[tag.match(/id="([^"]+)/)?.[1]] || new Item();
    node.href = tag.match(/href="([^"]+)/)[1];
    links.push(node);
    assert(fs.existsSync(path.join(root,node.href)));
  }
  assert.equal(ids.goHome.href, 'index.html');
  if (page === 'home') assert.deepEqual(links.map(x=>x.href), ['index.html','scale.html','play.html','metronome.html','piano.html','pitch.html']);
  const styles = [...html.matchAll(/href="(css\/[^"]+)"/g)].map(m=>m[1]);
  assert.equal(styles[0], 'css/common.css');
  assert.equal(styles.at(-1), 'css/' + page + '.css');
  for (const file of styles) assert(load(file).length);
  for (const [,file] of html.matchAll(/(?:href|src)="(assets\/[^"]+)"/g)) assert(load(file).length);
  if (ids.octave) ids.octave.value = '3';
  if (ids.showKeys) ids.showKeys.checked = true;
  const document = Object.assign(new Item(), {
    body, getElementById:id => ids[id],
    createElement:() => new Item(),
    querySelectorAll:s => s === 'dialog' ? dialogs : s.startsWith('a[') ? links : [],
    querySelector:s => s === 'dialog[open]' ? dialogs.find(d=>d.open) : new Item()
  });
  class MockAudio {
    currentTime = 0;
    sampleRate = 48000;
    close(){ return Promise.resolve(); }
    createOscillator(){ return {frequency:{}, start(){}, stop(){}, connect(){return {connect(){}}}}; }
    createGain(){ return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}; }
    createMediaStreamSource(){ return {connect(){},disconnect(){}}; }
    createAnalyser(){ return {getFloatTimeDomainData(buf){
      for(let i=0;i<buf.length;i++)buf[i]=amplitude*Math.sin(i*2*Math.PI*440/48000);
    }}; }
  }
  const window = Object.assign(new Item(), {AudioContext:MockAudio});
  const stream = {getTracks:()=>[{stop(){stopped=true}}],getAudioTracks:()=>[{}]};
  const env = vm.createContext({
    document, window, btoa, atob, Event, location:{protocol:'file:',hash:incomingHash,href:page+'.html'+incomingHash},
    history:{replaceState(){}}, performance:{now:()=>0}, matchMedia:()=>({matches:false}),
    navigator:{mediaDevices:{async getUserMedia(){return stream}}},
    localStorage:storage && {getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    FormData:class extends Array{constructor(f){super(...Object.entries(f.elements).map(([k,v])=>[k,v.value]))}},
    clearTimeout:k=>timers.delete(k), setTimeout:(fn,t)=>{timers.set(t,fn);return t},
    requestAnimationFrame:fn=>signal=fn,cancelAnimationFrame:()=>{signal=null},Option:Item
  });
  const run = code=>vm.runInContext(code,env);
  for (const [,file] of html.matchAll(/<script defer src="([^"]+)"/g)) {
    run(load(file));
    // NodeではフォントとSVG描画を省き、譜面に渡す出題と回答位置を記録する。
    if (file==='js/shared/reading-vexflow.js') run(`
      VexReading.ready = async () => ({});
      VexReading.show = (_,host,notes,position,layout) => { host.last = {notes,position,layout}; };
    `);
  }
  assert(ids.login.disabled);
  assert.equal(ids.login.onclick, undefined);
  assert.equal(ids.openDictionary['aria-controls'], 'dictionary');
  ids.openDictionary.onclick();
  assert(ids.dictionary.open);
  assert.equal(ids.dictionaryTopics.children.length, 8);
  assert.match(ids.dictionaryResults.innerHTML, /指番号/);
  ids.dictionaryTopics.children.find(button=>button.textContent==='音楽理論').onclick();
  assert(ids.readingLabels.hidden);
  assert.match(ids.dictionaryResults.innerHTML, /調号の仕組み/);
  assert.match(ids.dictionaryResults.innerHTML, /id="fifthsWheel"/);
  const ring=mode=>[...ids.dictionaryResults.innerHTML.matchAll(/data-position="(\d+)" data-index="(\d+)" data-mode="(major|minor)"/g)]
    .filter(match=>match[3]===mode).map(match=>Number(match[2])-7);
  for (const mode of ['major','minor']) {
    assert.deepEqual(ring(mode),[0,1,2,3,4,5,6,-5,-4,-3,-2,-1]);
  }
  assert.match(ids.dictionaryResults.innerHTML, /<option value="8" selected>♯1個　ト長調／ホ短調/);
  assert.equal((ids.dictionaryResults.innerHTML.match(/<option /g)||[]).length,15);
  ids.termSearch.value='五度圏';
  ids.termSearch.oninput();
  assert.match(ids.dictionaryResults.innerHTML,/class="wheelCode">G</);
  assert.equal((ids.dictionaryResults.innerHTML.match(/id="signatureChoice"/g)||[]).length,1);
  for(const [term,pair] of [['ハ長調','調号なし　ハ長調／イ短調'],['変ロ長調','♭2個　変ロ長調／ト短調'],['嬰ハ短調','♯4個　ホ長調／嬰ハ短調'],
    ['フラット','♭1個　ヘ長調／ニ短調'],['#7','♯7個　嬰ハ長調／嬰イ短調'],['♭7個','♭7個　変ハ長調／変イ短調']]){
    ids.termSearch.value=term;
    ids.termSearch.oninput();
    assert(ids.dictionaryResults.innerHTML.includes('selected>'+pair+'</option>'));
    assert.equal((ids.dictionaryResults.innerHTML.match(/aria-pressed="true"/g)||[]).length,1);
    if(term==='嬰ハ短調') {
      assert.match(ids.dictionaryResults.innerHTML,/class="wheelCode">C♯m</);
      assert.match(ids.dictionaryResults.innerHTML,/keyScale minor" aria-current="true">\s*<b>嬰ハ短調/);
    }
    if(term==='#7') assert.equal(ring('major')[7],7);
    if(term==='♭7個') assert.equal(ring('major')[5],-7);
    if(term==='#7') assert.match(ids.dictionaryResults.innerHTML,/ミ♯はファの白鍵、シ♯はドの白鍵/);
    if(term==='♭7個') assert.match(ids.dictionaryResults.innerHTML,/ド♭はシの白鍵、ファ♭はミの白鍵/);
  }
  ids.termSearch.value='';
  ids.dictionaryTopics.children.find(button=>button.textContent==='読譜').onclick();
  assert.equal(ids.readingLabels.hidden,false);
  assert(ids.showNoteNames.checked);
  for (const caption of ['ト音記号、ミ、ソ、シ、レ、ファ','ヘ音記号、ソ、シ、レ、ファ、ラ',
    'ト音記号、ファ、ラ、ド、ミ','ヘ音記号、ラ、ド、ミ、ソ','ト音記号、ファ、ソ、ラ','ヘ音記号、ミ、ファ、ソ',
    'ト音記号、ミ、ソ、シ','ヘ音記号、レ、ファ、ラ','ト音記号、シ、ド、レ','ヘ音記号、シ、ド、レ']) {
    assert(ids.dictionaryResults.innerHTML.includes('aria-label="'+caption+'"'),caption);
  }
  ids.termSearch.value='基準音';
  ids.termSearch.oninput();
  assert.match(ids.dictionaryResults.innerHTML, /基準音を決める/);
  assert.doesNotMatch(ids.dictionaryResults.innerHTML, /<h3>線の音/);
  ids.dictionaryTopics.children[0].onclick();
  ids.termSearch.value = 'しゃーぷ';
  ids.termSearch.oninput();
  assert.match(ids.dictionaryResults.innerHTML, /シャープ/);
  ids.termSearch.value = '♯';
  ids.termSearch.oninput();
  assert.match(ids.dictionaryResults.innerHTML, /<h3>シャープ/);
  ids.dictionaryTopics.children.find(button=>button.textContent==='リズム').onclick();
  assert.match(ids.dictionaryResults.innerHTML, /該当する用語がありません/);
  ids.termSearch.value = '４分音符';
  ids.termSearch.oninput();
  assert.match(ids.dictionaryResults.innerHTML, /<h3>四分音符/);
  ids.help.onclick();
  assert(ids.guide.open);
  ids.guide.close();
  assert(ids.dictionary.open);
  ids.dictionary.close();
  ids.openDictionary.onclick();
  assert.equal(ids.termSearch.value,'');
  assert.equal(ids.dictionaryTopics.children[0]['aria-pressed'],'true');
  ids.dictionary.close();
  function feed(ms,level) {
    amplitude=level;
    for(let t=0;t<ms;t+=40){signal(now);now+=40}
  }
  const link = page => links.find(a => a.href === (page === 'home' ? 'index' : page) + '.html');
  return {ids,run,links,link,feed,async mic(){
    await ids.mic.onclick();
    assert.equal(ids.micCalibration.hidden,false);
    assert.match(ids.tip.textContent,/測定が終わったら/);
    assert.equal(ids.micRecalibrate.disabled,true);
    feed(240,.12);
    assert.equal(ids.heard.textContent,'—');
    feed(1760,.0001);
    assert.equal(ids.micCalibration.hidden,false);
    feed(40,.0001);
    assert.equal(ids.micCalibration.hidden,true);
    assert.match(ids.tip.textContent,/^ピアノを一音/);
    assert.equal(ids.micRecalibrate.disabled,false);
    feed(200,.0016);
    assert.equal(ids.heard.textContent,'A4');
    ids.goHome.dispatchEvent({type:'click'});
    assert(stopped && !signal);
    assert.equal(ids.micRecalibrate.disabled,true);
  }};
}

(async()=>{
  const storage=new Map();
  const test=openPage('pitch','',storage);
  const ui=test.ids;
  ui.micSettings.onclick();
  assert.equal(ui.micSettings['aria-expanded'],'true');
  assert.equal(ui.micPercent.textContent,'70%');
  assert.equal(ui.micAuto.checked,true);
  assert.equal(ui.micRecalibrate.disabled,true);
  await ui.mic.onclick();
  test.feed(2040,.003);
  test.feed(200,.004);
  assert.equal(ui.heard.textContent,'—');
  ui.micRecalibrate.onclick();
  assert.equal(ui.micCalibration.hidden,false);
  test.feed(2040,.0001);
  ui.micSensitivity.value='50';
  ui.micSensitivity.oninput();
  test.feed(200,.0016);
  assert.equal(ui.heard.textContent,'—');
  ui.micSensitivity.value='85';
  ui.micSensitivity.oninput();
  test.feed(200,.0016);
  assert.equal(ui.heard.textContent,'A4');
  ui.micRecalibrate.onclick();
  test.feed(400,.003);
  ui.micAuto.checked=false;
  ui.micAuto.onchange();
  assert(ui.micCalibration.hidden && ui.micRecalibrate.disabled);
  test.feed(200,.0016);
  assert.equal(ui.heard.textContent,'A4');
  await ui.mic.onclick();
  const restored=openPage('scale','',storage);
  assert.equal(restored.ids.micPercent.textContent,'85%');
  assert.equal(restored.ids.micAuto.checked,false);
  await restored.ids.mic.onclick();
  assert(restored.ids.micCalibration.hidden);
  restored.ids.micAuto.checked=true;
  restored.ids.micAuto.onchange();
  assert(!restored.ids.micCalibration.hidden);
  restored.feed(400,.12);
  assert.equal(restored.run('count'),0);
  assert.equal(restored.ids.heard.textContent,'—');
  await restored.ids.mic.onclick();
  assert(restored.ids.micCalibration.hidden);
  restored.ids.size4.onclick();
  const carry=openPage('pitch',openPage('home',restored.ids.goHome.hash).link('pitch').hash);
  assert.equal(carry.ids.micPercent.textContent,'85%');
  await carry.ids.mic.onclick();
  carry.feed(400,.12);
  carry.run('document.hidden=true;document.dispatchEvent({type:"visibilitychange"})');
  assert(carry.ids.micCalibration.hidden && carry.ids.micRecalibrate.disabled);
  const denied=openPage('pitch');
  denied.run('navigator.mediaDevices.getUserMedia=async()=>{throw {name:"NotAllowedError"}}');
  await denied.ids.mic.onclick();
  assert.match(denied.ids.notice.textContent,/許可/);
  assert(denied.ids.micCalibration.hidden && denied.ids.micRecalibrate.disabled);
  assert.deepEqual(JSON.parse(storage.get('claviohub.microphone.v1')),{sensitivity:85,auto:true});
  console.log('環境音測定、再測定、中止、設定の保存と引き継ぎを確認しました。');
  const home=openPage('home');
  home.ids.homeSettings.onclick();
  home.ids.config.elements.clef.value='bass';
  home.ids.config.elements.key.value='-2';
  home.ids.config.onsubmit({preventDefault(){}});
  const scale=openPage('scale',home.ids.start.hash);
  assert.equal(scale.run('question.clef'),'bass');
  assert.equal(scale.run('question.k'),-2);
  await scale.mic();
  scale.run('press(question.midi)');
  assert.equal(scale.run('count'),1);
  const menu=openPage('home',scale.ids.goHome.hash);
  const concert=openPage('play',menu.link('play').hash,storage);
  const {studyTab,classicalTab,favoritesTab,libraryPanel,songList,
    selection,selectedTitle,toggleFavorite,emptyList}=concert.ids;
  assert.equal(load('play.html').match(/role="tab"/g).length,3);
  assert.equal(concert.ids.importScore,undefined);
  assert.equal(concert.ids.addedTab,undefined);
  assert.equal(concert.ids.samplesTab,undefined);
  assert.equal(songList.children[0]['aria-current'],'true');
  assert(!selection.hidden);
  assert.equal(libraryPanel['aria-labelledby'],'studyTab');
  const {shelves,ranges}=concert.ids;
  assert(!shelves.hidden && !ranges.hidden);
  assert.equal(shelves.children.length,3);
  assert.equal(ranges.children.length,3);
  assert.equal(songList.children.length,20);
  assert.equal(selectedTitle.textContent,'ハノン 第1番');
  ranges.children[2].onclick();
  assert.equal(selectedTitle.textContent,'ハノン 第41番');
  assert.equal(songList.children[19].textContent,'60');
  for (const number of [57,60]) {
    const row = songList.children[number-41];
    assert.equal(row['aria-haspopup'],'dialog');
    assert.equal(typeof row.onclick,'function');
  }
  toggleFavorite.onclick();
  assert.equal(songList.children[0].dataset.favorite,'true');
  favoritesTab.onclick();
  assert.equal(songList.children[0].textContent,'ハノン 第41番');
  toggleFavorite.onclick();
  studyTab.onclick();
  shelves.children[1].onclick();
  ranges.children[1].onclick();
  assert.equal(songList.children.length,5);
  assert(songList.children.every(row=>row.disabled));
  assert(selection.hidden && !emptyList.hidden);
  shelves.children[2].onclick();
  ranges.children[1].onclick();
  assert.equal(songList.children.length,10);
  classicalTab.onclick();
  assert(ranges.hidden && !shelves.hidden);
  assert.deepEqual(songList.children.filter(row=>row.disabled).map(row=>row.textContent),
    ['エリーゼのために','月光 第1楽章','悲愴 第2楽章']);
  assert.equal(selectedTitle.textContent,'よろこびの歌');
  const play = load('play.html');
  assert(!play.includes('opensheetmusicdisplay.min.js'));
  for (const file of ['hanon-musicxml','engraving']) assert(play.includes('js/shared/'+file+'.js'));
  assert(load('js/shared/engraving.js').includes('js/vendor/osmd/opensheetmusicdisplay.min.js'));
  shelves.children[1].onclick();
  assert(songList.children.every(row=>row.disabled));
  shelves.children[0].onclick();
  assert(songList.children.some(row=>row.textContent==='よろこびの歌'));
  toggleFavorite.onclick();
  assert.equal(toggleFavorite['aria-pressed'],'true');
  classicalTab.onkeydown({key:'ArrowRight',preventDefault(){}});
  assert.equal(favoritesTab.tabIndex,0);
  assert.equal(classicalTab.tabIndex,-1);
  assert(!selection.hidden && emptyList.hidden);
  assert.deepEqual(songList.children.map(row=>row.textContent),['よろこびの歌']);
  const savedList=openPage('play','',storage).ids;
  savedList.favoritesTab.onclick();
  assert.equal(savedList.selectedTitle.textContent,'よろこびの歌');
  savedList.toggleFavorite.onclick();
  assert(!savedList.emptyList.hidden && savedList.selection.hidden);
  assert.equal(savedList.songList.children.length,0);
  const invalid=openPage('play','',new Map([['claviohub.favorites.v1','{']])).ids;
  invalid.favoritesTab.onclick();
  assert(!invalid.emptyList.hidden && invalid.selection.hidden);
  console.log('曲名リスト、タブ切り替え、お気に入りの保存と解除を確認しました。');
  assert.equal(concert.ids.goHome.hash,menu.link('play').hash);
  const piano=openPage('piano',menu.link('piano').hash);
  piano.run('keyAt(60).onclick({detail:0})');
  assert.equal(piano.ids.noteOctave.textContent,'C4');
  const pitch=openPage('pitch',piano.ids.goHome.hash);
  await pitch.mic();
  assert.equal(pitch.ids.noteOctave.textContent,'A4');
  const resumed=openPage('scale',openPage('home',pitch.ids.goHome.hash).ids.start.hash);
  assert.equal(resumed.run('count'),1);
  assert.notEqual(resumed.run('question.midi'),scale.run('question.midi'));
  resumed.ids.hint.onclick();
  const again=openPage('scale',openPage('home',resumed.ids.goHome.hash).ids.start.hash);
  assert.equal(again.run('question.midi'),resumed.run('question.midi'));
  assert(again.run('hint'));
  const metro=openPage('metronome',menu.link('metronome').hash);
  metro.ids.faster.onclick();
  assert.equal(metro.ids.tempoNumber.value,81);
  metro.ids.metroMeter.onchange({target:{value:'6/8'}});
  metro.ids.metroVolume.oninput({target:{value:'0'}});
  metro.ids.metroToggle.onclick();
  assert.equal(metro.ids.metroToggle['aria-pressed'],'true');
  assert.equal(metro.ids.metroLevel.textContent,'消音');
  metro.run('window.dispatchEvent({type:"pagehide"})');
  assert.equal(metro.ids.metroToggle['aria-pressed'],'false');
  const reading=openPage('scale',openPage('home',metro.ids.goHome.hash).ids.start.hash);
  assert.equal(reading.ids.tempoNumber.value,81);
  assert.equal(reading.ids.metroMeter.value,'6/8');
  reading.ids.metroOpen.onclick();
  assert.equal(reading.ids.metroDetails.hidden,false);
  reading.ids.metroOpen.onclick();
  assert.equal(reading.ids.metroDetails.hidden,true);
  reading.ids.size8.onclick();
  assert.equal(reading.run('notes.length'),8);
  reading.run('answer(question.midi+1)');
  assert.equal(reading.run('position'),0);
  reading.run('press(question.midi);press(question.midi)');
  assert.equal(reading.run('position'),2);
  await Promise.resolve();
  assert.equal(reading.ids.scoreMode,undefined);
  assert.equal(reading.ids.staff,undefined);
  assert(reading.run("$('vexStaff').last.notes===notes"));
  assert.equal(reading.ids.vexStaff.last.position,2);
  assert.equal(reading.ids.vexStaff['aria-label'],'8音中の3音目');
  const beforeRetry=reading.run('JSON.stringify({notes,position,question,count,streak,hint,missed})');
  await reading.run('const ready=VexReading.ready; VexReading.ready=async()=>{throw Error()}; staff()');
  assert.equal(reading.ids.scoreError.hidden,false);
  assert.equal(reading.ids.vexStaff.hidden,true);
  reading.run('answer(question.midi); VexReading.ready=ready');
  reading.ids.retryScore.onclick();
  await Promise.resolve();
  assert.equal(reading.ids.scoreError.hidden,true);
  assert.equal(reading.ids.vexStaff.hidden,false);
  assert.equal(reading.run('JSON.stringify({notes,position,question,count,streak,hint,missed})'),beforeRetry);
  const returned=openPage('scale',openPage('home',reading.ids.goHome.hash).ids.start.hash);
  assert.equal(returned.run('position'),2);
  assert.equal(returned.run('JSON.stringify(notes)'),reading.run('JSON.stringify(notes)'));
  for (let i=2;i<=8;i++) {
    await Promise.resolve();
    assert.equal(returned.ids.vexStaff.last.position,i);
    if (i<8) returned.run('press(question.midi)');
  }
  assert.equal(returned.run('complete()'),true);
  assert.equal(returned.ids.vexStaff['aria-label'],'演奏完了');
  assert.equal(returned.ids.phraseEnd.hidden,false);
  returned.ids.repeatPhrase.onclick();
  assert.equal(returned.run('position'),0);
  assert.equal(returned.run('JSON.stringify(notes)'),reading.run('JSON.stringify(notes)'));
  returned.ids.size4.onclick();
  assert.equal(returned.run('notes.length'),4);
  await Promise.resolve();
  assert.equal(returned.ids.vexStaff.last.notes.length,4);
  assert.equal(returned.ids.vexStaff.last.position,0);
  returned.ids.metroToggle.onclick();
  assert.equal(returned.ids.metroToggle['aria-pressed'],'true');
  returned.ids.metroToggle.onclick();
  returned.ids.size1.onclick();
  assert.equal(returned.run('notes.length'),1);
  await Promise.resolve();
  assert.equal(returned.ids.vexStaff.last.notes.length,1);
  assert.equal(returned.ids.vexStaff['aria-label'],'練習する音符');
  console.log('Passed: embedded and standalone metronome, tempo transfer, 4/8-note progress, retries and return to single reading.');
  console.log('Passed: document links, assets, settings, keyboard, simulated mic and session resume.');
})().catch(e=>{console.error(e);process.exitCode=1});
