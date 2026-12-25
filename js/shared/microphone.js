'use strict';

function micPreferences() {
  const key='claviohub.microphone.v1';
  function load() {
    let saved;
    try { saved=JSON.parse(localStorage.getItem(key)); } catch {}
    const incoming=practice.get().mic;
    const data=location.protocol==='file:' ? incoming || saved : saved || incoming;
    return {
      sensitivity:Number.isFinite(data?.sensitivity)
        ? Math.max(0,Math.min(100,Math.round(data.sensitivity))) : 70,
      auto:data?.auto!==false
    };
  }
  function save(mic) {
    try { localStorage.setItem(key,JSON.stringify(mic)); } catch {}
    practice.save({...practice.get(),mic});
  }
  return {load,save};
}

function setupMic(onNote,paused=()=>false){
  let stream,tracker,frame,source,micPending=false,requestId=0;
  const idleTip=$('tip').textContent;
  const prefs=micPreferences();
  let settings=prefs.load(), calibration=null, noise=0;
  const panel=$('micOptions'), toggle=$('micSettings');
  panel.insertAdjacentHTML('beforeend',`
    <div class="micSensitivity">
      <div class="micSettingRow">
        <label for="micSensitivity">マイク感度</label>
        <output id="micPercent" for="micSensitivity"></output>
      </div>
      <div class="micRange">
        <span>低</span>
        <input id="micSensitivity" type="range" min="0" max="100" step="1" aria-describedby="micSensitivityHelp">
        <span>高</span>
      </div>
      <p id="micSensitivityHelp">音を拾いにくいときは高く、誤反応が多いときは低くします。</p>
    </div>
    <div class="micAmbient">
      <label class="micSettingRow" for="micAuto">環境音の自動測定<input type="checkbox" role="switch" id="micAuto"></label>
      <p id="micAutoHelp" role="status"></p>
      <button class="outline" id="micRecalibrate"><i>${icon('reset')}</i>環境音を再測定</button>
    </div>
    <button id="micClose" aria-label="マイク設定を閉じる"><i>${icon('x')}</i></button>`);
  const sensitivity=$('micSensitivity'), auto=$('micAuto'), retry=$('micRecalibrate');
  const progress=$('micProgress');
  const duration=2000;
  progress.max=duration;
  function showOptions(open) {
    panel.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    if(open) sensitivity.focus();
    else toggle.focus();
  }
  toggle.onclick=()=>showOptions(panel.hidden);
  $('micClose').onclick=()=>showOptions(false);
  panel.addEventListener('keydown',e=>{if(e.key==='Escape')showOptions(false)});

  function updateSlider() {
    sensitivity.value=settings.sensitivity;
    $('micPercent').textContent=settings.sensitivity+'%';
    sensitivity.setAttribute('aria-valuetext',settings.sensitivity+'%');
  }
  function updateSettings() {
    updateSlider();
    auto.checked=settings.auto;
    retry.disabled=!settings.auto || !stream || !!calibration;
    $('micCalibration').hidden=!calibration;
    $('micAutoHelp').textContent=!settings.auto ? '感度の設定だけで判定します。'
      : !stream ? 'マイク開始時に約2秒間、周囲の音を測定します。'
      : calibration ? '測定中は演奏をお待ちください。'
      : '周囲の音に合わせて調整しました。';
    if(stream) $('tip').textContent=calibration
      ? '測定が終わったら、ピアノを一音ずつ弾いてください。'
      : 'ピアノを一音ずつ弾いてください。音声は端末内で処理されます。';
  }
  function prepareMeasurement() {
    noise=0;
    calibration=stream && settings.auto ? {start:null,levels:[]} : null;
    progress.value=0;
    $('heard').textContent='—';
    tracker?.reset();
    tracker?.setSensitivity(settings.sensitivity);
    updateSettings();
  }
  sensitivity.oninput=()=>{
    settings.sensitivity=Number(sensitivity.value);
    tracker?.setSensitivity(settings.sensitivity,noise);
    updateSlider();
    prefs.save(settings);
  };
  auto.onchange=()=>{
    settings.auto=auto.checked;
    prefs.save(settings);
    if(stream)prepareMeasurement();
    else updateSettings();
  };
  retry.onclick=()=>{if(!retry.disabled)prepareMeasurement()};
  window.addEventListener('pageshow',e=>{
    if(e.persisted){settings=prefs.load();updateSettings()}
  });
  updateSettings();
  if (window.isSecureContext === false && location.protocol === 'http:') {
    const message='LAN経由のマイク入力には、端末が信頼するHTTPS接続が必要です。';
    $('tip').textContent=message+($('showKeys')?' 画面の鍵盤で回答できます。':' PC本体では 127.0.0.1 から開いてください。');
    $('mic').onclick=()=>notice(message+' 設定方法は同梱のREADMEをご覧ください。');
    return;
  }
  function interruptInput() {
    if(calibration)prepareMeasurement();
    else tracker?.reset();
  }
  document.addEventListener('claviohub:tone',interruptInput);
  document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',()=>{
    mutedUntil=performance.now()+200;
    interruptInput();
  }));
  const meter=[4,8,13,6,16,24,12,8,17,26,33,19,11,16,23,10,6,17,23,14,7,12,18,10,5];
  $('meter').innerHTML=meter.map(v=>'<span style="height:'+v+'px"></span>').join('');
  function volume(level){
    const scale=level===null ? 1 : Math.min(1.1,Math.log10(1+level*10000)/3);
    Array.from($('meter').children).forEach((bar,i)=>{
      bar.style.height=Math.max(3,meter[i]*scale)+'px';
    });
  }
  function micUI(){
    $('mic').classList.toggle('live',!!stream);
    $('mic').querySelector('i').innerHTML=icon(stream?'stop':'mic');
    $('mic').querySelector('span').textContent=micPending?'許可待ち…':stream?'マイクを停止':'マイクを開始';
    $('meter').classList.toggle('live',!!stream);
    if(!stream)$('tip').textContent=micPending?'ブラウザでマイクの使用を許可してください。もう一度押すと中止します。':idleTip;
  }
  function stopMic(){
    requestId++;micPending=false;cancelAnimationFrame(frame);
    source?.disconnect();source=null;
    stream?.getTracks().forEach(t=>{t.onended=null;t.stop()});stream=null;
    tracker=null;volume(null);prepareMeasurement();micUI();
  }
  $('mic').onclick=async()=>{
    notice('');
    if(stream||micPending){stopMic();return}
    if(!navigator.mediaDevices?.getUserMedia){notice('マイクが利用できません。ブラウザで直接開き、マイクの使用を許可してください。ホームの「自由演奏」はマイクなしで使えます。');return}
    const id=++requestId;
    micPending=true;micUI();
    try{
      const ctx=context();
      const input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1}});
      if(id!==requestId){input.getTracks().forEach(t=>t.stop());return}
      stream=input;micPending=false;
      stream.getAudioTracks()[0].onended=()=>{
        if(id!==requestId)return;
        stopMic();notice('マイクの接続が切れました。接続を確認して、再開してください。');
      };
      tracker=new PitchTracker(ctx.sampleRate);
      const analyser=ctx.createAnalyser();
      analyser.fftSize=tracker.size;
      const samples=new Float32Array(tracker.size);
      source=ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      prepareMeasurement();
      micUI();
      let last=0;
      function listen(now){
        if(id!==requestId)return;
        frame=requestAnimationFrame(listen);
        if(now-last<30)return;
        last=now;
        if(now<mutedUntil||document.querySelector('dialog[open]')||(!calibration&&paused())){volume(0);return}
        analyser.getFloatTimeDomainData(samples);
        if(calibration){
          const level=tracker.measure(samples);
          volume(level);
          calibration.start??=now;
          calibration.levels.push(level);
          const elapsed=now-calibration.start;
          progress.value=Math.min(elapsed,duration);
          if(elapsed>=duration && calibration.levels.length>=12){
            noise=PitchTracker.noiseFloor(calibration.levels);
            calibration=null;
            tracker.setSensitivity(settings.sensitivity,noise);
            updateSettings();
          }
          return;
        }
        const m=tracker.listen(samples,now);
        volume(tracker.level);
        if(m!==null)onNote(m);
      }
      frame=requestAnimationFrame(listen);
    }catch(e){
      if(id!==requestId)return;
      stopMic();
      notice(e.name==='NotAllowedError'?'マイクの許可が必要です。ブラウザでこのページを直接開き、サイト設定でマイクを許可してください。':e.name==='NotFoundError'?'マイクが見つかりません。端末の入力機器を確認してください。':'マイクを開始できません。他のアプリの使用状況や端末のマイク設定を確認してください。');
    }
  };
  window.addEventListener('pagehide',stopMic);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(stream||micPending))stopMic()});
  $('goHome').addEventListener('click',stopMic);
}
