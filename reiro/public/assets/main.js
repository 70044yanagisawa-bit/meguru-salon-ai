/*
 * Re:iro
 * 1. 作品写真の読み込み（data-img に写真があれば表示、なければ仮の枠）
 * 2. FV：作品写真が1枚ずつ、じわーっとフェードイン → 文字が浮かぶ
 * 3. スクロールで、各セクションがじわっと出る
 */
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 作品写真 ---------- */
  // 読み込みが終わったら（または写真がなかったら）解決する
  const loadArt = (fig) => new Promise((resolve) => {
    const src = fig.dataset.img;
    const showPlaceholder = () => {
      const ph = document.createElement('span');
      ph.className = 'art__ph';
      ph.textContent = fig.dataset.label || '';
      fig.appendChild(ph);
      resolve();
    };
    if (!src) return showPlaceholder();
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.onload = () => {
      fig.appendChild(img);
      fig.classList.add('is-loaded');
      resolve();
    };
    img.onerror = showPlaceholder;
    img.src = src;
  });

  const arts = [...document.querySelectorAll('.art')];
  const loaded = new Map(arts.map((fig) => [fig, loadArt(fig)]));

  /* ---------- FV ---------- */
  const fv = document.querySelector('.fv');
  if (fv) {
    // キャッチコピーを1文字ずつに分ける
    fv.querySelectorAll('[data-split]').forEach((el) => {
      const text = el.textContent.trim();
      el.textContent = '';
      const sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = text;
      el.appendChild(sr);
      [...text].forEach((c, i) => {
        const s = document.createElement('span');
        s.className = 'ch';
        s.setAttribute('aria-hidden', 'true');
        s.style.setProperty('--i', i);
        s.textContent = c;
        el.appendChild(s);
      });
    });

    const START = 300;    // 1枚目が出はじめるまで（ms）
    const STAGGER = 1100; // 次の1枚までの間隔（ms）
    const TEXT_AT = 1600; // 文字が出はじめるタイミング（ms）

    fv.querySelectorAll('.fv__art').forEach((fig, i) => {
      const wait = new Promise((r) => setTimeout(r, reduceMotion ? 0 : START + i * STAGGER));
      // 時間になって、写真の読み込みも終わったら出す
      Promise.all([wait, loaded.get(fig)]).then(() => fig.classList.add('is-on'));
    });
    setTimeout(() => fv.classList.add('is-text'), reduceMotion ? 0 : TEXT_AT);
  }

  /* ---------- スクロールで出す ---------- */
  const targets = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    targets.forEach((el) => io.observe(el));
  }
})();
