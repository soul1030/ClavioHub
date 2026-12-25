'use strict';
mountMetronome();
function press(m){
  tone(m);
  showPitch(m);
  paint(m,'lit');
}
function freeKeyboard(){
  const d=Number($('octave').value)*7;
  buildKeys(d,d+14,press);paint();showPitch(null);
}
$('octave').onchange=freeKeyboard;
freeKeyboard();
