// 試し：下に残った波の上に、ときどきサーフィンする犬・潮を吹くクジラが出てくる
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
  function next() {
    // 同じものが続きすぎないように、交互に近い出し方にする
    var who = last === 'dog' ? (Math.random() < .75 ? 'whale' : 'dog') : (Math.random() < .75 ? 'dog' : 'whale');
    last = who;
    if (who === 'dog') run(dog, 'go', 9000);
    else run(whale, 'go', 5200, function () { whale.style.left = (Math.random() < .5 ? 6 + Math.random() * 18 : 66 + Math.random() * 18) + '%';  // 真ん中の帯を避けて左右に出す });
    setTimeout(next, 10000 + Math.random() * 7000);
  }
  // 最初の演出（波が覆って引く〜文字）が終わってから
  setTimeout(next, 4800);
})();
