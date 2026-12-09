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

    // テスト版：紐がのびる → 作品が紐を伝って上から下へ流れていく → 文字。ときどき、さやちゃんが紐をすべり降りる
    const ROPE_AT = 200;     // 紐がのびはじめる（ms）
    const HANG_AT = 1600;    // 作品が出はじめる
    const HANG_GAP = 350;    // 次の1枚まで
    const TEXT_AT = 1800;    // 文字（本番と同じ出方）
    const ZIP_FIRST = 7000;  // さやちゃんが最初にすべり降りてくるまで
    const SPEED = 26;        // 作品が流れる速さ（px／秒）。小さいほどゆっくり

    const svg = fv.querySelector('.rope');
    const rope = fv.querySelector('.rope__line');
    const hangs = [...fv.querySelectorAll('.hang')];
    const zip = fv.querySelector('.zip');

    // 紐の形：右上の外から、上のほうをゆるくたるみながら左へ、左のはしを下の外まで（3次ベジェ）。
    // まんなかの文字にかからないように、上と左に寄せている
    let pts = []; let lens = []; let total = 0;
    const layout = () => {
      const w = fv.clientWidth; const h = fv.clientHeight;
      const sp = w < 600;
      const P = sp
        ? [[w + 90, 0], [0.4 * w, 0.14 * h], [-0.14 * w, 0.06 * h], [0.02 * w, h + 160]]
        : [[w + 120, 0.02 * h], [0.55 * w, 0.13 * h], [0.04 * w, -0.08 * h], [0.08 * w, h + 220]];
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      rope.setAttribute('d', `M${P[0]} C${P[1]} ${P[2]} ${P[3]}`);
      // 長さで等間隔に動かせるように、線の上の点を細かく取っておく
      pts = []; lens = [0]; total = 0;
      for (let i = 0; i <= 400; i++) {
        const t = i / 400; const u = 1 - t;
        const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        const x = k[0] * P[0][0] + k[1] * P[1][0] + k[2] * P[2][0] + k[3] * P[3][0];
        const y = k[0] * P[0][1] + k[1] * P[1][1] + k[2] * P[2][1] + k[3] * P[3][1];
        if (i) { const [px, py] = pts[i - 1]; total += Math.hypot(x - px, y - py); lens.push(total); }
        pts.push([x, y]);
      }
    };
    // 紐の上、はしから d（px）のところの座標
    const pointAt = (d) => {
      d = ((d % total) + total) % total;
      let lo = 0; let hi = lens.length - 1;
      while (lo < hi - 1) { const m = (lo + hi) >> 1; if (lens[m] < d) lo = m; else hi = m; }
      const f = (d - lens[lo]) / ((lens[hi] - lens[lo]) || 1);
      return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * f, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * f];
    };
    const place = (el, d) => {
      const [x, y] = pointAt(d);
      el.style.transform = `translate(${(x - el.offsetWidth / 2).toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    layout();
    window.addEventListener('resize', layout);

    // 作品は紐の上に等間隔。最初の1枚は画面に入ったあたりから
    let dist = 0;
    const startAt = (i) => total * (0.12 + i / hangs.length);
    const placeAll = () => hangs.forEach((el, i) => place(el, startAt(i) + dist));
    placeAll();

    const at = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));
    at(ROPE_AT).then(() => fv.classList.add('is-rope'));
    hangs.forEach((el, i) => at(HANG_AT + i * HANG_GAP).then(() => el.classList.add('is-on')));
    at(TEXT_AT).then(() => fv.classList.add('is-text'));

    if (!reduceMotion) {
      // さやちゃん：ときどき、紐の右上から左下まで、すーっとすべり降りてくる
      let zipStart = null; const ZIP_TIME = 9000;
      const nextZip = (ms) => setTimeout(() => { zipStart = performance.now(); zip.classList.add('is-on'); }, ms);
      if (zip) nextZip(ZIP_FIRST);

      let last = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        dist += SPEED * dt;
        placeAll();
        if (zip && zipStart !== null) {
          const p = (now - zipStart) / ZIP_TIME;
          if (p >= 1) {
            zip.classList.remove('is-on'); zipStart = null;
            nextZip(12000 + Math.random() * 8000); // 次は12〜20秒後
          } else {
            const e = p * p * (3 - 2 * p); // はじめはそっと、途中は速く、最後はゆっくり
            place(zip, e * (total - 1));
          }
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    /* ---------- スクロールすると、あとからついてくる、さやちゃん ---------- */
    const buddy = document.querySelector('.buddy');
    if (buddy) {
      // FVを少しスクロールしてから出てくる（FVの紐の作品とかさならないように）
      const showBuddy = () => buddy.classList.toggle('is-show', window.scrollY > window.innerHeight * 0.5);
      window.addEventListener('scroll', showBuddy, { passive: true });
      showBuddy();
      if (!reduceMotion) {
        let shown = window.scrollY; // さやちゃんが「いる」と思っている位置（少し遅れて本当の位置を追う）
        const tick = () => {
          const y = window.scrollY;
          shown += (y - shown) * 0.06;
          const max = window.innerHeight * 0.4;
          const off = Math.max(-max, Math.min(max, shown - y));
          const moving = Math.abs(off) > 3;
          buddy.style.transform = `translateY(${off.toFixed(1)}px)`;
          buddy.classList.toggle('is-moving', moving);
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
