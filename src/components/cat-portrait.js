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
  if(name!=='秋日楓葉') return;
  c.save();
  c.lineJoin='round';
  for(const [inset,color,width] of [[11,'#69332a',7],[10,'#ffd799',2],[15,'#d67d38',1]]) {
    c.strokeStyle=color;c.lineWidth=width;
    c.strokeRect(inset,inset,224-2*inset,224-2*inset);
  }
  const leaf=new Path2D('M0 -19L4 -10L8 -13L6 -3L15 -9L14 -4L20 -4L13 4L16 7L2 9L1 17H-1L-2 9L-16 7L-13 4L-20 -4L-14 -4L-15 -9L-6 -3L-8 -13L-4 -10Z');
  for(const [x,y,angle,size] of [[16,48,-1,.64],[52,12,.6,.5],[33,18,.27,.8],[16,18,-.4,.85],[195,207,2,.85],[208,171,1,.48],[205,190,1.6,.83],[153,210,-.6,.45],[16,208,.5,.55],[209,14,2,.52]]) {
    c.save(); c.translate(x,y);c.rotate(angle);c.scale(size,size);
    const g=c.createLinearGradient(-8,-15,8,10);
    g.addColorStop(0,'#ffdc77');g.addColorStop(.45,size>.7?'#e95126':'#ff9b2b');g.addColorStop(1,'#97243a');
    c.fillStyle=g;c.strokeStyle='#632031';c.lineWidth=1.8;c.fill(leaf);c.stroke(leaf);
    c.strokeStyle='#ffdc91';c.lineWidth=1.1;c.stroke(new Path2D('M0 14V-14M-12 -3L0 6L12 -3'));
    c.restore();
  }
  c.restore();
}
