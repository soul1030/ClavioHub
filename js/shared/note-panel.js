'use strict';
const notePrompt=$('notePrompt').textContent;
function showPitch(midi){
  const blank=midi===null;
  const q=Music.fromPitch(blank?67:midi);
  const inRange=midi>=35&&midi<=85;
  $('notePrompt').textContent=blank?notePrompt:'音名';
  $('noteName').textContent=blank?'—':Music.solfege[q.d%7]+(q.a?'♯':'');
  $('noteOctave').textContent=blank?'':Music.pitchName(midi);
  const svg=$('noteStaff');
  svg.setAttribute('viewBox','-240 -152 480 304');
  svg.innerHTML=Music.score(q,480,blank||!inRange);
  if(!blank&&!inRange)$('notePrompt').textContent='楽譜の表示範囲外';
}
