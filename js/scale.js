'use strict';

const sheet = document.querySelector('.sheet');
const compact = matchMedia('(max-width: 580px)');
let cfg, question, count, streak, missed, hint, busy;
let advance, feedbackTimer;
let phraseSize = 1, notes = [], position = 0;
const lengths = [1,4,8];
const complete = () => phraseSize > 1 && position === phraseSize;
mountMetronome();

function saveSession() {
  const {tempo, mic} = practice.get();
  practice.save({settings:cfg, question, count, streak, missed, hint, solved:busy,
    tempo, mic, phraseSize, position, notes:phraseSize>1 ? notes : undefined});
}

function restoreSession() {
  clearTimeout(advance);
  clearTimeout(feedbackTimer);
  const state = practice.get();
  cfg = readSettings();
  $('showKeys').checked = cfg.keyboard;
  count = Number.isSafeInteger(state.count) && state.count > 0 ? state.count : 0;
  streak = Number.isSafeInteger(state.streak) && state.streak > 0 ? Math.min(count, state.streak) : 0;
  stats();

  phraseSize = lengths.includes(state.phraseSize) ? state.phraseSize : 1;
  const saved = phraseSize === 1 ? [state.question] : state.question && state.notes;
  const valid = Music.restore(saved,cfg,phraseSize);
  if (valid) {
    notes = valid;
    position = phraseSize>1 && Number.isInteger(state.position)
      ? Math.max(0,Math.min(phraseSize,state.position)) : 0;
    question = notes[Math.min(position,phraseSize-1)];
    if (state.solved && phraseSize===1) return next();
    hint = !!state.hint;
    missed = !!state.missed;
    busy = complete();
    return showQuestion();
  }
  question = undefined;
  next(true);
}

function stats() {
  $('correct').textContent = count;
  $('streak').textContent = streak;
}

let drawRequest = 0;

async function staff() {
  const host = $('vexStaff');
  if (host.hidden) return;
  const single = phraseSize===1;
  if (single) host.style.height = '';
  const box = host.getBoundingClientRect();
  if (!box.height || !box.width) return;
  const layout = single
    ? {width:Math.max(420,Math.round(box.width*228/box.height)),height:228,split:false}
    : Music.phraseLayout(notes,box.width);
  if (!single) {
    const height = Math.min(layout.split ? 344 : 262,Math.max(132,Math.round(box.width*layout.height/layout.width)));
    host.style.height = height+'px';
  }
  const label = single ? '練習する音符' : complete() ? '演奏完了' : phraseSize+'音中の'+(position+1)+'音目';
  host.setAttribute('aria-label',label);
  host.setAttribute('aria-busy','true');
  const request = ++drawRequest;
  try {
    const V = await VexReading.ready();
    if (request!==drawRequest) return;
    VexReading.show(V,host,notes,position,layout);
  } catch (error) {
    if (request!==drawRequest) return;
    console.error(error);
    host.hidden = true;
    $('scoreError').hidden = false;
  } finally {
    if (request===drawRequest) host.removeAttribute('aria-busy');
  }
}

$('retryScore').onclick = () => {
  $('scoreError').hidden = true;
  $('vexStaff').hidden = false;
  staff();
};

function keyboard() {
  $('keyboard').hidden = !$('showKeys').checked;
  const [lo, hi] = Music.ranges[question.clef][cfg.range];
  let first = compact.matches ? lo : Math.min(lo, question.clef === 'treble' ? 21 : 14);
  let last = compact.matches ? hi : Math.max(hi, question.clef === 'treble' ? 42 : 35);
  if (cfg.acc !== 'off' || question.k !== 0) {
    first = Math.min(first, lo - 1);
    last = Math.max(last, hi + 1);
  }
  buildKeys(first, last, press);
  paint(null, null, hint ? question.midi : null);
}

function message(state, text) {
  sheet.dataset.state = state;
  $('feedback').textContent = text;
}

function normal() {
  if (complete()) { message('good',''); return; }
  const prompt = phraseSize===1 ? '楽譜の音を弾いてください' : '紫の音を弾いてください';
  message(hint ? 'hint' : '', hint ? Music.spelled(question) : prompt);
  paint(null, null, hint ? question.midi : null);
}

function showQuestion() {
  for(const n of lengths)$('size'+n).setAttribute('aria-pressed',String(n===phraseSize));
  sheet.dataset.length = String(phraseSize);
  $('retry').hidden = phraseSize===1 || complete();
  $('skip').hidden = complete();
  $('skipText').textContent = phraseSize===1 ? 'スキップ':'次へ';
  $('progress').hidden = phraseSize===1 || complete();
  $('progress').textContent = Math.min(position+1,phraseSize)+' / '+phraseSize;
  $('phraseEnd').hidden = !complete();
  document.querySelector('.bottomline').hidden = complete();
  $('hint').setAttribute('aria-pressed', String(hint));
  $('clef').textContent = question.clef === 'treble' ? 'ト音記号' : 'ヘ音記号';
  $('signature').textContent = Music.keyName(question.k);
  $('accidentals').textContent = {off:'臨時記号なし', mix:'臨時記号ランダム', always:'臨時記号あり'}[cfg.acc];
  if (!position) $('heard').textContent = '—';
  staff();
  keyboard();
  normal();
  saveSession();
}

function next(first = false) {
  clearTimeout(advance);
  clearTimeout(feedbackTimer);
  notes = phraseSize===1 ? [Music.draw(cfg, question?.midi, first)] : Music.phrase(cfg,phraseSize,question?.midi);
  position = 0;
  question = notes[0];
  hint = missed = busy = false;
  showQuestion();
}

function answer(m) {
  if (busy || $('vexStaff').hidden || document.querySelector('dialog[open]')) return;
  clearTimeout(feedbackTimer);
  $('heard').textContent = Music.pitchName(m);
  if (m === question.midi) {
    busy = phraseSize===1;
    count++;
    streak = missed ? 0 : streak + 1;
    if (phraseSize>1) {
      position++;
      hint = missed = false;
      busy = complete();
      if (!busy) question = notes[position];
      stats();
      showQuestion();
      paint(m,'good');
      return;
    }
    message('good', '正解！ ' + Music.spelled(question));
    paint(m, 'good');
    advance = setTimeout(() => next(), 580);
  } else {
    missed = true;
    streak = 0;
    message('bad', m < question.midi ? 'もう少し高い音です' : 'もう少し低い音です');
    paint(m, 'bad', hint ? question.midi : null);
    feedbackTimer = setTimeout(normal, 950);
  }
  stats();
  saveSession();
}

function press(m) {
  if (busy) return;
  tone(m);
  answer(m);
}

function restartPhrase() {
  clearTimeout(feedbackTimer);
  position=0;
  busy=hint=missed=false;
  question=notes[0];
  showQuestion();
}
for (const n of lengths) {
  $('size'+n).onclick=()=>{
    if (phraseSize===n) return;
    phraseSize=n;
    next();
  };
}
$('retry').onclick=$('repeatPhrase').onclick=restartPhrase;
$('newPhrase').onclick=()=>next();
$('reset').onclick = () => $('resetBox').showModal();
$('clear').onclick = () => {
  count = streak = 0;
  stats();
  $('resetBox').close();
  next();
};
$('skip').onclick = () => {
  if (busy) return;
  streak = 0;
  stats();
  next();
};
$('hint').onclick = () => {
  if (busy) return;
  clearTimeout(feedbackTimer);
  hint = !hint;
  $('hint').setAttribute('aria-pressed', String(hint));
  normal();
  saveSession();
};
$('showKeys').onchange = () => {
  cfg.keyboard = $('showKeys').checked;
  keyboard();
  storeSettings(cfg);
  saveSession();
};
$('sample').onclick = () => { if (!busy) tone(question.midi); };
bindSettings($('settings'), settings => {
  cfg = settings;
  next();
});
setupMic(answer, () => busy);
window.addEventListener('resize', () => { staff(); keyboard(); });
window.addEventListener('pagehide', () => {
  clearTimeout(advance);
  clearTimeout(feedbackTimer);
});
window.addEventListener('pageshow', event => { if (event.persisted) restoreSession(); });
restoreSession();
