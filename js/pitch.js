'use strict';
showPitch(null);
setupMic(m=>{
  $('heard').textContent=Music.pitchName(m);
  showPitch(m);
});
