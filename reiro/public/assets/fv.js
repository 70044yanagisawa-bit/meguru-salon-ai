/*
 * Re:iro FV — 白い紙に、水彩の渦がひとつずつ描かれていく演出
 *
 * 1. 渦ごとに「水彩で塗った絵」を裏のcanvasに一度だけ描いておく
 *    （輪郭を少しずつゆがませた半透明の面を何十枚も重ねる＝にじみ）
 * 2. 渦の中心から外へ、筆でなぞるように見える範囲を広げていく
 * 3. 2つ目の渦あたりで、文字がじわっと浮かぶ
 *
 * 渦の位置・大きさ・色は LAYOUTS を書き換えると変えられます。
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

  /* ---------- 色（ロゴのパステルから） ---------- */
  const C = {
    aqua:     [118, 196, 210],
    mint:     [150, 206, 160],
    yellow:   [238, 200, 100],
    pink:     [238, 160, 186],
    lavender: [176, 160, 222],
    peach:    [244, 178, 132],
    sky:      [140, 184, 232],
  };

  /*
   * 渦の配置。x, y は画面の幅・高さに対する割合、r は短い辺に対する半径の割合。
   * 並び順が描かれる順番。文字が乗る中央はあけておく。
   */
  const LAYOUTS = {
    wide: [
      { x: 0.15, y: 0.27, r: 0.25, turns: 2.3, dir:  1, rot: 0.4, c: ['aqua', 'lavender'] },
      { x: 0.86, y: 0.74, r: 0.29, turns: 2.5, dir: -1, rot: 2.2, c: ['yellow', 'peach'] },
      { x: 0.85, y: 0.17, r: 0.15, turns: 1.9, dir:  1, rot: 4.0, c: ['pink', 'lavender'] },
      { x: 0.17, y: 0.83, r: 0.16, turns: 1.8, dir: -1, rot: 1.0, c: ['mint', 'aqua'] },
      { x: 0.63, y: 0.93, r: 0.08, turns: 1.5, dir:  1, rot: 3.0, c: ['pink', 'yellow'] },
      { x: 0.39, y: 0.08, r: 0.07, turns: 1.4, dir: -1, rot: 5.0, c: ['sky', 'mint'] },
    ],
    tall: [
      { x: 0.12, y: 0.13, r: 0.36, turns: 2.2, dir:  1, rot: 0.4, c: ['aqua', 'lavender'] },
      { x: 0.86, y: 0.86, r: 0.42, turns: 2.4, dir: -1, rot: 2.2, c: ['yellow', 'peach'] },
      { x: 0.90, y: 0.20, r: 0.20, turns: 1.8, dir:  1, rot: 4.0, c: ['pink', 'lavender'] },
      { x: 0.10, y: 0.84, r: 0.22, turns: 1.8, dir: -1, rot: 1.0, c: ['mint', 'aqua'] },
    ],
  };

  /* ---------- 乱数（毎回同じ絵になるよう固定の種） ---------- */
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rand) {
    let u = 0, v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  /* ---------- 渦の形 ---------- */
  function buildSwirl(sw, W, H, S, rand) {
    const cx = sw.x * W;
    const cy = sw.y * H;
    const R = sw.r * S;
    const r0 = R * 0.04;
    const spacing = (R - r0) / sw.turns;
    const wMax = spacing * 0.72;
    const N = Math.round(160 + sw.turns * 110);
    const phase = rand() * Math.PI * 2;

    const pts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const th = sw.rot + sw.dir * t * sw.turns * Math.PI * 2;
      let r = r0 + (R - r0) * Math.pow(t, 0.92);
      r *= 1 + 0.035 * Math.sin(th * 1.7 + phase);
      const head = Math.min(1, t / 0.06);
      const grow = 0.35 + 0.65 * t;
      const tail = Math.pow(Math.min(1, (1 - t) / 0.2), 0.8);
      pts.push({
        x: cx + r * Math.cos(th),
        y: cy + r * Math.sin(th) * 0.92,
        w: wMax * grow * tail * (0.3 + 0.7 * head),
        r,
      });
    }

    // 中心線の左右に幅をとって、帯の輪郭にする
    const left = [], right = [];
    for (let i = 0; i <= N; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(N, i + 1)];
      let nx = -(b.y - a.y), ny = b.x - a.x;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      const h = pts[i].w / 2;
      left.push([pts[i].x + nx * h, pts[i].y + ny * h]);
      right.push([pts[i].x - nx * h, pts[i].y - ny * h]);
    }
    // 点が細かすぎると縁が毛羽立つので、ほどよい間隔に間引く
    const thin = (side) => {
      const out = [side[0]];
      let last = side[0];
      for (let i = 1; i < side.length - 1; i++) {
        const gap = Math.max(2, Math.min(wMax * 0.4, pts[i].r * 0.3));
        if (Math.hypot(side[i][0] - last[0], side[i][1] - last[1]) >= gap) {
          out.push(side[i]);
          last = side[i];
        }
      }
      out.push(side[side.length - 1]);
      return out;
    };
    const outline = thin(left).concat(thin(right).reverse());

    // 描く範囲（にじみの分だけ余白をとる）
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of outline) {
      if (x < minX) minX = x; if (y < minY) minY = y;
      if (x > maxX) maxX = x; if (y > maxY) maxY = y;
    }
    const m = wMax * 0.6;
    return {
      sw, pts, outline, wMax, N,
      bx: Math.floor(minX - m), by: Math.floor(minY - m),
      bw: Math.ceil(maxX - minX + m * 2), bh: Math.ceil(maxY - minY + m * 2),
    };
  }

  // 輪郭の辺の中点をランダムにずらして、にじんだ縁をつくる
  function deform(poly, depth, amp, rand) {
    let p = poly;
    for (let d = 0; d < depth; d++) {
      const out = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        out.push(a);
        const ang = rand() * Math.PI * 2;
        const k = gauss(rand) * amp;
        out.push([(a[0] + b[0]) / 2 + Math.cos(ang) * k, (a[1] + b[1]) / 2 + Math.sin(ang) * k]);
      }
      p = out;
      amp *= 0.55;
    }
    return p;
  }

  function tracePoly(c, poly) {
    c.beginPath();
    c.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) c.lineTo(poly[i][0], poly[i][1]);
    c.closePath();
  }

  /* ---------- 水彩で塗る（1回だけ） ---------- */
  function paint(s, dpr, rand) {
    const art = document.createElement('canvas');
    art.width = Math.max(1, Math.round(s.bw * dpr));
    art.height = Math.max(1, Math.round(s.bh * dpr));
    const a = art.getContext('2d');
    a.setTransform(dpr, 0, 0, dpr, -s.bx * dpr, -s.by * dpr);

    const cA = C[s.sw.c[0]], cB = C[s.sw.c[1]];
    const ang = rand() * Math.PI * 2;
    const mx = s.bx + s.bw / 2, my = s.by + s.bh / 2;
    const len = Math.max(s.bw, s.bh) / 2;
    const grad = (alpha) => {
      const g = a.createLinearGradient(
        mx - Math.cos(ang) * len, my - Math.sin(ang) * len,
        mx + Math.cos(ang) * len, my + Math.sin(ang) * len);
      g.addColorStop(0, rgba(cA, alpha));
      g.addColorStop(1, rgba(cB, alpha));
      return g;
    };

    // にじみの層を重ねる
    // 層ごとに縁の形が少しずつ違うので、中は濃く、縁はやわらかく透ける
    const base = deform(s.outline, 2, s.wMax * 0.16, rand);
    const layers = 36;
    a.fillStyle = grad(0.042);
    for (let i = 0; i < layers; i++) {
      tracePoly(a, deform(base, 3, s.wMax * 0.13, rand));
      a.fill();
    }

    // 色だまり（中のムラ）
    a.save();
    tracePoly(a, base);
    a.clip();
    for (let i = 0; i < 9; i++) {
      const p = s.pts[Math.floor(rand() * s.pts.length)];
      const rr = s.wMax * (1.2 + rand() * 2);
      const col = rand() < 0.5 ? cA : cB;
      const g = a.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, rgba(col, 0.16));
      g.addColorStop(1, rgba(col, 0));
      a.fillStyle = g;
      a.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2);
    }
    a.restore();

    // 縁にたまる顔料
    a.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      tracePoly(a, deform(base, 1, s.wMax * 0.04, rand));
      a.strokeStyle = grad(i === 0 ? 0.16 : 0.07);
      a.lineWidth = 0.9 + i * 0.6;
      a.stroke();
    }

    // 紙の粒（顔料が乗らない小さな点）
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.globalCompositeOperation = 'destination-out';
    const dots = Math.round((art.width * art.height) / 90);
    for (let i = 0; i < dots; i++) {
      a.fillStyle = `rgba(0,0,0,${0.05 + rand() * 0.12})`;
      const d = (0.6 + rand() * 1.4) * dpr;
      a.fillRect(rand() * art.width, rand() * art.height, d, d);
    }
    a.globalCompositeOperation = 'source-over';

    const work = document.createElement('canvas');
    work.width = art.width;
    work.height = art.height;
    return { art, work };
  }

  /* ---------- 筆でなぞるように見せる ---------- */
  // progress 0〜1 まで、中心線に沿って見える範囲を広げる
  function reveal(s, dpr, progress) {
    const w = s.work.getContext('2d');
    w.globalCompositeOperation = 'source-over';
    w.setTransform(1, 0, 0, 1, 0, 0);
    w.clearRect(0, 0, s.work.width, s.work.height);
    w.setTransform(dpr, 0, 0, dpr, -s.bx * dpr, -s.by * dpr);
    w.lineCap = 'round';
    w.lineJoin = 'round';

    const head = progress * s.N;
    const soft = 10; // 先端のぼかし（点の数）
    const end = Math.min(s.N, Math.ceil(head + soft));
    for (let i = 0; i < end; i++) {
      const p = s.pts[i], q = s.pts[i + 1];
      const alpha = i < head ? 1 : Math.pow(1 - (i - head) / soft, 2);
      if (alpha <= 0) break;
      w.strokeStyle = `rgba(0,0,0,${alpha})`;
      // にじみまで覆う太さにして、縁が直線で切れないようにする
      w.lineWidth = Math.max(p.w * 2.1, s.wMax * 0.85);
      w.beginPath();
      w.moveTo(p.x, p.y);
      w.lineTo(q.x, q.y);
      w.stroke();
    }

    w.setTransform(1, 0, 0, 1, 0, 0);
    w.globalCompositeOperation = 'source-in';
    w.drawImage(s.art, 0, 0);
    w.globalCompositeOperation = 'source-over';
    return s.work;
  }

  /* ---------- 全体 ---------- */
  let swirls = [];
  let baseLayer = null;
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

    const layout = W / H < 0.9 ? LAYOUTS.tall : LAYOUTS.wide;
    const rand = rng(20261209);
    swirls = layout.map((sw) => {
      const s = buildSwirl(sw, W, H, S, rand);
      Object.assign(s, paint(s, dpr, rand));
      s.done = false;
      return s;
    });
  }

  function stamp(target, s, img, alpha) {
    const c = target.getContext('2d');
    c.globalAlpha = alpha;
    c.globalCompositeOperation = 'multiply'; // 重なったところは水彩のように濃くなる
    c.drawImage(img, Math.round(s.bx * dpr), Math.round(s.by * dpr));
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  function drawAllAtOnce() {
    for (const s of swirls) stamp(baseLayer, s, reveal(s, dpr, 1), 1);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(baseLayer, 0, 0);
  }

  const START = 400;      // 最初の渦が始まるまで（ms）
  const STAGGER = 950;    // 次の渦が始まるまでの間隔（ms）
  const TEXT_AT = 1700;   // 文字が出はじめるタイミング（ms）
  const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);

  function animate() {
    swirls.forEach((s, i) => {
      s.start = START + i * STAGGER;
      s.dur = 1500 + s.sw.r * 4200; // 大きい渦ほどゆっくり
    });
    let textShown = false;
    const t0 = performance.now();

    const frame = (now) => {
      const el = now - t0;
      if (!textShown && el >= TEXT_AT) {
        fv.classList.add('is-text');
        textShown = true;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(baseLayer, 0, 0);

      let remaining = 0;
      for (const s of swirls) {
        if (s.done) continue;
        remaining++;
        const t = (el - s.start) / s.dur;
        if (t <= 0) continue;
        if (t >= 1) {
          stamp(baseLayer, s, reveal(s, dpr, 1), 1);
          s.done = true;
          continue;
        }
        // 描きはじめは薄く、じわっと色がのる
        const fade = Math.min(1, (el - s.start) / 700);
        stamp(canvas, s, reveal(s, dpr, ease(t)), fade);
      }

      if (remaining > 0) {
        raf = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(baseLayer, 0, 0);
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
