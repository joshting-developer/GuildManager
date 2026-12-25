import ink from '../assets/dragon-ink.webp';
import phoenix from '../assets/dragon-phoenix.webp';

import bamboo from '../assets/dragon-bamboo.webp';
import crimson from '../assets/dragon-red.webp';
import moon from '../assets/saber-moon.webp';
import frost from '../assets/saber-white.webp';
import tide from '../assets/saber-teal.webp';
import ember from '../assets/saber-red.webp';
import charms from '../assets/cat-charms.webp';
import accessories from '../assets/pear-accessories.webp';

const sheets = import.meta.glob('../assets/wardrobe-*.webp',{eager:true,import:'default'});
const jobs = {
  龍吟: ['sword','持劍','踏空出劍'],
  碎夢: ['saber','抱刀','月下拔刀'],
  血河: ['spear','立槍','策馬突刺'],
  素問: ['silk','拈花','飛花引綾'],
  神相: ['qin','抱琴','飛弦破陣'],
  九靈: ['lantern','提燈','靈蝶出陣'],
  玄機: ['bow','持弓','凌空追箭'],
  鐵衣: ['fist','握拳','鐵拳破陣'],
  潮光: ['pearl','捧珠','乘鯨引潮'],
  滄瀾: ['ocean','持刀','破浪斬'],
};
const fabrics = {
  龍吟:[ink,phoenix,bamboo,crimson],
  碎夢:[moon,frost,tide,ember],
};
const styles = {
  龍吟:['墨海龍吟','紫鳳華裳','清竹流雲','朱梅映雪'],
  碎夢:['月影黑銀','霜竹白裘','碧海夜行','暗香紅梅'],
};
export function wardrobeFor(job) {
  if(!Object.hasOwn(jobs,job)) return null;
  const [,idle,attack]=jobs[job];
  return {
    衣服:styles[job] || ['門派原色','青瓷染','莓果染','夜雪染'],
    動作:[idle,attack,'品茶','小睡'],
    毛色:['橘白','銀虎斑','奶油白','煙燻灰'],
    配飾:['無','朱繩狐面','梨花玉墜','貝雷帽','圓眼鏡'],
  };
}
export function portraitScene(choice, job) {
  const id=jobs[job][0];
  const url=fabrics[job]?.[choice.衣服] || sheets['../assets/wardrobe-'+id+'.webp'];
  return {job,url,grid:2,index:choice.動作,fur:choice.毛色,hat:choice.配飾,dye:fabrics[job]?0:choice.衣服};
}
const sheetsByUrl = new Map();
export async function loadSheet(url=accessories) {
  if (!sheetsByUrl.has(url)) {
    const image=new Image();
    image.src=url;
    sheetsByUrl.set(url,image);
  }
  const image=sheetsByUrl.get(url);
  await image.decode();
  return image;
}

// Coordinates are measured from the eyes, in fractions of each portrait.
function eyes(scene) {
  if(scene.index===1) {
    if(scene.job==='血河') return [.68,.317,.25,.72];
    if(scene.job==='滄瀾') return [.66,.354,.30,.84];
    return [.71,.36,.30,.84];
  }
  return [[.579,.297,-.10,1],null,[.566,.318,-.10,1],[.657,.46,.46,1]][scene.index];
}
export async function addCharm(canvas,scene) {
  if(!scene.hat) return;
  const [x,y,angle,scale]=eyes(scene);
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.translate(x*canvas.width,y*canvas.height);
  ctx.rotate(angle);
  ctx.scale(scale*canvas.width/416,scale*canvas.width/416);
  if(scene.hat===4) {
    for(const [color,width] of [['#4d2f31',4.5],['#ffdd98',2]]) {
      ctx.strokeStyle=color; ctx.lineWidth=width;
      ctx.beginPath();ctx.moveTo(-6,0);ctx.quadraticCurveTo(0,-5,6,0);ctx.stroke();
      for(const dir of [-1,1]) {
        ctx.beginPath(); ctx.arc(25*dir,0,20,0,Math.PI*2);
        ctx.fillStyle='#b9e4ff22';ctx.fill();ctx.stroke();
        ctx.beginPath();ctx.moveTo(45*dir,-2);ctx.lineTo(56*dir,-6);ctx.stroke();
      }
    }
  } else {
    const cap=scene.hat===3;
    const sheet=await loadSheet(cap?accessories:charms);
    const size=sheet.width/2;
    const side=cap?124:scene.hat===1?94:78;
    ctx.drawImage(sheet,scene.hat===2?size:0,cap?size:0,size,size,
      cap?-88:-70-side/2,cap?-125:-40-side/2,side,side);
  }
  ctx.restore();
}

const dyes=[null,[.47,1.05,1.08],[1.27,.57,.78],[.74,.85,1.09]];
export function tintCat(canvas, scene) {
  if (!scene.fur && !scene.dye) return;
  const ctx=canvas.getContext('2d');
  const {width:w,height:h}=canvas;
  const pixels=ctx.getImageData(0,0,w,h);
  const d=pixels.data;
  for(let i=0;i<d.length;i+=4) {
    const x=(i/4%w)/w,y=Math.floor(i/4/w)/h;
    if(y<.095 || (x>.77 && y<.19) || (x>.90 && y<.45) || (x<.29 && y<.12)) continue;
    const r=d[i],g=d[i+1],b=d[i+2];
    const shade=.38*r+.5*g+.12*b;
    const sat=r-b;
    const warmth=(g-b)/Math.max(1,sat);
    const ginger=warmth>.1 && warmth<.8 && sat>12 && r>90;
    const furArea=[
      y<.44 || x<.39 || y>.8 || (y<.65 && x>.48 && x<.74),
      y<.45 || (x<.34 && y<.57 && scene.job!=='玄機') || (x<.3 && y>.67) || (x>.5 && x<.70 && y>.60) || (x>.55 && y<.6),
      y<.44 || x<.39 || y>.81 || (x>.43 && x<.71 && y<.58),
      y<.55 || (y>.59 && x>.2 && x<.85),
    ][scene.index];
    if(ginger && furArea && scene.fur) {
      const clamp=n=>Math.min(1,Math.max(0,n));
      const blend=clamp((sat-24)/58)*clamp((warmth-.1)*6)*clamp((.8-warmth)*8);
      const target=scene.fur===1?[shade-30,shade-21,shade-5]:scene.fur===2?[shade+49,shade+43,shade+31]:[shade*.45,shade*.46,shade*.54];
      for(let k=0;k<3;k++) d[i+k]+=(target[k]-d[i+k])*blend;
    } else if(scene.dye && y>.41 && y<(scene.index===1?.77:.9) && x>.13 && x<.87 && shade>52 && !(scene.index===1 && x>.65 && y>.62) && !(ginger && furArea) &&
      Math.max(r,g,b)-Math.min(r,g,b)>22 && !(b>g && g>r && g-r < (b-r)*.55 && b<200) && !(r>g && b>g && r-g>62 && b-g<24)) {
      const palette=dyes[scene.dye];
      for(let k=0;k<3;k++) d[i+k]+=(shade*palette[k]-d[i+k])*.76;
    }
  }
  ctx.putImageData(pixels,0,0);
}
