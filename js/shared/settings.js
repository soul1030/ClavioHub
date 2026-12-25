'use strict';
document.body.insertAdjacentHTML('beforeend',`<dialog id="options" aria-labelledby="settingTitle">
  <form id="config">
    <div class="dialogHeader"><h2 id="settingTitle">出題設定</h2><button type="button" class="close" aria-label="閉じる"><i data-icon="x"></i></button></div>
    <fieldset><legend>音部記号</legend>
      <div class="segments"><label><input type="radio" name="clef" value="treble"><span>ト音記号</span></label><label><input type="radio" name="clef" value="bass"><span>ヘ音記号</span></label><label><input type="radio" name="clef" value="both"><span>両方</span></label></div>
    </fieldset>
    <label class="field" for="key">調号</label><div class="select"><select id="key" name="key"></select><i data-icon="down"></i></div>
    <fieldset><legend>臨時記号 <small>♯　♭　♮</small></legend>
      <div class="segments"><label><input type="radio" name="acc" value="off"><span>なし</span></label><label><input type="radio" name="acc" value="mix"><span>ランダム</span></label><label><input type="radio" name="acc" value="always"><span>毎回</span></label></div>
      <p>調号で変化する音には、元の高さに戻す ♮ が出ます。</p>
    </fieldset>
    <fieldset><legend>音域</legend>
      <div class="segments"><label><input type="radio" name="range" value="0"><span>1オクターブ</span></label><label><input type="radio" name="range" value="1"><span>標準</span></label><label><input type="radio" name="range" value="2"><span>加線を含む広域</span></label></div>
      <p id="rangeText"></p>
    </fieldset>
    <div class="actions"><button type="button" id="defaults">初期設定に戻す</button><button class="primary" type="submit">設定を適用</button></div>
  </form>
</dialog>`);
initUI();
const defaults={clef:'treble',key:'0',acc:'off',range:'1'};
const form=$('config');
for(const k of [0,1,2,3,4,5,6,7,-1,-2,-3,-4,-5,-6,-7]){
  const suffix=k===0?'調号なし':(k>0?'♯':'♭')+' × '+Math.abs(k);
  $('key').add(new Option(Music.keyName(k)+'　'+suffix,String(k)));
}
$('key').add(new Option('ランダム（調号 0〜3 個）','mixed'));
function updateRange(){
  $('rangeText').textContent=['treble','bass'].filter(c=>form.elements.clef.value==='both'||form.elements.clef.value===c).map(c=>{
    const r=Music.ranges[c][form.elements.range.value];
    return (c==='treble'?'ト音 ':'ヘ音 ')+r.map(d=>Music.pitchName(Music.natural(d))).join(' 〜 ');
  }).join('　');
}
function populate(values){
  for(const name in defaults)form.elements[name].value=values[name];
  updateRange();
}

function readSettings() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem('claviohub.v1')); } catch {}
  const input = practice.get().settings || saved || defaults;
  return {
    clef: ['treble', 'bass', 'both'].includes(input.clef) ? input.clef : defaults.clef,
    key: /^(mixed|0|-?[1-7])$/.test(String(input.key)) ? String(input.key) : defaults.key,
    acc: ['off', 'mix', 'always'].includes(input.acc) ? input.acc : defaults.acc,
    range: ['0', '1', '2'].includes(input.range) ? input.range : defaults.range,
    keyboard: input.keyboard !== false
  };
}
function storeSettings(settings) {
  try { localStorage.setItem('claviohub.v1', JSON.stringify(settings)); } catch {}
}
function bindSettings(button, onApply) {
  form.onchange = updateRange;
  $('defaults').onclick = () => populate(defaults);
  button.onclick = () => {
    populate(readSettings());
    $('options').showModal();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const settings = { ...readSettings(), ...Object.fromEntries(new FormData(form)) };
    storeSettings(settings);
    practice.save({ ...practice.get(), settings, question: null, notes: null, position: 0, solved: false, missed: false, hint: false });
    $('options').close();
    onApply(settings);
  };
}
