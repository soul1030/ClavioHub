'use strict';

function updateHome() {
  $('startLabel').textContent = practice.get().question ? '練習を続ける' : '練習を始める';
}

bindSettings($('homeSettings'), updateHome);
window.addEventListener('pageshow', updateHome);
updateHome();
