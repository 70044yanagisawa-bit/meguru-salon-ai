// フェードアップ：スクロールで画面に入った要素を、下からゆっくり浮かび上がらせる（1回だけ）
// ・HTMLで class="reveal" を付けた要素（順番は style="--d:.2s" で指定）
// ・下の GROUPS に当てはまる要素（自動で reveal を付け、並んでいるものは少しずつずらす）
// それ以外の見出し・本文・条件・FAQなどは、読みやすさを優先して固定表示
(function () {
  // 動かすのは「差別化セクション（HTMLで reveal 指定）」「メリットの数字カード」「相談の流れ」の3か所だけ
  var GROUPS = ['.key', '.flow li'];
  var STEP = 0.12, MAX = 0.6; // 並んだ要素のずらし幅（秒）と上限

  GROUPS.forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (el) {
      if (el.classList.contains('reveal') || el.closest('.reveal')) return;
      el.classList.add('reveal');
      var i = Array.prototype.indexOf.call(el.parentNode.children, el);
      var sameKind = Array.prototype.filter.call(el.parentNode.children, function (c) { return c.matches(sel); });
      if (sameKind.length > 1) el.style.setProperty('--d', Math.min(sameKind.indexOf(el) * STEP, MAX) + 's');
    });
  });

  var els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  els.forEach(function (el) { io.observe(el); });
})();
