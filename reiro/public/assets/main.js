/*
 * Re:iro
 * 1. 作品写真の読み込み（data-img に写真があれば表示、なければ仮の枠）
 * 2. FV：サインを書く → ロゴの下へ小さく収まる → 作品写真が1枚ずつ、じわーっとフェードイン → 文字が浮かぶ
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
    img.alt = fig.dataset.alt || ''; // 人物や作品の写真は data-alt に説明を入れる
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

    // オープニング：サインを書く（約3.2秒）→ ロゴの下へ小さく収まる → 作品写真 → 文字
    const SIG_MOVE = 3500; // サインがロゴの下へ動きはじめるタイミング（ms）
    const START = 4300;    // 作品写真の1枚目が出はじめるまで（ms）
    const STAGGER = 1100;  // 次の1枚までの間隔（ms）
    const TEXT_AT = 4600;  // 文字が出はじめるタイミング（ms）

    const sigSvg = fv.querySelector('.fv__sig svg');
    const slot = fv.querySelector('.fv__sig-slot');
    // サインを、ロゴの下の枠にぴったり重なる位置・大きさへ
    const placeSig = () => {
      if (!sigSvg || !slot) return;
      sigSvg.style.transform = 'none';
      const a = sigSvg.getBoundingClientRect();
      const b = slot.getBoundingClientRect();
      const k = b.width / a.width;
      const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
      const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      sigSvg.style.transform = `translate(${dx}px, ${dy}px) scale(${k})`;
    };
    let sigPlaced = false;

    // サインの画像を読み込んでから書きはじめる
    const sigReady = new Promise((resolve) => {
      const img = new Image();
      img.onload = img.onerror = resolve;
      img.src = 'assets/img/signature.webp';
      setTimeout(resolve, 2500); // 読み込みが遅いときも先へ進む
    });
    const at = (ms) => sigReady.then(() => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms)));
    if (reduceMotion) {
      placeSig(); sigPlaced = true;
    } else {
      sigReady.then(() => requestAnimationFrame(() => fv.classList.add('is-sig')));
      at(SIG_MOVE).then(() => {
        fv.classList.add('is-sig-move');
        placeSig(); sigPlaced = true;
        // 動き終わったら、画面サイズが変わってもすぐ追従するようにアニメーションを外す
        setTimeout(() => fv.classList.remove('is-sig-move'), 2100);
      });
    }
    window.addEventListener('resize', () => { if (sigPlaced) placeSig(); });

    fv.querySelectorAll('.fv__art').forEach((fig, i) => {
      const wait = at(START + i * STAGGER);
      // 時間になって、写真の読み込みも終わったら出す
      Promise.all([wait, loaded.get(fig)]).then(() => fig.classList.add('is-on'));
    });
    at(TEXT_AT).then(() => fv.classList.add('is-text'));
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

  /* ---------- メニュー（ハンバーガー） ---------- */
  const menuBtn = document.querySelector('.menu-btn');
  const menu = document.getElementById('menu');
  if (menuBtn && menu) {
    const root = document.documentElement;
    const label = menuBtn.querySelector('.menu-btn__label');
    const links = [...menu.querySelectorAll('a')];
    // いまいるページに印をつける
    const here = location.pathname.split('/').pop() || 'index.html';
    links.forEach((a) => {
      const href = a.getAttribute('href');
      if (href === here) a.setAttribute('aria-current', 'page');
    });
    const setOpen = (open) => {
      root.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
      label.textContent = open ? 'とじる' : 'メニュー';
      if (open) links[0].focus({ preventScroll: true });
    };
    setOpen(false);
    menuBtn.addEventListener('click', () => setOpen(!root.classList.contains('menu-open')));
    // リンクを押したら閉じる（同じページ内の移動も含む）
    links.forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (!root.classList.contains('menu-open')) return;
      if (e.key === 'Escape') { setOpen(false); menuBtn.focus(); }
      // Tab でメニューの外へ出ないように
      if (e.key === 'Tab') {
        const items = [menuBtn, ...links];
        const i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    });
  }

  /* ---------- 公式LINEボタン：FVを過ぎたら出し、最後のLINEセクションでは隠す ---------- */
  const lineBtn = document.querySelector('.line-float');
  const lineSec = document.querySelector('#line');
  // FVのないページ（主宰についての詳しいページなど）は、ページ上部の見出しを過ぎたら出す
  const lineStart = fv || document.querySelector('.page-hero');
  if (lineBtn && lineStart && lineSec && 'IntersectionObserver' in window) {
    let pastFv = false; let atLine = false;
    const update = () => lineBtn.classList.toggle('is-show', pastFv && !atLine);
    new IntersectionObserver(([e]) => { pastFv = !e.isIntersecting; update(); }, { threshold: 0.15 }).observe(lineStart);
    new IntersectionObserver(([e]) => { atLine = e.isIntersecting; update(); }).observe(lineSec);
  } else if (lineBtn) {
    lineBtn.classList.add('is-show');
  }

  /* ---------- 循環の図：ほぼ全体が見えてから、1 から順に出す ---------- */
  const cycle = document.querySelector('.cycle');
  if (cycle) {
    if (reduceMotion || !('IntersectionObserver' in window)) {
      cycle.classList.add('is-in');
    } else {
      const cio = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { cycle.classList.add('is-in'); cio.disconnect(); }
        });
      }, { threshold: 0.55 });
      cio.observe(cycle);
    }
  }
})();
