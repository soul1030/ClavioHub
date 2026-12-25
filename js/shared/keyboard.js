'use strict';
function keyAt(m){return $('keys').querySelector('[data-pitch="'+m+'"]')}
function buildKeys(first,last,onPress){
  const keys=$('keys');
  const n=last-first+1;
  if(keys.dataset.range!==first+'-'+last){
    keys.dataset.range=first+'-'+last;
    keys.replaceChildren();
    const add=(m,black,pos)=>{
      const b=document.createElement('button');
      b.dataset.pitch=m;
      b.className=black?'black':'white';
      b.setAttribute('aria-label',Music.pitchName(m));
      if(black){
        b.style.left=(pos/n*100)+'%';b.style.width=(.61/n*100)+'%';
      }else if(m%12===0){
        b.textContent=Music.pitchName(m);
        if(m===60)b.classList.add('middle');
      }
      b.onpointerdown=e=>{if(e.button===0){e.preventDefault();onPress(m)}};
      b.onclick=e=>{if(e.detail===0)onPress(m)};
      keys.append(b);
    };
    for(let i=first;i<=last;i++){
      const m=Music.natural(i);
      add(m,false);
      if(i<last && Music.natural(i+1)===m+2)add(m+1,true,i-first+1);
    }
  }
}
function paint(m,state,hintPitch){
  $('keys').querySelectorAll('.lit,.good,.bad').forEach(b=>b.classList.remove('lit','good','bad'));
  if(hintPitch!=null)keyAt(hintPitch)?.classList.add('lit');
  if(m!=null)keyAt(m)?.classList.add(state);
}
