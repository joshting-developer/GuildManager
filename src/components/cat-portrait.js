import { loadSheet } from './cat-wardrobe.js';
import framesUrl from '../assets/cat-frames.webp';
const variants = ['錦鯉逐浪','星月流光','玄龍夜焰','雲端月兔'];
let sheet,flowers;
export async function loadFrames() {
  if(!sheet) {
    sheet=new Image();
    sheet.src=framesUrl;
  }
  [flowers] = await Promise.all([loadSheet(),sheet.decode()]);
}
// 224px square shared by the wardrobe thumbnails and the exported portrait.
export function drawFrame(c, name) {
  if (name === '原框') return;
  if(name==='櫻花' && flowers) {
    const side=flowers.width/2;
    c.drawImage(flowers,side,0,side,side,0,0,224,224);
    return;
  }
  const tile = variants.indexOf(name);
  if (tile >= 0) {
    if (!sheet?.naturalWidth) return;
    const w=sheet.width/2,h=sheet.height/2;
    c.drawImage(sheet,tile%2*w,Math.floor(tile/2)*h,w,h,0,0,224,224);
    return;
  }
  const [edge, light, dark] = name==='金玉' ? ['#efae48','#fff3a5','#824120'] : ['#f291b5','#fff3ee','#843257'];
  c.save();
  c.translate(112,112);
  const shape = (d, color, stroke=dark) => {
    const p = new Path2D(d);
    c.fillStyle=color; c.fill(p);
    if(stroke) { c.strokeStyle=stroke; c.lineWidth=2; c.stroke(p); }
  };
  for(let i=0;i<4;i++) {
    c.save();
    c.translate(-112,-112);
    shape('M11 11H213V18H11Z',edge);
    c.fillStyle=light; c.fillRect(24,12,176,2);
    if(name==='金玉') {
      shape('M6 6H48V14H34V24H24V34H14V48H6Z',light);
      shape('M5 17L17 5L29 17L17 29Z','#13aa97');
      shape('M10 17L17 10L21 14L14 20Z','#b3fff1',null);
      shape('M88 12L112 5L136 12L112 21Z',light);
      shape('M104 12L112 7L120 12L112 18Z','#13aa97');
    } else if(name==='櫻花') {
      shape('M9 52Q16 5 66 9Q28 17 9 52Z','#784351');
      shape('M25 21Q36 3 50 5Q45 17 25 21Z','#94d9b2');
      for (const [x,y,s] of [[18,19,1],[47,14,.6],[15,46,.47]]) {
        c.save(); c.translate(x,y); c.scale(s,s);
        for(let k=0;k<5;k++){
          shape('M0 2Q-13 -8 -4 -16L0 -13L4 -16Q13 -8 0 2Z',light,edge);
          c.rotate(Math.PI*2/5);
        }
        c.fillStyle='#f6b348'; c.fillRect(-4,-4,8,8); c.restore();
      }
    }
    c.restore(); c.rotate(Math.PI/2);
  }
  c.restore();
}
