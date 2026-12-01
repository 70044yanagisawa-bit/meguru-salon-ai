// GA4：ボタンやリンクのクリックをイベントとして送る（GA4のタグが無いページでは何もしない）
(function () {
  function send(name, params) { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var where = a.closest('header') ? 'header' : a.closest('footer') ? 'footer' : a.classList.contains('float-line') ? 'float' : (a.closest('section') || {}).id || 'page';
    if (href.indexOf('line.me') !== -1) send('line_click', { link_location: where, page_path: location.pathname });
    else if (href.indexOf('tiktok.com') !== -1) send('tiktok_click', { link_location: where, link_url: href, page_path: location.pathname });
    else if (/^https?:/.test(href) && href.indexOf(location.host) === -1) send('outbound_click', { link_url: href, page_path: location.pathname });
    else if (href.indexOf('/contact/') !== -1) send('contact_click', { link_location: where, page_path: location.pathname });
  });
  var f = document.getElementById('biz-form');
  if (f) f.addEventListener('submit', function () {
    var l = f.liver ? f.liver.value : '';
    send('business_inquiry', { liver: l || 'none' });   // 送信ボタンが押された（届いたかは business_inquiry_sent）
  });
})();
