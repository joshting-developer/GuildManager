// Static layers adapted from the guild's A5 月下梨花城. Redraw only on resize.
export function paintCity(cv) {
  const W = cv.clientWidth,
    H = cv.clientHeight,
    Y = H * 0.82,
    dpr = Math.min(devicePixelRatio || 1, 2);
  if (!W || !H) return;
  cv.width = W * dpr;
  cv.height = H * dpr;
  const back = cv,
    front = document.createElement('canvas');
  front.width = cv.width;
  front.height = cv.height;
  let seed = 170;
  const R = (a, b) => {
    seed = (seed * 16807) % 2147483647;
    return a + (seed / 2147483647) * (b - a);
  };
  function ridge(c, sd, base, amp, top, mist, wid) {
    seed = sd;
    const pk = Array.from({ length: Math.ceil(W / wid) + 5 }, (_, i) => ({
        x: (i - 1.5) * wid + R(-0.4, 0.4) * wid,
        h: R(0.3, 1),
        w: R(0.32, 0.62) * wid,
      })),
      ph = [R(0, 6), R(0, 6), R(0, 6)];
    // 中間壓低，留給倒數數字與煙火
    const y = (x) => {
      let h = 0.16;
      for (const p of pk) {
        const d = Math.abs(x - p.x) / p.w;
        h = Math.max(h, p.h * Math.exp(-(d ** 1.55)));
      }
      h +=
        0.03 * Math.sin(x * 0.045 + ph[0]) +
        0.018 * Math.sin(x * 0.11 + ph[1]) +
        0.01 * Math.sin(x * 0.27 + ph[2]);
      const m = Math.abs(x / W - 0.5) * 2;
      return base - amp * h * (0.42 + 0.58 * m ** 1.3);
    };
    const q = c.createLinearGradient(0, base - amp, 0, base);
    q.addColorStop(0, top);
    q.addColorStop(0.45, top);
    q.addColorStop(1, mist);
    c.fillStyle = q;
    c.beginPath();
    c.moveTo(0, base);
    for (let x = 0; x <= W + 3; x += 3) c.lineTo(x, y(x));
    c.lineTo(W, base);
    c.fill();
  }
  const layer = () => {
    const o = document.createElement('canvas');
    o.width = W * dpr;
    o.height = H * dpr;
    const c = o.getContext('2d');
    c.scale(dpr, dpr);
    return [o, c];
  };
  /* 樓閣：遠的淡、近的深，底部一起沒入霧裡 */
  function town(out, list, col, fog, glow) {
    const [o, c] = layer(),
      win = [];
    c.fillStyle = col;
    let top = Y;
    for (const [x, w, n] of list) {
      let y = Y - 2;
      for (let i = 0; i < n; i++) {
        const u = w * (1 - i * 0.13),
          h = w * (i ? 0.2 : 0.25),
          r = w * 0.13;
        c.fillRect(x - u * 0.33, y - h, u * 0.66, h + 1);
        const m = Math.max(3, Math.round(u / 9));
        for (let j = 0; j < m; j++)
          if ((i * 5 + j * 3 + Math.round(x)) % 4)
            win.push([
              x - u * 0.28 + ((j + 0.5) * u * 0.56) / m,
              y - h * 0.45,
              ((u * 0.56) / m) * 0.46,
              h * 0.42,
            ]);
        y -= h;
        c.beginPath();
        c.moveTo(x - u * 0.6, y - r * 0.5);
        c.quadraticCurveTo(x - u * 0.44, y + r * 0.2, x - u * 0.33, y + 1);
        c.lineTo(x + u * 0.33, y + 1);
        c.quadraticCurveTo(x + u * 0.44, y + r * 0.2, x + u * 0.6, y - r * 0.5);
        c.quadraticCurveTo(x + u * 0.36, y - r * 0.35, x + u * 0.24, y - r);
        c.lineTo(x - u * 0.24, y - r);
        c.quadraticCurveTo(
          x - u * 0.36,
          y - r * 0.35,
          x - u * 0.6,
          y - r * 0.5,
        );
        c.fill();
        y -= r * 0.75;
      }
      c.beginPath();
      c.moveTo(x - 1.6, y);
      c.lineTo(x, y - w * 0.2);
      c.lineTo(x + 1.6, y);
      c.fill();
      top = Math.min(top, y - w * 0.2);
    }
    c.globalCompositeOperation = 'source-atop';
    const q = c.createLinearGradient(0, top, 0, Y);
    q.addColorStop(0.25, fog + '00');
    q.addColorStop(1, fog);
    c.fillStyle = q;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
    for (const [x, y, w, h] of win) {
      const r = h * 2.6,
        g2 = c.createRadialGradient(x, y, 0, x, y, r);
      g2.addColorStop(0, `rgba(255,190,110,${0.2 * glow})`);
      g2.addColorStop(1, 'rgba(255,180,100,0)');
      c.fillStyle = g2;
      c.fillRect(x - r, y - r, r * 2, r * 2);
      c.fillStyle = `rgba(255,209,143,${glow})`;
      c.fillRect(x - w / 2, y - h / 2, w, h);
    }
    out.drawImage(o, 0, 0, W, H);
  }
  function tree(out, x, y, z) {
    const [o, c] = layer();
    seed = 77;
    const tips = [];
    const br = (x, y, a, l, w, n) => {
      const x2 = x + Math.cos(a) * l,
        y2 = y + Math.sin(a) * l;
      c.strokeStyle = '#0e1525';
      c.lineWidth = w;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(
        (x + x2) / 2 + R(-0.12, 0.12) * l,
        (y + y2) / 2 + R(-0.08, 0.08) * l,
        x2,
        y2,
      );
      c.stroke();
      if (n < 4) tips.push([x2, y2]);
      if (!n) return;
      const k = n > 4 ? 3 : 2;
      for (let i = 0; i < k; i++) {
        let t = a + (i - (k - 1) / 2) * R(0.55, 0.85) + R(-0.12, 0.12);
        t += (-1.35 - t) * 0.08;
        br(x2, y2, t, l * R(0.72, 0.86), w * 0.64, n - 1);
      }
    };
    br(x, y + 6, -1.45, 82 * z, 21 * z, 6);
    // 由暗到亮三層花，做出體積
    for (const [cols, cnt, dx, dy, r0, r1] of [
      [['#5d6685', '#6c7192'], 5, 20, 17, 2.6, 5],
      [['#a9a9c4', '#bdb4ca'], 4, 18, 15, 2.4, 4.6],
      [['#f3ebee', '#fff6f0', '#e9dbe3'], 3, 16, 13, 2, 4.2],
    ])
      for (const [p, q] of tips)
        for (let j = 0; j < cnt; j++) {
          const lit = cols.length === 3,
            X = p + R(-dx, dx) * z + (lit ? 3 : -2) * z,
            Y1 = q + R(-dy, dy) * z + (lit ? -4 : 4) * z,
            r = R(r0, r1) * z,
            t = R(0, 6);
          c.fillStyle = cols[Math.floor(R(0, cols.length - 0.01))];
          for (let i = 0; i < 5; i++) {
            const a = t + i * 1.2566;
            c.beginPath();
            c.ellipse(
              X + Math.cos(a) * r * 0.55,
              Y1 + Math.sin(a) * r * 0.55,
              r * 0.56,
              r * 0.42,
              a,
              0,
              7,
            );
            c.fill();
          }
        }
    // 月光在右上：左下壓暗
    c.globalCompositeOperation = 'source-atop';
    const q = c.createLinearGradient(
      x - 190 * z,
      y - 60 * z,
      x + 190 * z,
      y - 330 * z,
    );
    q.addColorStop(0, '#16223ccc');
    q.addColorStop(0.6, '#1e2c4a55');
    q.addColorStop(1, '#ffe8c81c');
    c.fillStyle = q;
    c.fillRect(0, 0, W, H);
    out.drawImage(o, 0, 0, W, H);
  }
  let c = back.getContext('2d');
  c.scale(dpr, dpr);
  let q = c.createLinearGradient(0, 0, 0, Y);
  q.addColorStop(0, '#0c1424');
  q.addColorStop(0.55, '#1b2b49');
  q.addColorStop(1, '#5d6d8e');
  c.fillStyle = q;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 64; i++) {
    c.fillStyle = `rgba(255,255,255,${R(0.15, 0.8)})`;
    c.beginPath();
    c.arc(R(0, W), R(0, Y * 0.8), R(0.4, 1.3), 0, 7);
    c.fill();
  }
  const mr = Math.min(34, W * 0.046),
    mx = W * 0.87,
    my = H * 0.23;
  q = c.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 4);
  q.addColorStop(0, '#ffeccb42');
  q.addColorStop(0.3, '#ffeccb18');
  q.addColorStop(1, '#ffeccb00');
  c.fillStyle = q;
  c.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
  q = c.createRadialGradient(
    mx - mr * 0.3,
    my - mr * 0.3,
    mr * 0.1,
    mx,
    my,
    mr,
  );
  q.addColorStop(0, '#fff6e2');
  q.addColorStop(1, '#ecd9bb');
  c.fillStyle = q;
  c.beginPath();
  c.arc(mx, my, mr, 0, 7);
  c.fill();
  c.save();
  c.clip();
  for (const [a, b, r] of [
    [-0.35, -0.2, 0.42],
    [0.12, -0.42, 0.3],
    [0.3, 0.18, 0.4],
    [-0.18, 0.42, 0.32],
  ]) {
    q = c.createRadialGradient(
      mx + a * mr,
      my + b * mr,
      0,
      mx + a * mr,
      my + b * mr,
      r * mr,
    );
    q.addColorStop(0, '#b79f8638');
    q.addColorStop(1, '#b79f8600');
    c.fillStyle = q;
    c.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  }
  c.restore();
  c = front.getContext('2d');
  c.scale(dpr, dpr);
  const z = Math.min(0.78, W < 620 ? W / 1420 : W / 960, H / 460),
    k = Math.min(0.9, W / 930, H / 430);
  ridge(c, 31, Y, H * 0.4 * k, '#40527599', '#8493b000', 210 * k);
  ridge(c, 57, Y, H * 0.31 * k, '#2c3c5cdd', '#7787a640', 165 * k);
  const far = [],
    near = [];
  seed = 41;
  for (let i = 0; i < 4; i++)
    far.push([
      W * (0.72 + i * 0.077) + R(-9, 9) * k,
      R(34, 54) * k,
      1 + Math.floor(R(0, 3)),
    ]);
  for (const [p, w, n] of [
    [0.776, 63, 2],
    [0.855, 85, 4],
    [0.949, 66, 2],
  ])
    near.push([W * p, w * k, n]);
  ridge(c, 19, Y, H * 0.17 * k, '#1f2e4a', '#5a6a8a90', 130 * k);
  town(c, far, '#2b3b5a', '#6d7da0', 0.5);
  town(c, near, '#141f35', '#40506f', 0.92);
  q = c.createLinearGradient(0, Y - 60 * k, 0, Y);
  q.addColorStop(0, '#a9b5cc00');
  q.addColorStop(1, '#a9b5cc36');
  c.fillStyle = q;
  c.fillRect(0, Y - 60 * k, W, 60 * k);
  const bw = W * 0.32;
  c.fillStyle = '#0e1525';
  c.beginPath();
  c.moveTo(0, Y + 1);
  c.lineTo(0, Y - 30 * z);
  c.bezierCurveTo(bw * 0.4, Y - 33 * z, bw * 0.7, Y - 12 * z, bw, Y + 1);
  c.fill();
  tree(c, W * (W < 620 ? 0.055 : 0.09), Y - 26 * z, z);
  const g = cv.getContext('2d');
  g.drawImage(front, 0, 0, W, H);
  g.save();
  g.beginPath();
  g.rect(0, Y, W, H - Y);
  g.clip();
  g.translate(0, 2 * Y);
  g.scale(1, -1);
  g.drawImage(cv, 0, 0, W, H);
  g.restore();
  const lake = g.createLinearGradient(0, Y, 0, H);
  lake.addColorStop(0, '#16233a80');
  lake.addColorStop(1, '#101b30');
  g.fillStyle = lake;
  g.fillRect(0, Y, W, H - Y);
  for (let i = 0; i < 100; i++) {
    g.fillStyle = 'rgba(254,212,160,' + R(0.05, 0.32) + ')';
    g.fillRect(W * R(0.76, 0.98), R(Y, H), R(1, 10), 0.7);
  }
}
