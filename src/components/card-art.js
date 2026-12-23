import snow from '../assets/cat-snow.webp';
import closetA from '../assets/cat-closet-a.webp';
import closetB from '../assets/cat-closet-b.webp';
import closetC from '../assets/cat-closet-c.webp';
import battle from '../assets/cat-battle.webp';
import tea from '../assets/cat-tea.webp';
import dragon from '../assets/cat-dragon.webp';
const portraits = import.meta.glob('../assets/card-cats/*.webp', { eager:true, import:'default' });
const jobs = {
  素問:['silk','#ffb6c1'], 龍吟:['sword','#3cb371'], 碎夢:['saber','#add8e6'],
  潮光:['pearl','#00bfff'], 玄機:['bow','#f0e68c'], 九靈:['lantern','#9932cc'],
  鐵衣:['fist','#ff8c00'], 血河:['spear','#8b0000'], 神相:['qin','#4682b4'], 滄瀾:['ocean','#027d89'],
};
const aliases = { 天問:'素問', 破鐵衣:'鐵衣', 御鐵衣:'鐵衣', 神像:'神相' };
function profession(member) {
  const name = member.profession?.trim();
  return jobs[aliases[name] || name] || ['default','#cb5779'];
}
export function portraitUrl(member) {
  return portraits['../assets/card-cats/' + profession(member)[0] + '.webp'];
}

// Recolour only the dyed threads, preserving the gold stitching and fox.
export function prepareArt(image, theme, member) {
  const color = /^#[0-9a-f]{6}$/i.test(member.color) ? member.color : profession(member)[1];
  const rgb = color.slice(1).match(/../g).map(x=>parseInt(x,16));
  const mix = (n, base) => 'rgb(' + rgb.map(v=>Math.round(v*n+base*(1-n))).join(',') + ')';
  if (theme === 'cats') return { art:image, portrait:profession(member)[0], accent:mix(.30,255) };
  const art = document.createElement('canvas');
  art.width = image.width;
  art.height = image.height;
  const c = art.getContext('2d');
  c.drawImage(image,0,0);
  const pixels = c.getImageData(0,0,art.width,art.height);
  const d = pixels.data;
  for (let i=0;i<d.length;i+=4) {
    const r=d[i], g=d[i+1], b=d[i+2];
    if (r<=g || (g-b>20 && g>70)) continue;
    const shade = Math.min(1,r/230), light = Math.min(1,g/225);
    for(let k=0;k<3;k++) d[i+k]=shade*((1-light)*rgb[k]+light*255);
  }
  c.putImageData(pixels,0,0);
  return { art, ink:mix(.29,12), lacquer:mix(.38,25), tint:mix(.15,255) };
}

const tiles = ['bow','fist','lantern','ocean','pearl','qin','saber','silk','spear'];
export function portraitScenes(member) {
  const id = profession(member)[0];
  const scenes = [{ name:'原貌', url:portraitUrl(member), grid:1, index:0 }];
  if (id === 'sword') {
    ['烈焰突襲','花下品茗','踏雪拔劍'].forEach((name,i) =>
      scenes.push({ name, url:dragon, grid:2, index:[0,1,3][i] }));
  } else if (tiles.includes(id)) {
    const index=tiles.indexOf(id);
    const attacks=['凌空追箭','凌空飛踢','幻靈出陣','翻浪斬','乘鯨引潮','飛弦破陣','雙刃夜襲','飛花迴旋','策馬突刺'];
    const stances=['踏雪驗箭','雙拳蓄勢','雙燈結界','鎮海守勢','凝珠入定','抱琴聽雪','雪夜潛行','紅綾比心','回眸望雪'];
    scenes.push({ name:attacks[index], url:battle, grid:3, index },
      { name:'春日小憩', url:tea, grid:3, index },
      { name:stances[index], url:snow, grid:3, index });
  }
  const catalog = [
    [closetA, ['sword','saber','silk']],
    [closetB, ['bow','fist','lantern']],
    [closetC, ['ocean','pearl','qin','spear']],
  ];
  for (const [url, jobs] of catalog) {
    if (!jobs.includes(id)) continue;
    ['赤金戰甲','霜雪狐裘','紫鳳華裳'].forEach((name,col) =>
      scenes.push({ name, url, grid:3, rows:jobs.length, index:jobs.indexOf(id)*3+col, outfit:true }));
  }
  return scenes.map(scene => {
    const {grid,index,rows=grid}=scene;
    const x=index%grid, y=Math.floor(index/grid);
    return { ...scene, thumb: { backgroundImage:'url('+scene.url+')', backgroundSize:grid*100+'% '+rows*100+'%',
      backgroundPosition:grid===1 ? 'center' : (100*x/(grid-1))+'% '+(100*y/(rows-1))+'%' } };
  });
}
export function sceneTile(image, scene) {
  if (scene.grid===1) return image;
  const canvas = document.createElement('canvas');
  canvas.width=canvas.height=416;
  const side=image.width/scene.grid;
  canvas.getContext('2d').drawImage(image,side*(scene.index%scene.grid)+2,
    side*Math.floor(scene.index/scene.grid)+2,side-4,side-4,0,0,416,416);
  return canvas;
}
