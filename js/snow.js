// Background snow: falling flakes lit by "lasers" (some tinted ice-blue).
// Off entirely when the visitor prefers reduced motion.

const MOBILE_FLAKES = 80;
const DESKTOP_FLAKES = 150;
const ICE = '110, 243, 255';
const WHITE = '243, 241, 255';

export function startSnow(canvas) {
  const ctx = canvas.getContext('2d');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let flakes = [];
  let width = 0;
  let height = 0;
  let frame = 0;
  let lastTime = 0;

  function makeFlake(randomY = true) {
    const radius = Math.random() * 2.2 + 0.6;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -radius * 2,
      r: radius,
      speed: radius * 18 + Math.random() * 14,  // px per second, bigger falls faster
      drift: Math.random() * Math.PI * 2,
      sway: Math.random() * 0.6 + 0.2,
      alpha: Math.random() * 0.5 + 0.35,
      color: Math.random() < 0.3 ? ICE : WHITE,
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const target = width < 768 ? MOBILE_FLAKES : DESKTOP_FLAKES;
    while (flakes.length < target) flakes.push(makeFlake());
    flakes.length = target;
  }

  function draw(time) {
    const dt = Math.min((time - (lastTime || time)) / 1000, 0.05);
    lastTime = time;
    ctx.clearRect(0, 0, width, height);

    for (const f of flakes) {
      f.drift += dt * f.sway;
      f.y += f.speed * dt;
      f.x += Math.sin(f.drift) * 12 * dt;
      if (f.y - f.r > height) Object.assign(f, makeFlake(false));
      if (f.x < -5) f.x = width + 5;
      if (f.x > width + 5) f.x = -5;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${f.color}, ${f.alpha})`;
      if (f.color === ICE && f.r > 1.6) {
        ctx.shadowColor = `rgba(${ICE}, 0.9)`;
        ctx.shadowBlur = 8;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fill();
    }
    frame = requestAnimationFrame(draw);
  }

  function start() {
    if (frame || motionQuery.matches || document.hidden) return;
    canvas.hidden = false;
    resize();
    lastTime = 0;
    frame = requestAnimationFrame(draw);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    ctx.clearRect(0, 0, width, height);
  }

  window.addEventListener('resize', () => frame && resize());
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  motionQuery.addEventListener('change', () => {
    if (motionQuery.matches) {
      stop();
      canvas.hidden = true;
    } else {
      start();
    }
  });

  if (motionQuery.matches) canvas.hidden = true;
  else start();
}
