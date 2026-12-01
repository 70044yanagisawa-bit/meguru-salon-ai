// スマホだけ：data-autoflow の並び（所属ライバー・担当者）を横スクロールにし、ゆっくり自動で横に流す。
// ・指で触ったら止まり、離して3秒後にまた流れる ・最後まで行ったら最初につながる（同じ並びを後ろに複製）
// ・画面の外では止める ・「動きを減らす」設定の端末では自動で流さない（指での横スクロールはできる）
(function () {
  var mq = window.matchMedia('(max-width:760px)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SPEED = 28; // 1秒に進む距離（px）
  var lists = [].slice.call(document.querySelectorAll('[data-autoflow]'));
  if (!lists.length) return;

  lists.forEach(function (el) {
    var st = { el: el, pos: 0, paused: false, visible: false, resumeT: 0, setW: 0, on: false };
    el._af = st;
    function setup() {
      teardown();
      if (!mq.matches) return;
      el.classList.add('af');
      st.on = true;
      if (reduce) return;
      var items = [].slice.call(el.children);
      items.forEach(function (c) {
        var k = c.cloneNode(true);
        k.setAttribute('aria-hidden', 'true');
        k.classList.add('af-clone');
        k.querySelectorAll('a,button').forEach(function (a) { a.setAttribute('tabindex', '-1'); });
        el.appendChild(k);
      });
      measure();
    }
    function teardown() {
      el.classList.remove('af');
      el.querySelectorAll('.af-clone').forEach(function (k) { k.remove(); });
      st.on = false; st.pos = 0; el.scrollLeft = 0;
    }
    function measure() {
      var first = el.querySelector('.af-clone');
      st.setW = first ? first.offsetLeft - el.children[0].offsetLeft : 0;
    }
    function hold() { st.paused = true; clearTimeout(st.resumeT); }
    function release() { clearTimeout(st.resumeT); st.resumeT = setTimeout(function () { st.pos = el.scrollLeft; st.paused = false; }, 3000); }
    el.addEventListener('touchstart', hold, { passive: true });
    el.addEventListener('touchend', release, { passive: true });
    el.addEventListener('pointerdown', hold);
    el.addEventListener('pointerup', release);
    el.addEventListener('mouseenter', hold);
    el.addEventListener('mouseleave', release);
    el.addEventListener('scroll', function () {
      if (!st.setW) return;
      // 指で動かしたときも、複製のところまで来たら本物の位置へ戻してつなげる
      if (el.scrollLeft >= st.setW) { el.scrollLeft -= st.setW; st.pos = el.scrollLeft; }
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { st.visible = es[0].isIntersecting; }).observe(el);
    } else { st.visible = true; }
    st.setup = setup; st.measure = measure;
    setup();
  });

  if (mq.addEventListener) mq.addEventListener('change', function () { lists.forEach(function (el) { el._af.setup(); }); });
  window.addEventListener('resize', function () { lists.forEach(function (el) { if (el._af.on) el._af.measure(); }); });
  window.addEventListener('load', function () { lists.forEach(function (el) { if (el._af.on) el._af.measure(); }); });

  if (reduce) return;
  var last = 0;
  function tick(t) {
    var dt = last ? Math.min((t - last) / 1000, 0.1) : 0; last = t;
    lists.forEach(function (el) {
      var st = el._af;
      if (!st.on || st.paused || !st.visible || !st.setW) return;
      st.pos += SPEED * dt;
      if (st.pos >= st.setW) st.pos -= st.setW;
      el.scrollLeft = st.pos;
    });
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
