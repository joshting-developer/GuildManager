import { cardNumber } from '../domain/battle-card.js';
export { prepareArt } from './card-art.js';
export const MAX_CARD_TITLES = 3;

export function drawCard(canvas, {member,card,titles,metrics,image,theme,long,quote,collected}) {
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
  function totals(y){
    if(!metrics.length) return text('尚無已關聯的戰績',270,y+43,21,400);
    metrics.forEach((m,i)=>{
      const x=270+(i-(metrics.length-1)/2)*154;
      if(i)rect(x-77,y+10,1,64,lacquer);
      text(m.label,x,y+20,18,136);
      text(cardNumber(m.total),x,y+57,30,134,lacquer);
    });
  }
  function records(y) {
    const tone=cat?accent:lacquer;
    text('單 局 紀 錄',270,y,19,180,tone);
    for (const x of [57,348]) rect(x,y,135,1,cat?line:tone);
    metrics.forEach((m,i)=>{
      const at=y+42+37*i;
      text(m.label,58,at,20,172,cat?paper:ink,'left');
      const value=(m.improved?cardNumber(m.previous)+' → ':'')+cardNumber(m.peak);
      text(value,482,at,22,240,cat?gold:lacquer,'right');
    });
    if(!metrics.length) text('尚無單局紀錄',270,y+77,19,390,tone);
  }
  const period=card.period ? card.battleCount+' 局  ·  '+card.period : '尚無已關聯的戰績';
  if(cat){
    rect(0,0,540,h,'#0e1027');
    frame(9,9,522,h-18,paper);
    frame(16,16,508,h-32,line);
    frame(32,32,207,207,accent);
    c.drawImage(art,38,38,195,195);
    text('劍映梨花 ♛',266,67,25,225,paper,'left');
    text(member.name,264,129,49,229,paper,'left');
    text('♥ ♥ ♥',490,190,22,94,'#ff859b','right');
    frame(261,166,122,46,accent);
    text(member.profession || '江湖客',322,190,22,103,accent);
    frame(34,253,472,66,gold,'#254953');
    text(title,270,287,32,354);
    for(const x of [72,468])text('✦',x,287,23,28,gold);
    extras.forEach((t,i)=>{
      const x=270+(i-(extras.length-1)/2)*239;
      frame(x-113,333,226,44,line);
      text(t,x,355,20,206);
    });
    const offset=extras.length?0:-26;
    frame(34,391+offset,472,(long?140:132)-offset,line,'#202445');
    const bars=['#ff819a','#72dfba','#ffcd73'];
    metrics.forEach((m,i)=>{
      const y=(long?461:457)+offset/2+(i-(metrics.length-1)/2)*39;
      text(m.label,52,y,19,128,paper,'left');
      text(cardNumber(m.total),284,y,22,99,gold,'right');
      // Compare the share of battles with a positive contribution, never unlike units.
      const n=10;
      for(let j=0;j<n;j++)rect(307+j*181/n,y-8,181/n-3,16,j<Math.round(n*m.recorded/card.battleCount)?bars[i]:'#444a68');
    });
    if(!metrics.length)text('尚無已關聯的戰績',270,454,21,400);
    text('累積戰績  ·  色格顯示數值大於 0 的局數占比',270,long?553:539,15,454,accent);
    if(long){
      records(598);
      text('已收集 '+collected+' 個稱號',270,766,18,425,accent);
    }
    frame(34,h-123,472,61,paper);
    text('「'+quote+'」',262,h-94,21,403);
    text('▼',479,h-92,15,18,gold);
    text(period,270,h-41,15,464,accent);
    return;
  }

  rect(0,0,540,h,ink);
  // Stretch the quiet fabric between the bow and the lower embroidered edge.
  const panel=long?579:507;
  c.drawImage(art,0,0,624,176,0,0,540,152);
  c.drawImage(art,0,176,624,201,0,152,540,panel-152-215);
  c.drawImage(art,0,377,624,249,0,panel-215,540,215);
  text('劍 映 梨 花 ♛',270,119,20,220,lacquer);
  text(member.name,270,174,51,295);
  text('❖  '+(member.profession||'江湖客')+'  ❖',270,219,20,191,lacquer);
  const center=long?298:284;
  const half=Math.min(185,Math.max(129,Array.from(title).length*16+46));
  // Sewn nameplate and two smaller horizontal charms.
  frame(270-half,center-34,2*half,68,'#b18a44',lacquer);
  frame(276-half,center-28,2*half-12,56,'#edcf87',lacquer);
  for(const x of [296-half,244+half])text('✦',x,center,17,17,gold);
  text(title,270,center,29,half*2-70,paper);
  const sub=long?361:354;
  extras.forEach((name,i)=>{
    const x=long?270+(i-(extras.length-1)/2)*186:278;
    const y=sub+(long?0:i*53);
    frame(x-87,y-21,174,42,lacquer,paper);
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
  if(long) records(panel+201);
  text(period,270,h-(long?31:21),16,465,ink);
}
