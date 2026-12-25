'use strict';

// Tempo is in quarter notes per minute, or dotted quarters for compound duple.
const Metronome = (() => {
  const defaults = {bpm:80, meter:'4/4', volume:48, accent:true};
  const meters = ['2/4','3/4','4/4','6/8'];
  function clean(raw) {
    const number = (n, fallback, min, max) => Number.isFinite(n)
      ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
    return {
      bpm:number(raw?.bpm, 80, 30, 240),
      meter:meters.includes(raw?.meter) ? raw.meter : defaults.meter,
      volume:number(raw?.volume, 48, 0, 100),
      accent:raw?.accent !== false
    };
  }
  function beatLength(cfg) { return 60 / cfg.bpm / (cfg.meter === '6/8' ? 3 : 1); }
  function strength(index,cfg) {
    if (!cfg.accent) return 0;
    if (!index) return 2;
    return cfg.meter === '6/8' && index === 3 ? 1 : 0;
  }
  function tapTempo() {
    let history = [];
    return time => {
      const gap = time - history.at(-1);
      if (gap > 2100) history = [];
      else if (gap < 150) return null;
      history.push(time);
      if (history.length > 6) history.shift();
      if (history.length < 2) return null;
      return clean({bpm:60000 * (history.length - 1)/(time-history[0])}).bpm;
    };
  }
  // The scheduler only wakes JS to refill the queue. AudioContext sets the exact onset.
  class Clock {
    constructor(ctx, cfg, draw) {
      this.ctx = ctx;
      this.cfg = cfg;
      this.draw = draw;
      this.notes = new Set();
      this.queue = [];
      this.index = 0;
      this.next = ctx.currentTime + .035;
      this.endTime = Infinity;
      this.running = false;
    }
    tick(at, i) {
      const level = strength(i,this.cfg);
      this.queue.push({at,i,level});
      if (!this.cfg.volume) return;
      const ctx = this.ctx, osc = ctx.createOscillator(), env = ctx.createGain();
      osc.frequency.value = [850,1160,1550][level];
      const peak = [.19,.26,.34][level] * this.cfg.volume / 100;
      env.gain.setValueAtTime(.00001,at);
      env.gain.linearRampToValueAtTime(peak,at+.0015);
      env.gain.exponentialRampToValueAtTime(.00001,at+.034);
      osc.connect(env).connect(ctx.destination);
      this.notes.add(osc);
      osc.onended = () => {
        this.notes.delete(osc);
        osc.disconnect();
        env.disconnect();
      };
      osc.start(at);
      osc.stop(at+.037);
    }
    fill() {
      const now = this.ctx.currentTime;
      const step = beatLength(this.cfg), n = Number(this.cfg.meter[0]);
      if (this.next < now) {
        // After a stall, do not replay past clicks in a burst.
        const lost = Math.ceil((now-this.next)/step);
        this.next += lost*step;
        this.index = (this.index + lost)%n;
      }
      while (this.next < Math.min(now+.085, this.endTime)) {
        this.tick(this.next,this.index);
        this.index = (this.index+1)%n;
        this.next += step;
      }
    }
    start() {
      if (this.running) return;
      this.running = true;
      const pump = () => {
        if (!this.running) return;
        this.fill();
        this.timer = setTimeout(pump,22);
      };
      const refresh = () => {
        if (!this.running) return;
        let beat;
        while (this.queue.length && this.queue[0].at <= this.ctx.currentTime) beat = this.queue.shift();
        if (beat) this.draw(beat.i);
        this.frame = requestAnimationFrame(refresh);
      };
      pump();
      refresh();
    }
    change(cfg) {
      const now = this.ctx.currentTime;
      const fraction = (this.next - now) / beatLength(this.cfg);
      this.cfg = cfg;
      this.next = now + Math.max(0,fraction) * beatLength(cfg);
    }
    stop() {
      this.running = false;
      clearTimeout(this.timer);
      if (this.frame != null) cancelAnimationFrame(this.frame);
      this.queue.length = 0;
      for (const osc of this.notes) {
        try { osc.stop(); } catch {}
      }
      this.notes.clear();
      this.draw(-1);
    }
  }
  return {Clock,clean,meters,tapTempo,beatLength,strength};
})();
if (typeof module !== 'undefined') module.exports = Metronome;

function mountMetronome(full=false) {
  const host = $('metronome');
  const storeKey = 'claviohub.tempo.v1';
  const load = () => {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storeKey)); } catch {}
    const incoming = location.protocol==='file:' ? practice.get().tempo : null;
    return Metronome.clean(incoming || saved || practice.get().tempo);
  };
  let cfg = load(), clock = null;
  let tap = Metronome.tapTempo();
  const play = '<button id="metroToggle" class="primary" aria-label="メトロノームを開始" aria-pressed="false"></button>';
  const dots = '<div id="beatLights" class="metroDots" aria-hidden="true"></div>';
  const open = full ? '' : '<button id="metroOpen" aria-expanded="false" aria-controls="metroDetails"><i data-icon="metronome"></i><span id="metroRead"></span>'+dots+'<i data-icon="down"></i></button>';
  host.className = full ? 'metroBox' : 'metroDock';
  host.insertAdjacentHTML('beforeend',
    (full ? dots : '<div class="metroBar">'+play+open+'</div>')+
    '<div id="metroDetails" '+(full?'':'hidden')+'>'+
    '<div class="metroDisplay">'+
      '<div class="metroTempo"><button id="slower" class="outline" aria-label="テンポを1下げる">−</button>'+
      '<label class="tempoLabel"><input type="number" id="tempoNumber" class="tempoNumber" min="30" max="240" step="1" inputmode="numeric" aria-label="テンポ BPM"><span id="tempoUnit">BPM</span></label>'+
      '<button id="faster" class="outline" aria-label="テンポを1上げる">＋</button></div>'+
      '<input id="tempoRange" type="range" aria-label="テンポ調整" min="30" max="240">'+
      '<div class="metroLimits"><span>30</span><span>240</span></div>'+
    '</div>'+
    '<div class="metroParameters">'+
      '<div class="meterLine"><label for="metroMeter">拍子</label><select id="metroMeter">'+
      Metronome.meters.map(v=>'<option>'+v+'</option>').join('')+'</select>'+
      '<label class="accentLabel"><input id="metroAccent" type="checkbox">強拍を強調</label></div>'+
      '<div class="volumeLine"><label for="metroVolume">音量</label><input type="range" id="metroVolume" min="0" max="100"><output id="metroLevel" for="metroVolume"></output></div>'+
      '<button id="metroTap" class="outline">タップでテンポを設定</button>'+
    '</div></div>'+(full ? play : '')+
    '<p id="metroError" role="alert" hidden></p>');
  const error = $('metroError'), toggle = $('metroToggle'), details = $('metroDetails');
  const draw = index => {
    $('beatLights').classList.toggle('six',cfg.meter==='6/8');
    $('beatLights').innerHTML = Array.from({length:Number(cfg.meter[0])}, (_,i) =>
      '<b class="'+(Metronome.strength(i,cfg)?'accent ':'')+(i===index?'now':'')+'"></b>').join('');
  };
  function render() {
    const active = !!clock, verb = active?'停止':'開始';
    toggle.innerHTML = '<i>'+icon(active?'stop':'play')+'</i>'+(full?verb:'');
    toggle.setAttribute('aria-label','メトロノームを'+verb);
    toggle.setAttribute('aria-pressed',String(active));
    $('tempoNumber').value = $('tempoRange').value = cfg.bpm;
    $('metroMeter').value = cfg.meter;
    $('metroAccent').checked = cfg.accent;
    $('metroVolume').value = cfg.volume;
    $('metroLevel').textContent = cfg.volume ? cfg.volume+'%' : '消音';
    $('tempoUnit').textContent = cfg.meter==='6/8'?'BPM・付点四分音符':'BPM';
    if (!full) {
      $('metroRead').textContent = cfg.bpm+' BPM';
      $('metroOpen').title = 'メトロノーム設定 ・ '+cfg.meter;
      $('metroOpen').setAttribute('aria-label','メトロノーム設定 '+cfg.bpm+' BPM '+cfg.meter);
    }
    if (!active) draw(-1);
  }
  function stop() {
    clock?.stop();
    clock = null;
    render();
  }
  function start() {
    error.hidden = true;
    try {
      const ctx = context();
      const current = new Metronome.Clock(ctx,cfg,draw);
      clock = current;
      clock.start();
      render();
      if (ctx.state==='suspended' || ctx.state==='interrupted') {
        ctx.resume().catch(() => { if (clock===current) fail(); });
      }
    } catch { fail(); }
  }
  function fail() {
    stop();
    error.textContent = '再生できません。端末の音声設定を確認してもう一度開始してください。';
    error.hidden = false;
  }
  function update(partial, tapped=false) {
    const before = cfg;
    cfg = Metronome.clean({...cfg,...partial});
    if (!tapped && 'bpm' in partial) tap = Metronome.tapTempo();
    if (clock && cfg.meter!==before.meter) { stop(); start(); }
    else if (clock) clock.change(cfg);
    try { localStorage.setItem(storeKey,JSON.stringify(cfg)); } catch {}
    practice.save({...practice.get(),tempo:cfg});
    render();
  }
  toggle.onclick = () => clock ? stop() : start();
  $('slower').onclick = () => update({bpm:cfg.bpm-1});
  $('faster').onclick = () => update({bpm:cfg.bpm+1});
  $('tempoNumber').onchange = e => update({bpm:e.target.value ? Number(e.target.value) : cfg.bpm});
  $('tempoNumber').onfocus = e => e.target.select();
  $('tempoRange').oninput = e => update({bpm:Number(e.target.value)});
  $('metroMeter').onchange = e => update({meter:e.target.value});
  $('metroVolume').oninput = e => update({volume:Number(e.target.value)});
  $('metroAccent').onchange = e => update({accent:e.target.checked});
  let resetTap;
  $('metroTap').onclick = () => {
    const bpm = tap(performance.now());
    if (bpm) update({bpm},true);
    $('metroTap').textContent = bpm ? 'タップ ・ '+bpm+' BPM' : 'もう一度タップ';
    clearTimeout(resetTap);
    resetTap = setTimeout(()=>$('metroTap').textContent='タップでテンポを設定',2100);
  };
  if (!full) {
    const btn = $('metroOpen');
    btn.querySelectorAll('i').forEach(i=>i.innerHTML=icon(i.dataset.icon));
    const fold = hidden => {
      details.hidden = hidden;
      btn.setAttribute('aria-expanded',String(!hidden));
    };
    fold(true);
    btn.onclick = () => fold(!details.hidden);
    document.addEventListener('pointerdown',e=>{ if (!details.hidden && !host.contains(e.target)) fold(true); });
    document.addEventListener('keydown',e=>{ if (e.key==='Escape' && !details.hidden) { fold(true); btn.focus(); } });
    window.addEventListener('pagehide',()=>fold(true));
    host.addEventListener('focusout',e=>{ if (e.relatedTarget && !host.contains(e.relatedTarget)) fold(true); });
  } else {
    document.addEventListener('keydown',e=>{
      if (e.code==='Space' && !e.repeat && !document.querySelector('dialog[open]') && e.target===document.body) {
        e.preventDefault(); toggle.click();
      }
    });
  }
  $('goHome').addEventListener('click',stop);
  document.addEventListener('visibilitychange',()=>{if (document.hidden) stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',e=>{ if (e.persisted) { cfg=load(); render(); } });
  render();
}
