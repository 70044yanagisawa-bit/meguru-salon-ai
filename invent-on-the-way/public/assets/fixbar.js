// スマホの固定バー：トップの画面（#top）とお問い合わせ（#contact）が見えている間は隠す
(function () {
  var bar = document.getElementById('fixbar');
  if (!bar) return;
  var hide = ['top', 'contact'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if (!('IntersectionObserver' in window) || !hide.length) { bar.classList.add('is-show'); return; }
  var visible = {};
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
    bar.classList.toggle('is-show', !Object.keys(visible).some(function (k) { return visible[k]; }));
  });
  hide.forEach(function (el) { io.observe(el); });
})();
