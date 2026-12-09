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

    // テスト：ポップ版。紐 → 作品が1枚ずつ降りてくる → 文字がぽんっと出る
    const STRINGS_AT = 200; // 紐がのびはじめる（ms）
    const CARD_AT = 1200;   // 1枚目が降りはじめる
    const CARD_GAP = 450;   // 次の1枚まで
    const TEXT_AT = 2400;   // 文字

    // 紐の形：画面の左上・右上の外から、まんなか上へ向かって、たるんだ線（2次ベジェ）
    const svg = fv.querySelector('.pop-strings');
    const curve = (side, w, h) => {
      const sp = w < 600;
      const p0 = { x: -0.04 * w, y: (sp ? 0.05 : 0.08) * h };
      const p1 = { x: 0.24 * w, y: (sp ? 0.5 : 0.4) * h };
      const p2 = { x: 0.5 * w, y: -0.03 * h };
      if (side === 'r') [p0, p1, p2].forEach((p) => { p.x = w - p.x; });
      return [p0, p1, p2];
    };
    const pointAt = ([p0, p1, p2], t) => {
      const u = 1 - t;
      return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y };
    };
    const layout = () => {
      const w = fv.clientWidth; const h = fv.clientHeight;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      ['l', 'r'].forEach((side) => {
        const [p0, p1, p2] = curve(side, w, h);
        fv.querySelectorAll(`.pop-string--${side}`).forEach((path) => {
          path.setAttribute('d', `M${p0.x} ${p0.y} Q${p1.x} ${p1.y} ${p2.x} ${p2.y}`);
        });
      });
      fv.querySelectorAll('.pop-card').forEach((card) => {
        const pt = pointAt(curve(card.dataset.side, w, h), Number(card.dataset.t));
        card.style.left = `${pt.x}px`;
        card.style.top = `${pt.y + 4}px`; // せんたくばさみが紐にかかる位置
      });
    };
    layout();
    window.addEventListener('resize', layout);

    const at = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));
    at(STRINGS_AT).then(() => fv.classList.add('is-strings'));
    fv.querySelectorAll('.pop-card').forEach((card, i) => {
      at(CARD_AT + i * CARD_GAP).then(() => card.classList.add('is-on'));
    });
    at(TEXT_AT).then(() => fv.classList.add('is-text'));

    /* ---------- スクロールすると、あとからついてくる、さや ---------- */
    const buddy = document.querySelector('.buddy');
    if (buddy) {
      at(TEXT_AT + 1200).then(() => buddy.classList.add('is-show'));
      if (!reduceMotion) {
        let shown = window.scrollY; // さやが「いる」と思っている位置（少し遅れて本当の位置を追う）
        const tick = () => {
          const y = window.scrollY;
          shown += (y - shown) * 0.06;
          const max = window.innerHeight * 0.4;
          const off = Math.max(-max, Math.min(max, shown - y));
          const moving = Math.abs(off) > 3;
          buddy.style.transform = `translateY(${off.toFixed(1)}px)`;
          buddy.classList.toggle('is-moving', moving);
          // 追いかける向きに、少しかたむく
          buddy.style.setProperty('--tilt', `${moving ? (off < 0 ? 8 : -8) : 0}deg`);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }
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
