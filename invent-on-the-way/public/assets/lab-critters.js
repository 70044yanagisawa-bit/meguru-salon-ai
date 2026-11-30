// 試し：下に残った波の上に、サーフィンするブルドッグ・潮を吹くクジラが交互に出てくる
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var fv = document.querySelector('.lab-fv');
  var dog = document.querySelector('.critter.dog');
  var whale = document.querySelector('.critter.whale');
  if (!fv || !dog || !whale) return;
  var last = '';
  function run(el, cls, ms, setup) {
    if (setup) setup();
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, ms);
  }
  // クジラは、真ん中の青い帯を避けて左右どちらかに出す
  function whaleLeft() {
    var x = Math.random() < 0.5 ? 6 + Math.random() * 18 : 66 + Math.random() * 18;
    whale.style.left = x + '%';
  }
  function next() {
    var who = last === 'dog' ? 'whale' : 'dog';   // 犬とクジラを交互に
    last = who;
    if (who === 'dog') run(dog, 'go', 9000);
    else run(whale, 'go', 5200, whaleLeft);
    setTimeout(next, 3500 + Math.random() * 3000);   // 3.5〜6.5秒おきに次が出る
  }
  // 最初の演出（波が覆って引く）が終わってから
  setTimeout(next, 3200);
})();
