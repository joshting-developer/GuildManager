import { drawFrame } from './cat-portrait.js';
import { cardNumber } from '../domain/battle-card.js';
export { prepareArt } from './card-art.js';
export const MAX_CARD_TITLES = 3;

const medals = {
  銅: { edge:'#e69a69', shine:'#ffdcaf', base:'#512b27', depth:'#2e1922', rank:1 },
  銀: { edge:'#aecced', shine:'#f1fbff', base:'#304969', depth:'#17273e', rank:2 },
  金: { edge:'#f6bc47', shine:'#fff2a8', base:'#674219', depth:'#39200f', rank:3 },
};

export function drawCard(canvas, {member,card,titles,metrics,image,theme,long,quote,collected,look,foot=[],bestMetrics=metrics}) {
  const cat=theme==='cats', h=long?960:675;
  const {art,accent,ink,lacquer,tint}=image;
  canvas.height=h*2;
  const c=canvas.getContext('2d');
  c.setTransform(2,0,0,2,0,0);
  const paper='#fff8e6', navy='#171933', gold='#ffd37e', line='#747797';
  const face=cat?'monospace':'"Songti TC","Noto Serif CJK TC",serif';
  const title=titles[0] || '江湖新秀';
  const extras=titles.slice(1,MAX_CARD_TITLES);
  const rect=(x,y,w,height,color)=>{ c.fillStyle=color;c.fillRect(x,y,w,height); };
  function text(str,x,y,size,width,color=cat?paper:ink,align='center',weight=650){
    c.font=weight+' '+size+'px '+face;c.textAlign=align;c.textBaseline='middle';
    c.fillStyle=color;c.fillText(str,x,y,width);
  }
  function frame(x,y,w,height,edge=paper,fill=navy){
    for(const [d,color] of [[0,edge],[3,fill]]){
      rect(x+6,y+d,w-12,height-2*d,color);
      rect(x+d,y+6,w-2*d,height-12,color);
    }
  }
  const medal = name => medals[card.titles.find(t => t.name === name)?.grade];
  function mainPlate(y, half) {
    const m = medal(title);
    if (!m) {
      frame(270-half,y-33,half*2,66,cat?line:'#edcf87',cat?'#254953':lacquer);
      text(title,270,y,30,half*2-70,paper);
      return;
    }
    const left=270-half, width=2*half;
    const rim=c.createLinearGradient(left,0,left+width,0);
    [m.edge,m.shine,m.edge,m.shine,m.edge].forEach((v,i)=>rim.addColorStop(i/4,v));
    const velvet=c.createLinearGradient(0,y-32,0,y+32);
    velvet.addColorStop(0,m.depth);
    velvet.addColorStop(.5,m.base);
    velvet.addColorStop(1,m.depth);
    frame(left,y-33,width,66,rim,velvet);
    if(m.rank>1){
      c.strokeStyle=m.edge;
      c.lineWidth=1;
      c.strokeRect(left+7,y-26,width-14,52);
    }
    for(const dir of [-1,1]){
      c.save();
      c.translate(270+dir*(half-30),y);
      c.scale(-dir,1);
      c.fillStyle=m.shine;
      if(m.rank===1) {
        c.fill(new Path2D('M0 -9 L7 0 L0 9 L-7 0Z'));
      } else if(m.rank===2) {
        c.fill(new Path2D('M0 -14 Q2 -2 11 0 Q2 2 0 14 Q-2 2 -11 0 Q-2 -2 0 -14'));
        c.fillRect(8,-10,3,3);
        c.fillRect(-11,7,3,3);
      } else {
        c.fill(new Path2D('M-12 -7 L-5 -2 L0 -12 L5 -2 L12 -7 L8 6 H-8Z'));
        c.fillRect(-8,8,16,2);
        c.fillStyle=m.depth;
        c.fill(new Path2D('M0 -4 L3 0 L0 4 L-3 0Z'));
        c.fillStyle=m.shine;
        for(const sign of [-1,1]){
          c.save(); c.scale(1,sign);
          c.fill(new Path2D('M-22 13 V25 H14 L8 21 H-17Z'));
          c.restore();
        }
      }
      c.restore();
    }
    text(title,270,y,cat?32:29,width-96,m.shine);
  }
  function totals(y){
    if(!metrics.length) return;
    metrics.forEach((m,i)=>{
      const x=270+(i-(metrics.length-1)/2)*154;
      if(i)rect(x-77,y+10,1,64,lacquer);
      text(m.label,x,y+20,18,136);
      text(cardNumber(m.total),x,y+57,30,134,lacquer);
    });
  }
  function records(y) {
    if (!bestMetrics.length) return;
    const tone=cat?accent:lacquer;
    text('所選戰績 · 單局最佳',270,y,19,202,tone);
    for (const x of [57,382]) rect(x,y,101,1,cat?line:tone);
    bestMetrics.forEach((m,i)=>{
      const at=y+42+37*i;
      text(m.lower ? '最少重傷' : m.label,52,at,19,132,cat?paper:ink,'left');
      text(m.bestAt,277,at,16,174,tone);
      text(cardNumber(m.peak),488,at,21,115,cat?gold:lacquer,'right');
    });

  }
  const twoLines=foot.length>1;
  function footer(y,color) {
    foot.forEach((line,i)=>text(line,270,y+i*21,16,464,color));
  }
  if(cat){
    rect(0,0,540,h,'#0e1027');
    frame(9,9,522,h-18,paper);
    frame(16,16,508,h-32,line);
    frame(32,32,207,207,accent);
    c.drawImage(art,38,38,195,195);
    if (look?.frame) {
      c.save(); c.translate(23.5,23.5); drawFrame(c,look.frame); c.restore();
    }
    text('劍映梨花 ♛',266,67,25,225,paper,'left');
    text(member.name,264,129,49,229,paper,'left');
    frame(261,166,122,46,accent);
    text(member.profession || '江湖客',322,190,22,103,accent);
    mainPlate(286,236);
    extras.forEach((t,i)=>{
      const x=270+(i-(extras.length-1)/2)*239;
      frame(x-113,333,226,44,medal(t)?.edge || line);
      text(t,x,355,20,206);
    });
    const offset=extras.length?0:-26;
    frame(34,391+offset,472,(long?140:132)-offset,line,'#202445');
    const bars=['#ff819a','#72dfba','#ffcd73'];
    metrics.forEach((m,i)=>{
      const y=(long?461:457)+offset/2+(i-(metrics.length-1)/2)*39;
      text(m.label,52,y,19,128,paper,'left');
      text(cardNumber(m.total),284,y,22,99,gold,'right');
      for (let j=0; j<10; j++) {
        const x=307+j*18.1;
        rect(x,y-8,15,16,'#444a68');
        rect(x,y-8,15*Math.max(0,Math.min(1,m.ratio*10-j)),16,bars[i]);
      }
    });
    if(!metrics.length)text(member.name + ' · ' + (member.profession || '江湖客'),270,454,21,400);
    if(long){
      records(574);
      text('已收集 '+collected+' 個稱號',270,766,18,425,accent);
    }
    frame(34,h-123,472,61,paper);
    text('「'+quote+'」',262,h-94,21,403);
    text('▼',479,h-92,15,18,gold);
    footer(h-(twoLines?50:41),accent);
    return;
  }

  rect(0,0,540,h,ink);
  // Stretch the quiet fabric between the bow and the lower embroidered edge.
  const panel=long?579:twoLines?487:507;
  c.drawImage(art,0,0,624,176,0,0,540,152);
  c.drawImage(art,0,176,624,201,0,152,540,panel-152-215);
  c.drawImage(art,0,377,624,249,0,panel-215,540,215);
  text('劍 映 梨 花 ♛',270,119,20,220,lacquer);
  text(member.name,270,174,51,295);
  text('❖  '+(member.profession||'江湖客')+'  ❖',270,219,20,191,lacquer);
  const center=long?298:284;
  const half=Math.min(185,Math.max(129,Array.from(title).length*16+46));
  // Sewn nameplate and two smaller horizontal charms.
  mainPlate(center,half);
  const sub=long?361:354;
  extras.forEach((name,i)=>{
    const x=long?270+(i-(extras.length-1)/2)*186:278;
    const y=sub+(long?0:i*53);
    frame(x-87,y-21,174,42,medal(name)?.edge || lacquer,paper);
    text(name,x,y,19,162,ink);
  });
  frame(412,panel-110,65,65,'#ad3e31',paper);
  text('劍映',444,panel-90,22,53,'#ad3e31');
  text('梨花',444,panel-64,22,53,'#ad3e31');
  if(long) {
    text('已收集 '+collected+' 個稱號',285,extras.length?451:422,18,194,lacquer);
    text('✧    ❖    ✧',285,extras.length?490:464,17,144,lacquer);
  }
  rect(0,panel,540,h-panel,tint);
  rect(0,panel,540,48,lacquer);
  text('「'+quote+'」',270,panel+24,21,478,paper);
  totals(panel+(long?73:52));
  if(long) records(panel+(twoLines?175:201));
  footer(h-(long?twoLines?57:31:twoLines?43:21),ink);
}
