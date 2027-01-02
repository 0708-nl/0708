(() => {
  const field = document.querySelector('.fireworks-field');
  if (!field) return;
  const canvas = document.createElement('canvas');
  field.replaceChildren(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, frame = 0, last = 0, next = 0;
  let rockets = [], sparks = [];
  const colors = ['#ff3d2e', '#c4ff45', '#f5f3ed', '#ff6a42'];
  const random = (a, b) => a + Math.random() * (b - a);
  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  const launch = () => {
    const side = Math.random() < 0.5;
    const x = side ? random(width * 0.03, width * 0.15) : random(width * 0.85, width * 0.97);
    const target = random(height * 0.12, height * 0.48);
    rockets.push({ x, y: height + 12, vx: (side ? 1 : -1) * random(12, 32), vy: -random(380, 520), target, color: colors[Math.floor(random(0, colors.length))] });
  };
  const burst = rocket => {
    const count = width < 640 ? 40 : 75;
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * 2 * i / count + random(-0.09, 0.09);
      const speed = random(65, 155);
      const life = random(1.05, 2.1);
      sparks.push({ x: rocket.x, y: rocket.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, maxLife: life, color: rocket.color, trail: [], flicker: random(0, 6.28) });
    }
  };
  const strokeTrail = (points, color, alpha, size) => {
    if (points.length < 2) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  };
  const draw = time => {
    if (document.hidden || motion.matches || !document.documentElement.classList.contains('new-year-season')) {
      frame = 0;
      ctx.clearRect(0, 0, width, height);
      rockets = []; sparks = []; last = 0;
      return;
    }
    const dt = last ? Math.min((time - last) / 1000, 0.04) : 0;
    last = time;
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    if (time >= next) { launch(); next = time + random(1100, 2100); }
    rockets = rockets.filter(rocket => {
      const old = { x: rocket.x, y: rocket.y };
      rocket.x += rocket.vx * dt;
      rocket.y += rocket.vy * dt;
      rocket.vy += 38 * dt;
      strokeTrail([{ x: old.x - rocket.vx * 0.065, y: old.y - rocket.vy * 0.065 }, old, rocket], '#f5f3ed', 0.9, 2);
      if (rocket.y <= rocket.target) { burst(rocket); return false; }
      return true;
    });
    sparks = sparks.filter(spark => {
      spark.life -= dt;
      if (spark.life <= 0) return false;
      spark.trail.push({ x: spark.x, y: spark.y });
      if (spark.trail.length > 7) spark.trail.shift();
      const drag = Math.exp(-1.1 * dt);
      spark.vx *= drag; spark.vy = spark.vy * drag + 48 * dt;
      spark.x += spark.vx * dt; spark.y += spark.vy * dt;
      const alpha = Math.min(1, spark.life / spark.maxLife * 1.5) * (0.78 + 0.22 * Math.sin(time * 0.018 + spark.flicker));
      spark.trail.push({ x: spark.x, y: spark.y });
      strokeTrail(spark.trail, spark.color, alpha * 0.72, 1.35);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#f5f3ed';
      ctx.beginPath(); ctx.arc(spark.x, spark.y, 1.2, 0, Math.PI * 2); ctx.fill();
      return true;
    });
    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  };
  const resume = () => {
    if (!frame && !document.hidden && !motion.matches && document.documentElement.classList.contains('new-year-season')) {
      last = 0; next = 0; frame = requestAnimationFrame(draw);
    }
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', resume);
  motion.addEventListener('change', resume);
  new MutationObserver(resume).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  resume();
})();
