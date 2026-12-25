// Local-only preview with fictional members and in-memory video submissions.
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);

const server=await createServer({root,configLoader:'native',server:{host:'127.0.0.1',port:5174,watch:{usePolling:true,interval:700},strictPort:true,open:'/#/members'},plugins:[{name:'local-card-fixtures',configureServer(server){
const videos=new Map([['001',new Set(['a','b','c','d','e'])]]);
server.middlewares.use('/api',async(req,res)=>{
const {pathname,searchParams:q}=new URL(req.url,'http://localhost');
const professions=['血河','素問','龍吟','神相','碎夢','九靈','玄機','鐵衣','潮光','滄瀾'].map((name,i)=>({job_id:i+1,name,colorcode:['#8b0000','#ffb6c1','#3cb371','#4682b4','#add8e6','#9932cc','#f0e68c','#ff8c00','#00bfff','#027d89'][i]}));
const members=professions.map(({name:primaryProfession,job_id},i)=>({uid:String(job_id).padStart(3,'0'),name:['長風','小梨花','青霄','弦月','夜白','紫凝','千羽','山河','小泡芙','潮生'][i],isInGuild:true,previousNames:[],primaryProfessionId:job_id,primaryProfession}));
const i=Math.max(0,members.findIndex(m=>pathname.includes('/'+m.uid+'/')));
const {name,primaryProfession:profession}=members[i], healer=profession==='素問';
const entries=Array.from({length:16},(_,i)=>({recordId:'demo'+(16-i),playerIndex:0,playedAt:'2026-12-'+String(23-Math.floor(i/2)).padStart(2,'0'),type:i%2?'guild_war':'scrimmage',roundNumber:2-i%2,winner:'red',redTeam:'梨花',blueTeam:'對手',player:{player:name,profession,side:'red',kill:healer?0:18+i,assist:52+i,resource:6+i,heal:healer?131000000+i*104000:0,revive:healer?6+i%3:0,killSpring:healer?0:i%4,seriousInjury:healer?i%2:5+i%5,damageTaken:4800000+i*100000,buildingDamage:healer?0:8100000-i*230000,playerDamage:healer?4000:102000000+i*57000,burnBone:i%2}})).filter(e=>(!q.get('startDate')||e.playedAt>=q.get('startDate'))&&(!q.get('endDate')||e.playedAt<=q.get('endDate')));
const event={id:'demo-video',type:'scrimmage',title:'名片體驗（模擬上傳）',dates:[new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei'}).format(Date.now()-86400000)],revision:1};
const json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))};
if(pathname==='/events')return json({events:[event],hasMore:false,total:1});
if(pathname==='/events/demo-video/video-form')return json({event,eventId:event.id,professions,members});
if(pathname==='/events/demo-video/videos'&&req.method==='POST'){
let raw='';for await(const v of req) raw+=v;
let input;
try { input=JSON.parse(raw); } catch { res.statusCode=400;return json({error:'invalid input'}); }
if(input.memberUid){const urls=videos.get(input.memberUid)||new Set();for(const url of [input.firstUrl,input.secondUrl])if(url)urls.add(url);videos.set(input.memberUid,urls)}
return json({video:{...input,eventId:event.id,id:'demo-record',revision:1}});
}
const {earnedTitles,videoBadges,taipeiDay}=await server.ssrLoadModule('/src/domain/battle-card.js');
const count=videos.get(members[i].uid)?.size||0;
const data=q.get('collection')==='true'?{professionColor:professions[i].colorcode,activity:{month:taipeiDay(new Date().toISOString()).slice(0,7),videos:count,leaves:1,attended:3},collection:earnedTitles(entries).filter(t=>t.unlocked).map(t=>t.name).concat(videoBadges.filter(b=>count>=b.count).map(b=>b.name))}:pathname==='/auth/session'?{user:{id:'preview',username:'示範幫眾',role:'member'},csrfToken:'local',expiresAt:new Date(Date.now()+86400000).toISOString()}:pathname==='/platform-settings'?{platform:{name:'劍映梨花♛ · 本機示範',revision:1,icon:null}}:pathname.endsWith('/battle-records')?{entries,member:{name,profession},total:entries.length,professions:[profession]}:{events:[],members,professions};
res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))
})}}]});
await server.listen();server.printUrls()
