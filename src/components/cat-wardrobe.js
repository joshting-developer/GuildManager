import festival from '../assets/cat-festival.webp';
import ink from '../assets/dragon-ink.webp';

import moon from '../assets/saber-moon.webp';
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
export function wardrobeFor(job) {
  if(!Object.hasOwn(jobs,job)) return null;
  const [,idle,attack]=jobs[job];
  return {
    衣服:['門派原色','熊貓團子','春日和風','青蛙雨衣'],
    動作:[idle,attack,'品茶','小睡'],
    毛色:['橘白','銀虎斑','奶油白','煙燻灰'],
    配飾:['無','朱繩狐面','梨花玉墜','小嫩芽','圓眼鏡','小魚乾'],
  };
}
export function portraitScene(choice, job) {
  const id=jobs[job][0];
  const base=({龍吟:ink,碎夢:moon})[job] || sheets['../assets/wardrobe-'+id+'.webp'];
  const costume=choice.衣服;
  const pose=choice.動作;
  const illustrated=costume && pose<2 && (job==='龍吟'||job==='碎夢');
  const index=illustrated ? (costume-1)*4 + (job==='碎夢'?2:0)+pose : pose;
  return {job,url:illustrated?festival:base,grid:illustrated?4:2,index,pose,fur:choice.毛色,hat:choice.配飾,dye:illustrated?0:costume};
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
  if(scene.grid===4) return scene.pose===1 ? [.679,.354,.27,.85] : [.542,.287,-.10,.97];
  if(scene.pose===1) {
    if(scene.job==='血河') return [.68,.317,.25,.72];
    if(scene.job==='滄瀾') return [.66,.354,.30,.84];
    return [.71,.36,.30,.84];
  }
  return [[.579,.297,-.10,1],null,[.566,.318,-.10,1],[.657,.46,.46,1]][scene.pose];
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
  } else if(scene.hat===3) {
    ctx.translate(-15,-48);
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.strokeStyle='#294329';ctx.lineWidth=7;
    const stem=new Path2D('M0 0Q7 -13 0 -22');
    ctx.stroke(stem);ctx.strokeStyle='#bde65f';ctx.lineWidth=3;ctx.stroke(stem);
    for(const sign of [-1,1]) {
      ctx.save();ctx.scale(sign,1);ctx.translate(0,-19);
      if(sign>0) ctx.rotate(-.39);
      const leaf=new Path2D('M0 0Q1 -20 29 -13Q23 8 0 0Z');
      ctx.fillStyle=sign>0?'#88d842':'#c2ed5b';ctx.strokeStyle='#294329';
      ctx.fill(leaf);ctx.stroke(leaf);ctx.strokeStyle='#efffa6';ctx.lineWidth=2;
      ctx.stroke(new Path2D('M4 -1L20 -9'));ctx.restore();
    }
  } else if(scene.hat===5) {
    ctx.translate(scene.pose===1?13:7,scene.pose===3?15:20);
    ctx.rotate(.24);
    ctx.lineWidth=2;ctx.strokeStyle='#542c23';ctx.fillStyle='#f3bf75';
    const fish=new Path2D('M-13 0Q-7 -12 18 -2L29 -9L27 0L29 9L18 2Q-7 12 -13 0Z');
    ctx.fill(fish);ctx.stroke(fish);
    ctx.fillStyle='#50252a';ctx.fillRect(-7,-3,3,3);
    ctx.stroke(new Path2D('M3 -5L6 0L3 5M10 -4L13 0L10 4'));
  } else {
    const sheet=await loadSheet(charms);
    const size=sheet.width/2;
    const side=scene.hat===1?94:78;
    ctx.drawImage(sheet,scene.hat===2?size:0,0,size,size,-70-side/2,-40-side/2,side,side);
  }
  ctx.restore();
}

// Add the costume collar over the back shoulder, clear of the weapon and paws.
function shoulder(ctx, scene) {
  const [x,y,angle]=[[.415,.49,-.18],[.44,.47,-.28],[.415,.50,-.28],[.395,.53,.23]][scene.pose];
  ctx.save();ctx.scale(ctx.canvas.width/416,ctx.canvas.height/416);
  ctx.translate(x*416,y*416);ctx.rotate(angle);
  const path=(d,fill,edge='#452839')=>{
    const p=new Path2D(d);ctx.fillStyle=fill;ctx.fill(p);
    ctx.strokeStyle=edge;ctx.lineWidth=2;ctx.stroke(p);
  };
  const dot=(x,y,r,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  };
  if(scene.dye===1) {
    dot(-18,-14,10,'#272336');dot(18,-14,10,'#272336');
    path('M-26 4Q-25 -19 0 -19Q25 -19 26 4Q26 21 0 21Q-26 21 -26 4Z','#fff6e7');
    for(const i of [-1,1]) {dot(11*i,0,7,'#282439');dot(10*i,-2,2,'#fff');dot(17*i,8,3,'#f3a397');}
    dot(0,7,3,'#271d2e');
  } else if(scene.dye===2) {
    path('M0 1L-18 36L-21 27L-34 27L-9 -3M3 0L20 31L23 22L34 21L10 -4','#bc3650');
    for(const sign of [-1,1]){
      ctx.save();ctx.scale(sign,1);
      path('M1 0Q38 -40 33 -4Q37 25 1 0Z','#ff9ba9','#912245');
      path('M4 0Q20 -5 28 3L5 4Z','#ed476b','#cc3752');ctx.restore();
    }
    dot(0,0,9,'#ffdf85');dot(0,0,6,'#d53958');
  } else {
    path('M-32 7Q-37 -24 -15 -21L16 -21Q34 -22 32 9Q0 26 -32 7Z','#b7db32','#415819');
    for(const i of [-1,1]){
      dot(i*18,-18,13,'#405222');dot(i*18,-18,11,'#c0e047');dot(i*18,-18,8,'#fffff2');dot(i*18,-18,5,'#302732');dot(i*18-2,-20,2,'#fff');
    }
    path('M-7 1Q0 9 7 1Q0 13 -7 1Z','#ed8765','#532e2a');
  }
  ctx.restore();
}
const dyes=[null,[.43,.42,.54],[1.38,.64,.86],[.85,1.25,.26]];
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
    ][scene.pose];
    if(ginger && furArea && scene.fur) {
      const clamp=n=>Math.min(1,Math.max(0,n));
      const blend=clamp((sat-24)/58)*clamp((warmth-.1)*6)*clamp((.8-warmth)*8);
      const target=scene.fur===1?[shade-30,shade-21,shade-5]:scene.fur===2?[shade+49,shade+43,shade+31]:[shade*.45,shade*.46,shade*.54];
      for(let k=0;k<3;k++) d[i+k]+=(target[k]-d[i+k])*blend;
    } else if(scene.dye && y>.41 && y<(scene.pose===1?.77:.9) && x>.13 && x<.87 && shade>52 && !(scene.pose===1 && x>.65 && y>.62) && !(ginger && furArea) &&
      Math.max(r,g,b)-Math.min(r,g,b)>22 && !(b>g && g>r && g-r < (b-r)*.55 && b<200) && !(r>g && b>g && r-g>62 && b-g<24)) {
      const palette=dyes[scene.dye];
      for(let k=0;k<3;k++) d[i+k]+=(shade*palette[k]-d[i+k])*.76;
    }
  }
  ctx.putImageData(pixels,0,0);
  if(scene.dye) shoulder(ctx,scene);
}
