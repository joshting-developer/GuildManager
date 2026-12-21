import { cardNumber } from '../domain/battle-card.js';
export function drawCard(canvas, { member, card, titles, metrics, image, theme, long, quote, collected }) {
  const train = theme === 'train' || theme === 'shrine';
  const market = theme === 'market';
  const [ink, pink, blue, gold, paper] = market
    ? ['#fff4d6', '#ffdc84', '#ffe9bd', '#ffdf86', '#fff7db']
    : train
    ? ['#38192d', '#872e53', '#58304a', '#742038', '#fff2dc']
    : ['#fff9ff', '#ffb3d3', '#addffa', '#ffdf86', '#090931'];
  const ctx = canvas.getContext('2d');
  const height = long ? 960 : 675;
  canvas.height = height * 2;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  // Extend only the empty sky. The pixel art keeps its original proportions.
  const scenic = market || theme === 'shrine';
  const sky = Math.round(image.height * (scenic ? .29 : .5));
  const horizon = Math.round(image.height * (scenic ? .39 : .5));
  const topHeight = scenic ? 196 : 338;
  const bottomHeight = scenic ? (!long || titles.length > 7 ? 354 : 412) : 338;
  ctx.drawImage(image, 0, 0, image.width, sky, 0, 0, 540, topHeight);
  if (scenic || long) ctx.drawImage(image, 0, sky, image.width, Math.max(1, horizon - sky),
    0, topHeight - 1, 540, height - bottomHeight - topHeight + 2);
  ctx.drawImage(image, 0, horizon, image.width, image.height - horizon, 0, height - bottomHeight, 540, bottomHeight);
  if (train || market) ctx.translate(0, -24);
  function label(text, x, y, size, width, color = ink, align = 'center', weight = 600) {
    ctx.font = weight + ' ' + size + 'px monospace';
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, width);
  }
  function section(text, y) {
    ctx.fillStyle = train ? '#a46179' : '#54476e';
    ctx.fillRect(46,y-8,143,1);
    ctx.fillRect(351,y-8,143,1);
    label(text,270,y,19,144,pink);
  }
  const top = long ? 14 : 0;
  label('劍 映 梨 花 ♛', 270, 89 + top, 20, 225, pink);
  label(member.name, 270, 146 + top, 48, 444);
  label(member.profession || '江湖客', 270, 178 + top, 21, 300, blue);
  const main = titles[0] || '江湖新秀';
  const width = main.length * 26 + 44;
  if (train || market) {
    for (const sign of [-1, 1]) {
      const x = 270 + sign * (width / 2 + 5);
      ctx.fillStyle = '#a54965';
      for (let step = 0; step < 4; step++)
        ctx.fillRect(x + sign * step * 6, 202 + top + step * 4, sign * 6, 32 - step * 8);
      label('✦', x + sign * 9, 223 + top, 15, 16, paper);
    }
  }
  ctx.fillStyle = market ? '#912641' : pink;
  ctx.fillRect(270 - width / 2, 197 + top, width, 42);
  ctx.fillRect(265 - width / 2, 202 + top, width + 10, 32);
  label(main, 270, 226 + top, 25, width - 18, paper);
  label('「' + quote + '」',270, 274 + top,21,464,gold);
  const extras = titles.slice(1,long ? 12 : 5);
  const cols = long ? 3 : 2;
  extras.forEach((name, i) => {
    const row = Math.floor(i / cols);
    const columns = Math.min(cols, extras.length - row * cols);
    const x = 270 + (i % cols - (columns - 1) / 2) * (long ? 155 : 198);
    label(name, x, (long ? 337 : 309) + row * (long ? 32 : 26), 18, long ? 146 : 190, blue);
  });
  if (scenic && !long) ctx.translate(0, -42 + Math.min(2, Math.ceil(extras.length / 2)) * 12);
  if (scenic && long && titles.length > 7) ctx.translate(0, -18);
  const y = long ? 370 + Math.ceil(extras.length / cols) * 27 : 368;
  if (long) {
    section('戰 場 足 跡',y);
    label(card.battleCount + ' 局   ·   已收集 ' + collected + ' 個稱號',270,y+40,23,460);
  }
  const totals = long ? y + 91 : y;
  if (!card.battleCount) {
    label('尚無已關聯的戰績', 270, totals, 21, 444);
    return;
  }
  section('累 積 戰 績',totals);
  metrics.forEach((m,i) => {
    const x = 270 + (i - (metrics.length - 1) / 2) * 158;
    label(m.label,x,totals+34,18,147);
    label(cardNumber(m.total),x,totals+72,29,148,gold);
  });
  const best = totals + (long ? 128 : 103);
  const highlights = long ? metrics : [metrics.find(m=>m.improved) || metrics[0]].filter(Boolean);
  section(long ? '單 局 紀 錄' : highlights.some(m=>m.improved) ? '個 人 突 破' : '單 局 最 佳',best);
  highlights.forEach((m,i) => {
    const row = best + 36 + i * 37;
    label(m.label,49,row,20,187,ink,'left');
    label(m.improved ? cardNumber(m.previous) + ' → ' + cardNumber(m.peak) : cardNumber(m.peak),
      491,row,22,252,m.improved ? gold : blue,'right');
  });
  label((long ? '' : card.battleCount + ' 局  ·  ') + card.period,270,scenic ? best + 31 + highlights.length * 37 : height-135,16,445,ink);
}
