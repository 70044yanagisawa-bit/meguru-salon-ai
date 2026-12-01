// スマホだけ：data-autoflow の並び（所属ライバー・担当者）を、一定の速さでゆっくり横に流し続ける。
// 指での横スクロールはしない（流れるだけ）。カードのリンクはタップできる。
// ・同じ並びを後ろに複製して、途切れずにつなげる ・動かすのはGPUのアニメーション（軽い）
// ・画面の外では止める ・「動きを減らす」設定の端末では流さず、指で横にスクロールする形にする
// data-autoflow="数字" は流れる速さ（1秒に進むpx）
(function () {
  var mq = window.matchMedia('(max-width:760px)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lists = [].slice.call(document.querySelectorAll('[data-autoflow]'));
  if (!lists.length) return;
  var T = document.documentElement.dataset.t; if (T === '1' || T === '4') return;   // 重さの切り分けテスト用（?t=1 / ?t=4）


  lists.forEach(function (el) {
    var speed = parseFloat(el.getAttribute('data-autoflow')) || 24;
    var vp = document.createElement('div');            // 見える枠（はみ出しを隠す）
    vp.className = 'af-view';
    el.parentNode.insertBefore(vp, el);
    vp.appendChild(el);

    function measure() {
      var first = el.querySelector('.af-clone');
      if (!first) return;
      var dist = first.offsetLeft - el.children[0].offsetLeft;
      el.style.setProperty('--af-dist', dist + 'px');
      el.style.setProperty('--af-dur', (dist / speed) + 's');
    }
    function apply() {
      el.querySelectorAll('.af-clone').forEach(function (k) { k.remove(); });
      el.classList.remove('af', 'af-run');
      vp.classList.remove('on');
      if (!mq.matches) return;
      vp.classList.add('on');
      el.classList.add('af');
      if (reduce) return;                               // 流さない（指で横スクロール）
      [].slice.call(el.children).forEach(function (c) {
        var k = c.cloneNode(true);
        k.classList.add('af-clone');
        k.setAttribute('aria-hidden', 'true');
        k.querySelectorAll('a,button').forEach(function (a) { a.setAttribute('tabindex', '-1'); });
        el.appendChild(k);
      });
      measure();
      el.classList.add('af-run');
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { el.classList.toggle('af-pause', !es[0].isIntersecting); }).observe(vp);
    }
    if (mq.addEventListener) mq.addEventListener('change', apply);
    window.addEventListener('load', measure);
    apply();
  });
})();
