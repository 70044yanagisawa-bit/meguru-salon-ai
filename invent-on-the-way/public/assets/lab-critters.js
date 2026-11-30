// FV：下に残った波から、ときどきクジラが顔を出して潮を吹く
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var whale = document.querySelector('.critter.whale');
  if (!whale) return;
  function show() {
    // 真ん中の青い帯を避けて、左右どちらかに出す
    var x = Math.random() < 0.5 ? 6 + Math.random() * 18 : 66 + Math.random() * 18;
    whale.style.left = x + '%';
    whale.classList.remove('go'); void whale.offsetWidth; whale.classList.add('go');
    setTimeout(function () { whale.classList.remove('go'); }, 5200);
    setTimeout(show, 5200 + 3000 + Math.random() * 3000);   // 消えてから3〜6秒後に次
  }
  setTimeout(show, 3200);   // 最初の演出（波が覆って引く）のあと
})();
