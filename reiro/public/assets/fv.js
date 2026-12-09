/*
 * Re:iro FV — 白い紙に、筆のストロークが一枚ずつ置かれていく演出
 *
 * クライアントの作品（絵の具を厚く置いた、うろこ・羽根のような筆あと）を
 * 画面の四隅から、一枚ずつ外へ外へと重ねていく。
 *
 * 1. ストローク1枚ずつの絵（メタリックの帯・筆の毛の筋・金の縁・つや）を最初に用意
 * 2. 角に近いものから順に、一枚ずつゆっくりフェードインして浮かび上がる
 *    外側のものは内側の「下」に入るので、うろこ状に重なる
 * 3. 2つ目の扇が始まるころ、文字がじわっと浮かぶ
 *
 * 扇の位置・大きさ・色は FANS、タイミングは各扇の start / dur。
 */
(() => {
  const fv = document.querySelector('.fv');
  if (!fv) return;
  const canvas = fv.querySelector('.fv__art');
  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 文字を1文字ずつに分ける ---------- */
  document.querySelectorAll('[data-split]').forEach((el) => {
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

  /* ---------- 色（作品の絵の具から） ---------- */
  const C = {
    magenta: [200, 48, 122],
    rose:    [226, 104, 150],
    pink:    [238, 158, 190],
    coral:   [234, 132, 110],
    gold:    [214, 170, 76],
    teal:    [36, 158, 170],
    blue:    [42, 140, 206],
    purple:  [124, 94, 176],
    green:   [70, 156, 120],
  };

  /*
   * 扇（四隅から広がるストロークのかたまり）。描かれる順に並べる。
   * ox, oy: 扇の起点（画面の幅・高さに対する割合） / a0〜a1: 広がる向き（ラジアン）
   * R: 半径（短い辺に対する割合） / colors: 起点側 → 外側
   * start, dur: 描きはじめ（ms）と、置き終わるまでの時間（ms）
   */
  const Q = Math.PI / 2;
  const FANS = {
    wide: [
      { ox: 0, oy: 1, a0: -Q, a1: 0,     R: 0.60, colors: ['magenta', 'rose', 'coral', 'gold'],  start: 300,  dur: 3400 },
      { ox: 1, oy: 0, a0: Q,  a1: 2 * Q, R: 0.56, colors: ['blue', 'teal', 'purple', 'pink'],   start: 1300, dur: 3200 },
      { ox: 0, oy: 0, a0: 0,  a1: Q,     R: 0.24, colors: ['teal', 'gold', 'green'],            start: 2600, dur: 2200 },
      { ox: 1, oy: 1, a0: 2 * Q, a1: 3 * Q, R: 0.27, colors: ['purple', 'blue', 'teal'],        start: 3000, dur: 2200 },
    ],
    tall: [
      { ox: 0, oy: 1, a0: -Q, a1: 0,     R: 0.84, colors: ['magenta', 'rose', 'coral', 'gold'],  start: 300,  dur: 3200 },
      { ox: 1, oy: 0, a0: Q,  a1: 2 * Q, R: 0.72, colors: ['blue', 'teal', 'purple', 'pink'],   start: 1300, dur: 3000 },
      { ox: 0, oy: 0, a0: 0,  a1: Q,     R: 0.36, colors: ['teal', 'gold', 'green'],            start: 2600, dur: 2000 },
      { ox: 1, oy: 1, a0: 2 * Q, a1: 3 * Q, R: 0.42, colors: ['purple', 'blue', 'teal'],        start: 2900, dur: 2000 },
    ],
  };
  const FADE = 2600;    // 1枚のストロークが浮かび上がるまでの時間（ms）
  const TEXT_AT = 1800; // 文字が出はじめるタイミング（ms）

  /* ---------- 乱数（毎回同じ絵になるよう固定の種） ---------- */
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const shade = (c, k) => c.map((v) => (k >= 0 ? v + (255 - v) * k : v * (1 + k)));
  const rgba = (c, a) => `rgba(${c.map(Math.round).join(',')},${a})`;
  function sample(stops, t) {
    t = Math.min(1, Math.max(0, t)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(t));
    return mix(stops[i], stops[i + 1], t - i);
  }

  /* ---------- ストローク1枚の絵 ---------- */
  // 尾（x=0）から頭（x=L）へ。平筆の先のように、頭はやや平たい丸、尾はかすれる。
  function strokePath(c, L, hw, rx, rag, tilt) {
    c.beginPath();
    c.moveTo(0, -hw * 0.82);
    c.quadraticCurveTo(L * 0.45, -hw * 1.04, L - rx, -hw);
    c.ellipse(L - rx, tilt * hw, rx, hw * (1 - Math.abs(tilt)), tilt, -Math.PI / 2, Math.PI / 2);
    c.quadraticCurveTo(L * 0.45, hw * 1.04, 0, hw * 0.82);
    for (let i = 0; i < rag.length; i++) {
      c.lineTo(rag[i] * L * 0.18, hw * 0.82 - (i + 1) * (hw * 1.64) / (rag.length + 1));
    }
    c.closePath();
  }

  function makeSprite(d, dpr, rand) {
    const { L, hw, color, second } = d;
    const rx = hw * (0.55 + rand() * 0.3);
    const pad = Math.max(5, hw * 0.22);
    const sp = document.createElement('canvas');
    sp.width = Math.ceil((L + pad * 2) * dpr);
    sp.height = Math.ceil((hw * 2 + pad * 2) * dpr);
    const c = sp.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, pad * dpr, (pad + hw) * dpr);
    const rag = Array.from({ length: 5 }, () => rand());
    const tilt = (rand() - 0.5) * 0.24;
    const shape = () => strokePath(c, L, hw, rx, rag, tilt);

    // 絵の具の厚みの影
    c.save();
    c.shadowColor = 'rgba(60,40,30,0.28)';
    c.shadowBlur = Math.max(3, hw * 0.12) * dpr;
    c.shadowOffsetX = Math.max(0.6, hw * 0.02) * dpr;
    c.shadowOffsetY = Math.max(1.4, hw * 0.05) * dpr;
    shape();
    c.fillStyle = rgba(color, 1);
    c.fill();
    c.restore();

    c.save();
    shape();
    c.clip();

    // 幅方向のゆるい明暗（盛り上がり）
    const g = c.createLinearGradient(0, -hw, 0, hw);
    g.addColorStop(0, rgba(shade(color, -0.2), 1));
    g.addColorStop(0.35, rgba(shade(color, 0.12), 1));
    g.addColorStop(0.7, rgba(color, 1));
    g.addColorStop(1, rgba(shade(color, -0.25), 1));
    c.fillStyle = g;
    c.fillRect(-2, -hw - 2, L + 4, hw * 2 + 4);

    // 頭のほうに絵の具がたまって明るい
    const lg = c.createLinearGradient(0, 0, L, 0);
    lg.addColorStop(0, rgba(shade(color, -0.1), 0.5));
    lg.addColorStop(0.6, rgba(color, 0));
    lg.addColorStop(1, rgba(shade(color, 0.22), 0.55));
    c.fillStyle = lg;
    c.fillRect(-2, -hw - 2, L + 4, hw * 2 + 4);

    // 筆にのせたもう1色が、筋になって混ざる
    const bands = rand() < 0.3 ? 0 : 1 + Math.floor(rand() * 2);
    for (let i = 0; i < bands; i++) {
      const y = (rand() - 0.5) * hw * 1.5;
      const bw = 1.5 + rand() * hw * 0.45;
      c.strokeStyle = rgba(second, 0.3 + rand() * 0.35);
      c.lineWidth = bw;
      c.beginPath();
      c.moveTo(L * rand() * 0.3, y);
      c.quadraticCurveTo(L * 0.6, y + (rand() - 0.5) * 2, L + 2, y + (rand() - 0.5) * 3);
      c.stroke();
    }

    // 筆の毛の筋（細かい溝）
    for (let y = -hw; y < hw; y += 1.1 + rand() * 1.3) {
      const light = rand() < 0.4;
      c.strokeStyle = light
        ? `rgba(255,255,255,${0.05 + rand() * 0.16})`
        : `rgba(30,15,25,${0.04 + rand() * 0.11})`;
      c.lineWidth = 0.35 + rand() * 0.6;
      c.beginPath();
      c.moveTo(rand() * L * 0.3, y);
      c.lineTo(L + 2, y + (rand() - 0.5) * 1.2);
      c.stroke();
    }

    // 尾はうすく、かすれる
    c.globalCompositeOperation = 'destination-out';
    const tg = c.createLinearGradient(0, 0, L * 0.35, 0);
    tg.addColorStop(0, 'rgba(0,0,0,0.7)');
    tg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = tg;
    c.fillRect(-2, -hw - 2, L * 0.35 + 2, hw * 2 + 4);
    c.globalCompositeOperation = 'source-over';
    c.restore();

    // 頭のふちの盛り上がり（光る縁）
    c.strokeStyle = rgba(shade(mix(color, C.gold, 0.35), 0.35), 0.6);
    c.lineWidth = Math.max(1.3, hw * 0.045);
    c.beginPath();
    c.ellipse(L - rx, 0, Math.max(0.5, rx - 0.9), hw - 0.9, 0, -Math.PI / 2 - 0.1, Math.PI / 2 + 0.1);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = Math.max(0.9, hw * 0.03);
    c.beginPath();
    c.ellipse(L - rx, 0, Math.max(0.5, rx - 1.6), hw - 1.6, 0, -0.9 - rand() * 0.4, -0.3 - rand() * 0.3);
    c.stroke();

    // ラメ
    for (let i = 0; i < 4; i++) {
      if (rand() < 0.5) continue;
      c.fillStyle = `rgba(255,255,255,${0.5 + rand() * 0.5})`;
      c.fillRect(L * (0.3 + rand() * 0.6), (rand() - 0.5) * hw * 1.5, 0.9, 0.9);
    }

    d.sprite = sp;
    d.pad = pad;
  }

  /* ---------- 扇の中にストロークを並べる ---------- */
  function buildFan(f, fi, W, H, S, base, rand) {
    const ox = f.ox * W, oy = f.oy * H;
    const R = f.R * S;
    const len = base * 2.0;       // ストロークの長さ
    const wid = base * 1.6;       // ストロークの幅
    const rowStep = len * 0.5;    // 列の間隔（短いほど重なる）
    const stops = f.colors.map((k) => C[k]);
    const p1 = rand() * 6.28, p2 = rand() * 6.28, p3 = rand() * 6.28;
    // 外側のふちを波打たせる
    const limit = (th) => R * (0.8 + 0.12 * Math.sin(th * 5 + p1) + 0.08 * Math.sin(th * 11 + p2));

    const out = [];
    let row = 0;
    for (let r = base * 0.6; r < R * 1.05; r += rowStep, row++) {
      const span = f.a1 - f.a0;
      const n = Math.max(1, Math.ceil((span * r) / (wid * 0.8)));
      const shift = rand();
      for (let j = 0; j < n; j++) {
        const th = f.a0 + ((j + shift + (rand() - 0.5) * 0.35) / n) * span;
        const lim = limit(th);
        if (r > lim) continue;
        const edge = r > lim - rowStep * 2;
        if (edge && rand() < 0.3) continue;            // ふちはまばらに
        const rr = r + (rand() - 0.5) * rowStep * 0.5;
        const k = edge ? 0.82 + rand() * 0.1 : 1;
        const L = len * (0.85 + rand() * 0.3) * k;
        const hw = (wid / 2) * (0.85 + rand() * 0.25) * k;
        // 羽根のようにゆるく流れる向き
        const ang = th + 0.3 * Math.sin((rr / R) * 3.2 + p3) + (rand() - 0.5) * 0.16;
        const head = { x: ox + Math.cos(th) * rr, y: oy + Math.sin(th) * rr };
        if (head.x < -L || head.x > W + L || head.y < -L || head.y > H + L) continue;
        const t = rr / R + (rand() - 0.5) * 0.14 + ((th - f.a0) / span - 0.5) * 0.2;
        let col = sample(stops, t);
        if (rand() < 0.07) col = mix(col, C.gold, 0.7);
        col = shade(col, (rand() - 0.5) * 0.16);
        const second = rand() < 0.5 ? C.gold : sample(stops, t + (rand() < 0.5 ? -0.3 : 0.3));
        out.push({
          fan: fi, row, th,
          x: head.x - Math.cos(ang) * L * 0.7,  // 尾の位置
          y: head.y - Math.sin(ang) * L * 0.7,
          ang, L, hw, color: col, second,
        });
      }
    }
    // 角に近い列から。列の中は、筆が行き来するように向きを交互に。
    out.sort((a, b) => a.row - b.row || (a.row % 2 ? b.th - a.th : a.th - b.th));
    out.forEach((d, i) => {
      d.start = f.start + Math.pow(i / out.length, 0.9) * f.dur + (rand() - 0.5) * 500;
    });
    return out;
  }

  /* ---------- 描く ---------- */
  function drawStroke(c, d, p) {
    const { sprite, pad, L, hw } = d;
    c.save();
    c.translate(d.x * dpr, d.y * dpr);
    c.rotate(d.ang);
    if (p < 1) {
      // 筆を引いたところまでだけ見せる（先は丸く）
      const x = Math.max(hw, (L + 1) * p) * dpr;
      c.beginPath();
      c.moveTo(-pad * dpr, (-hw - pad) * dpr);
      c.lineTo(x - hw * dpr, (-hw - pad) * dpr);
      c.arc(x - hw * dpr, 0, (hw + pad) * dpr, -Math.PI / 2, Math.PI / 2);
      c.lineTo(-pad * dpr, (hw + pad) * dpr);
      c.closePath();
      c.clip();
    }
    c.drawImage(sprite, -pad * dpr, -(pad + hw) * dpr);
    c.restore();
  }

  let strokes = [];
  let baseLayer = null, bctx = null;
  let dpr = 1, W = 0, H = 0;
  let raf = 0;

  function setup() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = fv.clientWidth;
    H = fv.clientHeight;
    const S = Math.min(W, H);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    baseLayer = document.createElement('canvas');
    baseLayer.width = canvas.width;
    baseLayer.height = canvas.height;
    bctx = baseLayer.getContext('2d');

    const tall = W / H < 0.9;
    const fans = tall ? FANS.tall : FANS.wide;
    const base = Math.max(34, Math.min(92, S * 0.095)); // ストローク1枚の大きさ
    const rand = rng(20261209);
    strokes = fans.flatMap((f, i) => buildFan(f, i, W, H, S, base, rand));
    strokes.forEach((d) => { makeSprite(d, dpr, rand); d.done = false; });
    strokes.sort((a, b) => a.start - b.start);
  }

  // 置き終わったストロークは、それまでのものの「下」に入れる
  const settle = (d) => {
    bctx.globalCompositeOperation = 'destination-over';
    drawStroke(bctx, d, 1);
    bctx.globalCompositeOperation = 'source-over';
    d.done = true;
  };

  function drawAllAtOnce() {
    bctx.clearRect(0, 0, baseLayer.width, baseLayer.height);
    strokes.forEach(settle);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(baseLayer, 0, 0);
  }

  const easeInOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);

  function animate() {
    let textShown = false;
    let first = 0; // まだ置き終わっていない最初のストローク
    const t0 = performance.now();

    const frame = (now) => {
      const el = now - t0;
      if (!textShown && el >= TEXT_AT) {
        fv.classList.add('is-text');
        textShown = true;
      }

      // 引いている途中のストローク（新しいものほど下）
      const active = [];
      for (let i = first; i < strokes.length; i++) {
        const d = strokes[i];
        if (d.start > el) break;
        if (d.done) continue;
        const t = (el - d.start) / FADE;
        if (t >= 1) settle(d);
        else active.push([d, easeInOut(t)]);
      }
      while (first < strokes.length && strokes[first].done) first++;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = active.length - 1; i >= 0; i--) {
        const [d, p] = active[i];
        ctx.globalAlpha = p; // じわっと浮かび上がる
        drawStroke(ctx, d, 1);
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(baseLayer, 0, 0);

      if (first < strokes.length) {
        raf = requestAnimationFrame(frame);
      } else {
        fv.classList.add('is-done');
      }
    };
    raf = requestAnimationFrame(frame);
  }

  setup();
  if (reduceMotion) {
    drawAllAtOnce();
    fv.classList.add('is-text', 'is-done');
  } else {
    animate();
  }

  // 画面サイズが変わったら描き直す（スマホのアドレスバー程度の高さの変化は無視）
  let lastW = W, lastH = H, timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const w = fv.clientWidth, h = fv.clientHeight;
      if (w === lastW && Math.abs(h - lastH) < 120) return;
      lastW = w; lastH = h;
      cancelAnimationFrame(raf);
      setup();
      drawAllAtOnce();
      fv.classList.add('is-text', 'is-done');
    }, 200);
  });
})();
