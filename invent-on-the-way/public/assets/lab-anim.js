// 試し：①ロゴの線が描かれる ②見出しが1文字ずつ現れる
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || /^(2|4)$/.test(document.documentElement.dataset.t || '');   // ?t=2 / ?t=4 は演出なし（重さの切り分けテスト用）
  // 見出しを1文字ずつに分ける（<span class="ib"> の折り返しは保つ）
  document.querySelectorAll('[data-chars]').forEach(function (h) {
    var i = 0, base = parseFloat(h.dataset.chars) || 0;
    h.querySelectorAll('.ib').forEach(function (part) {
      var t = part.textContent; part.textContent = '';
      t.split('').forEach(function (c) {
        var s = document.createElement('span');
        s.className = 'ch'; s.textContent = c;
        s.style.animationDelay = (base + i * 0.06) + 's'; i++;
        part.appendChild(s);
      });
    });
  });
  var timer;
  function play() {
    var root = document.querySelector('.lab-fv');
    clearTimeout(timer);
    root.classList.remove('play', 'sweep'); void root.offsetWidth;
    root.classList.add('sweep');                       // 青い波が下から全体を覆い、下へ引いて下の方に残る
    timer = setTimeout(function () { root.classList.add('play'); }, 900);  // 波が引き始めたら中身の演出を開始
  }
  if (reduce) { document.querySelector('.lab-fv').classList.add('static'); }
  else { play(); }
  var btn = document.getElementById('replay');
  if (btn) btn.addEventListener('click', play);
})();
