// Portrait coordinates in a 200px square. Leave eyes, weapons and headdresses untouched.
const positions = {
  sword: [78,31, 'M44 65L47 26L73 33L93 35L113 17L120 57L122 85L109 98L67 91L36 78Z', [[89,75,14,9],[117,73,6,8]]],
  bow: [67,34,'M21 50L25 10L49 31L82 33L96 15L102 65L93 80L52 84L40 65Z',[[70,69,12,9],[98,68,6,8],[59,41,40,10]]],
  fist: [81,26,'M34 50L36 13L66 23L97 24L130 11L124 52L132 70L111 87L76 87L34 69Z',[[79,59,14,9],[115,58,9,9],[96,84,14,12]]],
  lantern: [95,32,'M27 26L64 34L94 27L108 4L115 33L133 71L104 98L65 95L53 69Z',[[96,62,15,12],[125,53,7,10],[55,55,19,21]]],
  ocean: [93,34,'M62 31L84 38L117 39L134 24L133 62L112 81L77 76L53 61Z',[[96,60,10,7],[120,63,9,6],[106,77,6,6]]],
  pearl: [71,32,'M7 23L36 31L68 25L84 3L97 30L124 65L116 92L78 111L30 97L18 67Z',[[77,62,14,13],[108,53,8,10],[103,74,6,9],[36,48,20,22]]],
  qin: [99,31,'M62 48L62 10L90 28L115 35L142 19L129 65L118 90L83 89L64 73Z',[[88,73,12,5],[121,77,10,5],[78,43,21,17]]],
  saber: [96,29,'M69 31L78 6L97 22L126 11L127 41Z M69 76L100 69L129 76L128 94L98 100L76 93Z',[[102,84,12,7],[128,85,7,7]]],
  silk: [71,40,'M40 68L41 28L74 35L101 16L113 46L132 73L104 102L57 98Z',[[90,64,13,11],[119,57,8,9],[59,56,19,20],[113,77,6,7]]],
  spear: [76,34,'M43 62L55 15L83 30L104 24L121 56L112 84L91 92L39 74Z',[[96,53,12,9],[112,74,7,9]]],
  default: [82,59,'M60 85L62 51L84 61L103 48L120 77L111 96L64 96Z',[[96,74,16,5]]],
};
const coats = { 橘貓:[255,167,78], 白貓:[255,246,236], 黑貓:[68,62,87], 銀漸層:[164,185,212] };
const cache = new WeakMap();
function tinted(art, fur, [cx,cy,mask,eyes,ellipse]) {
  if (fur === '原色') return art;
  if (!cache.has(art)) cache.set(art,new Map());
  const variants = cache.get(art);
  if (variants.has(fur)) return variants.get(fur);
  const result = document.createElement('canvas');
  result.width = result.height = 400;
  const ctx = result.getContext('2d');
  ctx.drawImage(art,0,0,400,400);
  // Feather the mask before blending, so no polygon edge can show through.
  const layer=document.createElement('canvas');
  layer.width=layer.height=400;
  const brush=layer.getContext('2d');
  brush.scale(2,2);
  if (ellipse) {
    const [x,y,w,h]=ellipse;
    brush.beginPath();
    brush.ellipse(x,y,w*1.09,h*1.09,0,0,Math.PI*2);
    brush.fill();
  } else brush.fill(new Path2D(mask));
  const pixels=ctx.getImageData(0,0,400,400);
  ctx.clearRect(0,0,400,400);
  ctx.filter='blur(8px)';
  ctx.drawImage(layer,0,0);
  const alpha=ctx.getImageData(0,0,400,400).data;
  const data=pixels.data;
  for (let i=0;i<data.length;i+=4) {
    if (!alpha[i+3]) continue;
    const x=i%1600/8, y=Math.floor(i/1600)/2;
    const r=data[i], g=data[i+1], b=data[i+2];
    const light=(r*.3+g*.6+b*.1)/255;
    const chroma=Math.max(r,g,b)-Math.min(r,g,b);
    let weight=alpha[i+3]/255;
    // Retain linework, glints and mouths. A hard exclusion around the eye
    // line also masks striped cheek fur, producing a band across the face.
    if (light < .07 || (r-g>55 && b>g)) continue;
    if (chroma>58 && (g>r || b>r+30)) weight*=.12;
    for (const [a,b,w,h] of eyes) {
      const distance=((x-a)/w)**2+((y-b)/h)**2;
      if (distance<1 && (w>16 || (light>.86 && chroma<38)))
        weight*=Math.max(0,(distance-.5)*2);
    }
    const dx=x-cx, dy=y-cy;
    const muzzle = dy > 22 && Math.abs(dx-9) < (dy-22)*1.25;
    const patch = ((dx+20)/28)**2 + ((dy-14)/29)**2 < 1;
    const tone = coats[fur] || (muzzle ? coats.白貓 :
      fur === '三花' && patch ? coats.橘貓 : coats.黑貓);
    const mix = weight*Math.min(.9,Math.max(0,(light-.07)*4.6));
    for(let k=0;k<3;k++) data[i+k] = data[i+k]*(1-mix)+tone[k]*(.17+.87*light)*mix;
  }
  ctx.putImageData(pixels,0,0);
  variants.set(fur,result);
  return result;
}

// Small pixel-art charms are layered over the original profession illustration.
const icons = {
  小鈴鐺:['....y....','...ygy...','..yyyyy..','.yywgggg.','.yyggggg.','yyyyggggg','....g....'],
  蝴蝶結:['pp.....pp','pwp...pwp','prrppprrp','prrpyprrp','ppprrrppp','..pr.rp..','.pr...rp.'],
  金色皇冠:['.....y.....','y...ywy...y','yy..yyy..yy','gyyyyyyyyyg','.gyybpbyyg.','.gyyyyyyyg.','.ggggggggg.'],
  星月冠:['...yy...w..','..yw....b..','.yw....bbb.','.yy.....b..','.gyy.....y.','..gyyyyyy..','....ggg....'],
  傳說龍角:['y.........y','wy.......yw','yy.y...y.yy','.yyw...wyy.','.gyy...yyg.','..gyyyyyyg.','...gybyyg..','....ggg....'],
};
function charm(c, item, x, y, size) {
  const rows = icons[item];
  if (!rows) return;
  const colors = { y:'#ffdb65',g:'#cb7325',w:'#fff9e9',p:'#ff96bb',r:'#ed385e',b:'#60ebff',k:'#393056' };
  c.save();
  c.translate(x-rows[0].length*size/2,y-rows.length*size/2);
  for(const border of [true,false]) rows.forEach((row,j) => [...row].forEach((key,i) => {
    if (!colors[key]) return;
    const pad=border ? 1.7 : .15;
    c.fillStyle=border ? '#2b1b43' : colors[key];
    c.fillRect(i*size-pad,j*size-pad,size+2*pad,size+2*pad);
  }));
  c.restore();
}
// Centre X, top of forehead, face width for each alternate illustration.
// Centre, radii and eye line in portrait coordinates. Each scene has a different silhouette.
const heads = [
  [[101,111,23,16,111],[129,54,25,19,54],[115,89,26,19,86],[114,121,26,20,125],[102,60,26,17,60],[65,74,25,18,74],[77,78,26,18,79],[110,51,24,18,53],[90,56,19,14,52]],
  [[100,68,36,25,68],[102,53,36,24,55],[92,64,35,26,66],[123,61,36,23,62],[98,61,35,28,61],[92,59,33,24,59],[90,66,31,21,69],[99,66,34,25,64],[93,58,35,22,60]],
  [[98,73,27,18,75],[101,51,29,19,56],[102,56,26,22,64],[107,51,28,20,60],[102,54,29,20,62],[101,54,29,21,62],[106,71,27,16,74],[103,53,27,21,54],[111,48,22,16,50]],
  [[90,60,21,17,63],[87,60,37,23,58],[93,62,34,28,61],[116,64,34,23,64],[92,65,35,24,65],[96,63,35,23,67],[100,65,31,21,68],[89,64,35,26,64],[86,58,27,20,56]],
];
const dragonHeads = [[123,61,31,25,73],[93,61,32,23,63],null,[114,64,29,20,72]];
function headPosition(portrait,pose) {
  if (!pose || portrait === 'default') return positions[portrait] || positions.default;
  const i=['bow','fist','lantern','ocean','pearl','qin','saber','silk','spear'].indexOf(portrait);
  const [x,y,w,h,eyes]=portrait==='sword'
    ? (pose===-1 ? [78,61,36,26,73] : dragonHeads[pose-1])
    : heads[pose===-1 ? 3 : pose-1][i];
  return [x,y-h,null,[],[x,y,w,h,eyes]];
}
function border(c, frame) {
  const color={金玉:'#ffe49e',冰晶:'#b3f7ff',櫻花:'#ffc3d6'}[frame];
  if (!color) return;
  c.strokeStyle='#261e42'; c.lineWidth=8; c.strokeRect(2,2,196,196);
  c.strokeStyle=color;c.lineWidth=2;c.strokeRect(3,3,194,194);
  for(let n=0;n<4;n++){
    c.beginPath();c.moveTo(7,34);c.lineTo(7,17);c.lineTo(17,7);c.lineTo(34,7);c.stroke();
    c.fillStyle=color;
    if(frame==='櫻花'){
      for(let j=0;j<5;j++){
        c.beginPath();c.arc(10+5*Math.cos(j*1.257),10+5*Math.sin(j*1.257),3.6,0,Math.PI*2);c.fill();
      }
    } else {
      c.fill(new Path2D(frame==='冰晶'?'M1 1L16 7L9 9L7 16Z':'M8 1L15 8L8 15L1 8Z'));
    }
    c.translate(200,0);c.rotate(Math.PI/2);
  }
}
export function drawCat(c, look, { art, portrait, pose }) {
  const pos=headPosition(portrait,pose);

  c.save();
  c.translate(38,38);
  c.scale(.975,.975);
  c.beginPath(); c.rect(0,0,200,200); c.clip();
  c.drawImage(tinted(art,look.fur,pos),0,0,200,200);
  border(c,look.frame);
  charm(c,look.hat,pos[0],Math.max(16,pos[1]-8),3);

  c.restore();
}
