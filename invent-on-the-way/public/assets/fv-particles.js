// FVの背景：tsParticles（点と線がつながるアニメーション）。ブランドブルーとライム。
// 動きを減らす設定の端末では、動かさずに点と線だけを表示する。
(async function () {
  var el = document.getElementById('fv-particles');
  if (!el || !window.tsParticles || !window.loadSlim) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.innerWidth < 760;
  await window.loadSlim(window.tsParticles);
  await window.tsParticles.load({
    id: 'fv-particles',
    options: {
      fullScreen: { enable: false },
      background: { color: 'transparent' },
      fpsLimit: 60,
      detectRetina: true,
      particles: {
        number: { value: small ? 60 : 120, density: { enable: false } },
        color: { value: ['#1010ef', '#1010ef', '#1010ef', '#1010ef', '#b3ec00'] },
        shape: { type: 'circle' },
        opacity: { value: { min: 0.35, max: 0.85 } },
        size: { value: { min: 1.5, max: 4.5 } },
        links: { enable: true, color: '#1010ef', opacity: 0.22, distance: small ? 100 : 150, width: 1 },
        move: { enable: !reduce, speed: 0.7, direction: 'none', random: true, outModes: { default: 'out' } }
      },
      interactivity: {
        events: {
          onHover: { enable: !small && !reduce, mode: 'grab' },
          onClick: { enable: !reduce, mode: 'push' }
        },
        modes: { grab: { distance: 170, links: { opacity: 0.5 } }, push: { quantity: 3 } }
      }
    }
  });
})();
