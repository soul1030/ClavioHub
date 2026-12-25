'use strict';
const $=id=>document.getElementById(id);
const icons={
  book:'<path d="M12 6C9 4 5.5 4 2 5v14c3.5-1 7-1 10 1 3-2 6.5-2 10-1V5c-3.5-1-7-1-10 1Zm0 0v14"/>',
  user:'<circle cx="12" cy="7.5" r="3.8"/><path d="M4.5 20c0-4.3 3.4-6.5 7.5-6.5s7.5 2.2 7.5 6.5"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
  star:'<path d="m12 2 3.1 6.55 7.15.96-5.23 5.03 1.32 7.1L12 18.17l-6.34 3.47 1.32-7.1-5.23-5.03 7.15-.96Z"/>',
  metronome:'<path d="M10 3h4l4.5 17.5h-13ZM12 17l8-14M15.5 7l3.4 2M7 17h10"/>',
  play:'<path d="M6.5 4v16l13-8z" fill="currentColor"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3.1 3 0 1 1 4.4 2.7Q12 12.4 12 14M12 17v.1"/>',
  sliders:'<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h3m4 0h11"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  check:'<circle cx="12" cy="12" r="9.5"/><path d="m8 12 2.8 3 5.7-6"/>',
  fire:'<path d="M13 2c0 5-6 6-5 11-2-1-2.5-2.6-2.5-4C1 15 5 22 12 22s10.5-7 6.5-13c0 2-1 3-2 3 1.4-4-1-8-3.5-10Z"/><path d="M10 21c-2-3 2-4 2-6 2 2 3.8 4 2 6"/>',
  reset:'<path d="M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6"/>',
  skip:'<path d="M5 5v14l10-7zM19 5v14"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 5.5q6 6.5 0 13"/>',
  bulb:'<path d="M9 17c0-3-4-3.4-4-8a7 7 0 0 1 14 0c0 4.6-4 5-4 8zM10 21h4M9 9q0-2 2-3"/>',
  mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6"/>',
  stop:'<rect x="5" y="5" width="14" height="14" fill="currentColor" rx="2"/>',
  piano:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 4v16M15 4v16M8 5v8h2V5M14 5v8h2V5"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5M12 7.5v.1"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',down:'<path d="m6 9 6 6 6-6"/>'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>';
$('headerActions').insertAdjacentHTML('beforeend',`
  <button type="button" id="openDictionary" aria-label="ピアノ辞書" aria-haspopup="dialog" aria-controls="dictionary">
    <i data-icon="book"></i><span><span class="dictionaryPrefix">ピアノ</span>辞書</span>
  </button>
  <button type="button" id="login" class="outline" disabled title="ログイン機能は準備中です" aria-label="ログイン（準備中）">
    <i data-icon="user"></i>ログイン
  </button>`);
document.body.insertAdjacentHTML('beforeend',`<dialog id="guide" aria-labelledby="how">
  <div class="dialogHeader"><h2 id="how">ClavioHub の使い方</h2><button class="close" aria-label="閉じる"><i data-icon="x"></i></button></div>
  <p>ホームで練習を選びます。左上のピアノのアイコンを押すと、マイクが停止してホームに戻ります。</p>
  <h3><i data-icon="play"></i>楽譜を見ながら演奏する</h3>
  <p>「演奏」で曲を選び、練習する手と譜面の大きさを決めます。自動譜めくりは4拍のカウント後、指定テンポで進みます。紫の小節を目印に弾いてください。手動なら自分のペースでページを送れます。マイクや採点は使いません。</p>
  <p>「指番号」をオンにすると、右手は五線の上、左手は下に運指の例が出ます。両手とも親指から小指まで順に1〜5です。和音では高い音の指番号が上に並びます。</p>
  <p>ハノン第31〜60番は音型や反復を練習用に再構成しています。「練習範囲」で調や課題を選べる曲があります。</p>
  <h3><i data-icon="mic"></i>ピアノで読譜練習する</h3>
  <p>「マイクを開始」を押して使用を許可します。環境音の測定中は約2秒間静かに待ち、表示が消えたらペダルを離して一音ずつ弾いてください。基準は A4 = 440 Hz です。オクターブまで判定します。</p>
  <p>「マイク設定」で、音を拾いにくいときは感度を上げ、誤反応が多いときは下げます。置き場所や周囲の音が変わったら「環境音を再測定」を押してください。音声は端末内で解析し、録音の保存や送信はしません。</p>
  <h3><i data-icon="piano"></i>画面の鍵盤で弾く</h3>
  <p>マイクなしでも鍵盤を押して回答できます。紫の点が中央のド（C4）です。音域に応じて鍵盤が切り替わります。</p>
  <h3><i data-icon="bulb"></i>音がわからないとき</h3>
  <p>「ヒント」で音名と鍵盤の位置を、「お手本」で音の高さを確認できます。正解すると自動で次の音に進みます。間違えたときやスキップしたときは連続正解が途切れます。</p>
  <h3><i data-icon="piano"></i>続けて読む</h3>
  <p>「4音」「8音」を選ぶと、紫の印が次に弾く音を示します。正しい音を弾くまでその場で待ちます。「お手本」は今の一音を鳴らします。最後まで弾いたら、同じフレーズを繰り返すか次に進めます。</p>
  <h3><i data-icon="metronome"></i>テンポを合わせる</h3>
  <p>読譜練習と自由演奏では、再生ボタンで拍を刻めます。BPMの数字を押すと、拍子や音量も調整できます。タップで設定するときは、拍に合わせて2回以上押します。読譜では音の高さだけを判定します。</p>
  <p>マイクがクリック音を拾う場合は、イヤホンを使うか音量を0にして光る拍に合わせてください。ページを離れると再生は止まります。</p>
  <h3><i data-icon="sound"></i>練習ツールを使う</h3>
  <p>「自由演奏」は押した鍵盤の音を鳴らし、「音名チェック」はマイクでピアノの音を拾います。どちらも音名と楽譜を確認でき、読譜練習の成績には影響しません。</p>
</dialog>`);
function initUI(){
  document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
  document.querySelectorAll('dialog').forEach(d=>d.querySelector('.close').onclick=()=>d.close());
}
initUI();
function notice(msg){$('notice').textContent=msg;$('notice').hidden=!msg}

// The practice session is tab-local. Only settings persist between sessions.
const practice = (() => {
  const key = 'claviohub.practice.v2';
  function read() {
    try { return JSON.parse(sessionStorage.getItem(key)) || {}; }
    catch { return {}; }
  }
  let state = read();
  const local = location.protocol === 'file:';
  function save(next) {
    state = next;
    try { sessionStorage.setItem(key, JSON.stringify(state)); } catch {}
    // Different local HTML files may have separate browser storage.
    if (local) {
      const token = '#practice=' + btoa(JSON.stringify(state));
      for (const a of document.querySelectorAll('a[href*=".html"]')) {
        a.hash = token;
      }
    }
  }
  if (local && location.hash.startsWith('#practice=')) {
    try {
      const data = JSON.parse(atob(location.hash.slice(10)));
      if (data && typeof data === 'object' && !Array.isArray(data)) state = data;
      history.replaceState(null, '', location.href.split('#')[0]);
    } catch {}
  }
  if (local && Object.keys(state).length) save(state);
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      const latest = read();
      if (Object.keys(latest).length) save(latest);
    }
  });
  return { get: () => state, save };
})();
