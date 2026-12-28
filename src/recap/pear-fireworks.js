// 梨花煙火：每朵由數百顆火花組成，沿五片花瓣的輪廓炸開，拖著光尾緩緩落下。
const TAU = Math.PI * 2;
const RISE = 900;
const LIFE = 3000;
const DRAG = 3.1;
const STILL = 1500;

// 火花顏色隨時間由亮轉暗：[剛炸開, 中段, 將熄滅]
const COLORS = {
  petal: ['#fffdf2', '#ffe7ab', '#ff9d3c'],
  gold: ['#fff0b8', '#ffc445', '#e8691f'],
  rose: ['#ffc9cf', '#ff5470', '#d21f45'],
  jade: ['#d9ffe4', '#62e39a', '#1fa36a'],
  violet: ['#f0dcff', '#b98bff', '#7a45e0'],
};
// 每種顏色預先畫好一顆光點，之後只需貼圖，畫面才會順。
const sprites = {};
function sprite(color) {
  if (sprites[color]) return sprites[color];
  const dot = document.createElement('canvas');
  dot.width = dot.height = 48;
  const c = dot.getContext('2d'), g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(.12, color);
  g.addColorStop(.34, color + '55');
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(0, 0, 48, 48);
  return sprites[color] = dot;
}
const random = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// 花瓣輪廓取樣：窄基部、圓瓣、頂端微凹。
const outline = (() => {
  const curves = [
    [[0, -4], [-8, -8], [-26, -20], [-26, -38]],
    [[-26, -38], [-26, -51], [-10, -56], [0, -51]],
    [[0, -51], [10, -56], [26, -51], [26, -38]],
    [[26, -38], [26, -20], [8, -8], [0, -4]],
  ];
  return curves.flatMap((c) => Array.from({ length: 13 }, (_, i) => {
    const t = i / 13, u = 1 - t;
    return [0, 1].map((k) => (u ** 3 * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t ** 3 * c[3][k]) / 54);
  }));
})();

function spark(x, y, color, options = {}) {
  return { x, y, color, life: random(.72, 1), width: random(.8, 1.35), blink: Math.random() * TAU, ...options };
}

function pear() {
  const sparks = [], spin = Math.random() * TAU, tilt = random(.84, 1), accent = pick(['rose', 'gold', 'rose', 'violet', 'jade']);
  const add = (x, y, color, options) => {
    const a = x * Math.cos(spin) - y * Math.sin(spin), b = x * Math.sin(spin) + y * Math.cos(spin);
    sparks.push(spark(a + random(-.012, .012), (b + random(-.012, .012)) * tilt, color, options));
  };
  for (let petal = 0; petal < 5; petal++) {
    const c = Math.cos(petal * TAU / 5), s = Math.sin(petal * TAU / 5);
    const place = (x, y, color, options) => add(x * c - y * s, x * s + y * c, color, options);
    for (const [x, y] of outline) {
      place(x, y, 'petal', { life: random(.84, 1), width: random(1.5, 2), streak: .2 });
      place(x * .8, y * .8, accent, { life: random(.66, .86), width: random(1.1, 1.5), streak: .22, dim: .9 });
    }
    // 花瓣內的細火花，由花心往外變疏。
    for (let i = 0; i < 22; i++) {
      const [x, y] = pick(outline), depth = random(.36, .72);
      place(x * depth, y * depth, accent, { life: random(.45, .72), width: random(.7, 1.1), streak: .3, dim: .75 });
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = random(.12, .27);
    add(Math.cos(a) * r, Math.sin(a) * r, 'gold', { width: 1.8, life: random(.6, .9), streak: .8 });
  }
  return sparks;
}
function peony() {
  const color = pick(['rose', 'gold', 'jade', 'violet']);
  return Array.from({ length: 150 }, () => {
    const a = Math.random() * TAU, r = Math.sqrt(1 - random(-1, 1) ** 2) * random(.86, 1);
    return spark(Math.cos(a) * r, Math.sin(a) * r, Math.random() < .2 ? 'petal' : color, { life: random(.5, .8), width: random(1.1, 1.6), streak: .34 });
  });
}
function willow() {
  return Array.from({ length: 92 }, () => {
    const a = Math.random() * TAU, r = random(.55, 1.08);
    return spark(Math.cos(a) * r, Math.sin(a) * r, 'gold', { life: random(.86, 1.05), fall: 2.6, tail: 4, width: random(1, 1.4), streak: .12 });
  });
}
const KINDS = { pear, peony, willow };

export function pearFireworks(canvas, calm, water = 0) {
  const ctx = canvas.getContext('2d');
  let frame = 0, shells = [];
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    shells = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  function launch(x, y, scale = 1, delay = 0, kind = 'pear') {
    if (document.hidden || shells.length >= 16) return;
    shells.push({ x, y, scale, kind, sparks: KINDS[kind](), sway: random(-.03, .03), start: performance.now() + delay });
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function glow(x, y, radius, color, alpha) {
    if (alpha <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function rocket(shell, time, w, h) {
    const x = shell.x * w, y = shell.y * h;
    for (let i = 0; i < 16; i++) {
      const p = (time - i * 13) / RISE;
      if (p < 0) break;
      const ease = 1 - (1 - p) ** 2.1;
      ctx.globalAlpha = (1 - i / 16) * .9;
      ctx.fillStyle = i < 3 ? '#fff8dc' : '#ffb95a';
      const r = 1.7 * (1 - i / 18);
      ctx.beginPath();
      ctx.arc(x + shell.sway * w * (1 - ease) + (i > 3 ? random(-1, 1) : 0), h + (y - h) * ease, r, 0, TAU);
      ctx.fill();
    }
  }
  function burst(shell, time, w, h) {
    const cx = shell.x * w, cy = shell.y * h;
    const size = shell.scale * Math.max(58, Math.min(w * .17, h * .33, 240));
    const seconds = time / 1000, fade = time / LIFE;
    glow(cx, cy, size * 2.1, '#ffdca0', .42 * Math.max(0, 1 - fade * 2.4));
    glow(cx, cy, size * .5, '#ffffff', Math.max(0, 1 - time / 260));
    const at = (s, t) => {
      const reach = 1 - Math.exp(-DRAG * t), drop = (s.fall || 1) * size * .1 * t * t;
      return [cx + s.x * size * reach, cy + s.y * size * reach + drop];
    };
    ctx.lineCap = 'round';
    for (const s of shell.sparks) {
      const age = fade / s.life;
      if (age >= 1) continue;
      const [x, y] = at(s, seconds);
      const twinkle = age > .55 ? .5 + .5 * Math.sin(seconds * 26 + s.blink) : 1;
      const alpha = Math.max(0, (1 - age ** 2.6) * twinkle * (s.dim || 1));
      const color = COLORS[s.color][age < .12 ? 0 : age < .7 ? 1 : 2];
      const width = s.width * Math.max(1, size / 110) * (1 - age * .3);
      // 光尾：一段往花心延伸，一段跟著下墜。
      const back = (s.streak || 0) * (1 - age * .55);
      const [tx, ty] = at(s, Math.max(0, seconds - .06 * (s.tail || 1) * (1 + fade)));
      ctx.globalAlpha = alpha * .5;
      ctx.strokeStyle = color;
      ctx.lineWidth = width * .8;
      ctx.beginPath();
      ctx.moveTo(tx + (cx - tx) * back, ty + (cy - ty) * back);
      ctx.lineTo(x + .01, y);
      ctx.stroke();
      const dot = width * 6.4;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite(color), x - dot / 2, y - dot / 2, dot, dot);
    }
  }
  function draw(now) {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    shells = shells.filter((shell) => now - shell.start < (calm ? STILL : RISE + LIFE * 1.05));
    for (const shell of shells) {
      const time = now - shell.start;
      if (time < 0) continue;
      if (calm) burst(shell, 700, w, h);
      else if (time < RISE) rocket(shell, time, w, h);
      else burst(shell, time - RISE, w, h);
    }
    if (water) {
      // 把湖面以上的煙火上下翻轉、壓扁後淡淡映在水上。
      const line = water * h;
      ctx.save();
      ctx.globalAlpha = .3;
      ctx.beginPath();
      ctx.rect(0, line, w, h - line);
      ctx.clip();
      ctx.translate(0, line);
      ctx.scale(1, -1);
      ctx.drawImage(canvas, 0, 0, canvas.width, line * dpr, 0, -(h - line) * 1.5, w, (h - line) * 1.5);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    frame = shells.length ? requestAnimationFrame(draw) : 0;
  }
  return { launch, stop };
}
