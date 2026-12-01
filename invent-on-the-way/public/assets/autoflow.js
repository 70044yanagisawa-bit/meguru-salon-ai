// スマホだけ：data-autoflow の並び（所属ライバー・担当者）を横スクロールにし、
// 1枚ずつ止まりながら、なめらかに自動で次へ送る（data-autoflow="ミリ秒" で止まる時間）。
// ・指で触ったら止まり、離して4秒後にまた送り始める ・最後まで行ったら最初へ戻る
// ・画面の外では止める ・「動きを減らす」設定の端末では自動で送らない（指での横スクロールはできる）
(function () {
  var mq = window.matchMedia('(max-width:760px)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lists = [].slice.call(document.querySelectorAll('[data-autoflow]'));
  if (!lists.length) return;

  lists.forEach(function (el) {
    var wait = parseInt(el.getAttribute('data-autoflow'), 10) || 4000;
    var timer = 0, visible = false, held = false;
    function apply() { el.classList.toggle('af', mq.matches); el.scrollLeft = 0; schedule(); }
    function items() { return [].slice.call(el.children); }
    function next() {
      if (!mq.matches || held || !visible) return schedule();
      var pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
      var list = items(), x = el.scrollLeft + 2;
      var max = el.scrollWidth - el.clientWidth;
      var target = list.map(function (c) { return c.offsetLeft - list[0].offsetLeft; }).filter(function (l) { return l > x; })[0];
      if (target === undefined || el.scrollLeft >= max - 2) target = 0;   // 最後まで来たら最初へ
      el.scrollTo({ left: Math.min(target, max), behavior: 'smooth' });
      schedule();
    }
    function schedule() { clearTimeout(timer); if (!reduce && mq.matches) timer = setTimeout(next, wait); }
    function hold() { held = true; clearTimeout(timer); }
    function release() { held = false; clearTimeout(timer); if (!reduce && mq.matches) timer = setTimeout(next, 4000); }
    el.addEventListener('touchstart', hold, { passive: true });
    el.addEventListener('touchend', release, { passive: true });
    el.addEventListener('pointerdown', hold);
    el.addEventListener('pointerup', release);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0.4 }).observe(el);
    } else { visible = true; }
    if (mq.addEventListener) mq.addEventListener('change', apply);
    apply();
  });
})();
