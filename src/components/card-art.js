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
  if (theme === 'cats') return { art:image, accent:mix(.30,255) };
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
