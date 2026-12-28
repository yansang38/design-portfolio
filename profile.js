// 关于面板。把玻璃表面和两层折射分别绘制一次，动画时只移动这些透明图层。
(() => {
  const tau = 2 * Math.PI;
  const { cos, sin, abs, min, max } = Math;

  function surface(unit, layer) {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = Math.ceil(unit * 2.48);
    const c = sheet.getContext('2d');
    c.setTransform(unit, 0, 0, unit, sheet.width / 2, sheet.height / 2);
    c.globalCompositeOperation = 'lighter';
    // 相同的种子让调整窗口大小时的反光留在原来的位置。
    let seed = 1715 + 381 * layer;
    const rnd = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    const tint = (hue, light, a) => 'hsla(' + hue + ',91%,' + light + '%,' + a + ')';

    // 光线沿球面弯曲，折射率的细微差异在楔形边缘分解成色谱。
    function glint(angle, span, r, width, slope, bend, hue, strength, fractured = false) {
      const g = c.createLinearGradient(r * cos(angle - span), r * sin(angle - span),
        r * cos(angle + span), r * sin(angle + span));
      const shift = rnd() > 0.5 ? 1 : -1;
      g.addColorStop(0, tint(hue, 54, 0));
      g.addColorStop(.24, tint(hue, 54, .8));
      g.addColorStop(.46, tint(hue + shift * 52, 71, .96));
      g.addColorStop(.53, tint(hue + shift * 77, 94, 1));
      g.addColorStop(.69, tint(hue + shift * 119, 58, .82));
      g.addColorStop(1, tint(hue + shift * 188, 47, 0));
      c.fillStyle = g;
      c.globalAlpha = strength;
      c.beginPath();
      const segments = fractured ? 6 : Math.ceil(18 + span * 58);
      const peak = rnd() * .9 - .45;
      for (const side of [-1, 1]) {
        for (let i = 0; i <= segments; i++) {
          const u = side * (1 - 2 * i / segments);
          const t = angle + span * u;
          const taper = fractured ? max(0, 1 - abs(u - peak) / (1 - peak * Math.sign(u - peak))) : 1 - u * u;
          const edge = fractured ? .6 + .9 * rnd() : .9 + .1 * sin(8 * u);
          const radius = r + slope * u + bend * u * u + side * width * taper * edge * .5;
          c.lineTo(radius * cos(t), radius * sin(t));
        }
      }
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
    }

    if (layer === 0) {
      const shell = c.createRadialGradient(0, 0, .61, 0, 0, 1.085);
      for (const [r, alpha] of [[.61, 0], [.85, .008], [.946, .031], [.978, .012],
        [.992, .067], [.997, .018], [.999, .24], [1.001, .075], [1.014, .021], [1.085, 0]]) {
        shell.addColorStop((r - .61) / .475, 'rgba(193,211,234,' + alpha + ')');
      }
      c.fillStyle = shell;
      c.fillRect(-1.1, -1.1, 2.2, 2.2);
      for (const pole of [-1, 1]) {
        const a = pole * Math.PI / 2;
        glint(a, 1.07, .99, .057, .004, -.026, 185, .034);
        glint(a + .13, .82, .999, .0033, -.003, .001, 191, .37);
        glint(a - .19, .58, .975, .003, .016, .014, 25, .095);
      }
    }
    for (let i = 0; i < 23; i++) {
      const a = tau * rnd();
      glint(a, .055 + rnd() * .43, .998 + (rnd() - .5) * .013,
        .001 + rnd() * .005, (rnd() - .5) * .016, .009 * rnd(), rnd() * 360,
        (.08 + .41 * rnd()) * (.36 + .64 * abs(cos(a))));
    }
    // 两侧折射的碎片共用各自的入射角，留下长短不同的细小切面。
    for (const side of [0, Math.PI]) {
      for (let i = 0; i < 13; i++) {
        const offset = (rnd() + rnd() - 1) * .84;
        const a = side + offset;
        const extent = 1 - abs(offset);
        const span = .017 + rnd() * .115;
        const r = .995 + (rnd() - .53) * .2 * extent;
        const tilt = (rnd() - .5) * .127 * extent;
        const bend = (rnd() - .5) * .06;
        const hue = 360 * rnd();
        const light = (.19 + .61 * rnd()) * extent;
        glint(a, span * 1.5, r, .032, tilt, bend, hue, light * .16);
        glint(a, span, r, .006 + .019 * rnd(), tilt, bend, hue, light, true);
        glint(a, span, r - .005, .0026, tilt, bend, hue + 156, light);
        if (i % 3 === 0) {
          glint(a + .065, span * .54, 1.035 + rnd() * .087, .007, tilt * .55,
            bend, hue, light * .58, true);
        }
      }
    }
    return sheet;
  }

  window.profileGlass = canvas => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let layers = [], targetX = 0, targetY = 0, x = 0, y = 0;
    let frame = 0, last = 0, radius = 0, stopped = false;

    function paint(t) {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      layers.forEach((sheet, i) => {
        ctx.save();
        const depth = [1, .72, 1.42][i];
        ctx.translate(width / 2 + radius * (.025 * x + .006 * sin(t)) * depth,
          height / 2 + radius * (.021 * y + .008 * sin(.8 * t)) * depth);
        ctx.rotate([.013, -.086, .117][i] * sin(t * .7 + i) + x * .025 * i);
        ctx.scale(1 + .004 * sin(t + i), 1 + .006 * cos(t + i));
        ctx.drawImage(sheet, -sheet.width / 2, -sheet.height / 2);
        ctx.restore();
      });
    }
    function loop(now) {
      if (stopped || document.hidden || reduce.matches) return;
      if (now - last >= 1000 / 30 - .5) {
        const amount = 1 - Math.exp(-min(now - last, 80) / 280);
        x += (targetX - x) * amount;
        y += (targetY - y) * amount;
        last = now;
        paint(now * .00064);
      }
      frame = requestAnimationFrame(loop);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      if (stopped || document.hidden) return;
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
      const dpr = min(devicePixelRatio || 1, 2, 2220 / max(w, h));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const r = Math.round(min(w * .465, h * .438) * dpr);
      if (r !== radius) {
        radius = r;
        layers = [0, 1, 2].map(i => surface(radius, i));
      }
      x = y = targetX = targetY = 0;
      last = performance.now();
      paint(reduce.matches ? 0 : last * .00064);
      if (!reduce.matches) frame = requestAnimationFrame(loop);
    }
    function move(e) {
      targetX = 2 * e.clientX / innerWidth - 1;
      targetY = 2 * e.clientY / innerHeight - 1;
    }
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('resize', refresh);
    document.addEventListener('visibilitychange', refresh);
    reduce.addEventListener('change', refresh);
    refresh();
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('resize', refresh);
      document.removeEventListener('visibilitychange', refresh);
      reduce.removeEventListener('change', refresh);
      layers = [];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  };
})();
