<script setup>
import { computed, ref, watchPostEffect, watch } from 'vue';
import { wardrobeFor, portraitScene, tintCat, addCharm } from './cat-wardrobe.js';
import { drawFrame, loadFrames } from './cat-portrait.js';
import { frameOptions } from '../domain/cat-style.js';
import { battleCard, seasonStart } from '../domain/battle-card.js';
import { BATTLE_METRICS } from '../domain/battle-statistics.js';
import { cardQuote } from '../domain/card-quotes.js';
import shrineUrl from '../assets/card-shrine.webp';
import { portraitUrl, portraitScenes, sceneTile } from './card-art.js';
import { prepareArt, drawCard, MAX_CARD_TITLES } from './draw-battle-card.js';

const props = defineProps({ entries: Array, member: Object, uid: String, fromList: Boolean, collection: Array, refreshing: Boolean, refreshError: String });
const emit = defineEmits(['close', 'refresh']);
const canvas = ref(null);
const card = battleCard(props.entries, props.collection);
const unlocked = card.titles.filter(t => t.unlocked);
const mainCount = unlocked.filter(t => t.category !== '影片徽章').length;
const categories = [...new Set(unlocked.map(t => t.category))];
const key = 'battle-card:v1:' + props.uid;
const message = ref('');
let saved;
try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Private browsing */ }
const frames = frameOptions(unlocked);
const frameReady = ref(false);
loadFrames().then(() => { frameReady.value=true; }).catch(() => {message.value='外框載入失敗，請重新整理';});
const group = ref(categories[0]);
const tab = ref('造型');

const canShowAttendance = Number.isFinite(props.member.activity?.attended) && Number.isFinite(props.member.activity?.leaves);
const look = ref({ frame: frames.find(f => f.available && f.name === (saved?.portraitLook?.frame === '金玉' ? '秋日楓葉' : saved?.portraitLook?.frame))?.name || '原框' });
function paintPortrait(el, source) {
  if (!el || !source || el.painted === source.art) return;
  el.painted = source.art;
  el.getContext('2d').drawImage(source.art,0,0,el.width,el.height);
}
function paintFrame(el, name, ready) {
  if(!ready) return;
  if (!el || el.dataset.frame === name) return;
  el.dataset.frame = name;
  drawFrame(el.getContext('2d'), name);
}
const scenes = portraitScenes(props.member);
const legacyPose = scenes[1]?.grid === 2 ? [0,1,2,0,3][saved?.pose] : saved?.pose;
const pose = ref(saved?.sceneName
  ? Math.max(0, scenes.findIndex(scene => scene.name === (saved.sceneName === '出戰' ? scenes[1]?.name : saved.sceneName)))
  : scenes[legacyPose] && !scenes[legacyPose].outfit ? legacyPose : 0);
const profession = props.member.profession?.trim();
const job = ({'御鐵衣':'鐵衣','神像':'神相','天問':'素問','破鐵衣':'鐵衣'})[profession] || profession;
const wardrobe = wardrobeFor(job);
const layered = !!wardrobe;
const outfit = ref(Object.fromEntries(Object.entries(wardrobe || {}).map(([key,items]) =>
  [key, saved?.outfitJob === props.member.profession && items[saved?.outfit?.[key]] && Number.isInteger(saved.outfit[key]) ? saved.outfit[key] : 0])));
const scene = computed(() => layered ? portraitScene(outfit.value,job) : scenes[pose.value]);
function resetLook() {
  pose.value = 0;
  look.value.frame = '原框';
  for(const slot of Object.keys(wardrobe || {})) outfit.value[slot] = 0;
}
const themes = {
  cats: { label: '我的職業貓', url: portraitUrl(props.member) },
  shrine: { label: '職業御守', url: shrineUrl },
};
const theme = ref(Object.hasOwn(themes, saved?.theme) ? saved.theme : 'cats');
const long = ref(saved?.long !== false);
const customQuote = ref(typeof saved?.quote === 'string' ? saved.quote.slice(0, 24) : '');
const hasSelection = saved?.titleSeason === seasonStart && Array.isArray(saved.titles);
const titles = ref(hasSelection
  ? [...new Set(saved.titles)].filter(n => unlocked.some(t => t.name === n)).slice(0, MAX_CARD_TITLES) : []);
const suggested = unlocked.find(t => t.category !== '隱藏') || unlocked[0];
if (!hasSelection && suggested) titles.value = [suggested.name];
const byKey = new Map(card.metrics.map(m => [m.key,m]));
function slots(savedKeys) {
  const source = Array.isArray(savedKeys) ? savedKeys : [...byKey.keys()];
  return Array.from({length:3}, (_,i) => byKey.has(source[i]) ? source[i] : '');
}
const keys = ref(slots(saved?.keys));
const bestKeys = ref(slots(saved?.bestKeys ?? saved?.keys));
const metrics = computed(() => keys.value.map(k => byKey.get(k)).filter(Boolean));
const bestMetrics = computed(() => bestKeys.value.map(k => byKey.get(k)).filter(Boolean));
const activity = props.member.activity;
const footerOptions = {
  count: '出戰 ' + card.battleCount + ' 局',
  ...(card.period ? {period:'戰績日期 ' + card.period} : {}),
  ...(canShowAttendance ? {attended:'出席 ' + activity.attended + ' 次', leaves:'請假 ' + activity.leaves + ' 次'} : {}),
  ...(Number.isFinite(activity?.videos) ? {videos:'分享影片 ' + activity.videos + ' 部'} : {}),
};
const footKeys = ref(Array.from({length:3}, (_,i) => Object.hasOwn(footerOptions,saved?.footKeys?.[i]) ? saved.footKeys[i] : ''));
const foot = computed(() => {
  const chosen = footKeys.value.filter(Boolean);
  const monthly = chosen.some(k => ['attended','leaves','videos'].includes(k));
  return [chosen.filter(k=>['count','period'].includes(k)).map(k=>footerOptions[k]).join(' · '),
    monthly ? activity.month + '  ' + chosen.filter(k=>!['count','period'].includes(k)).map(k=>footerOptions[k]).join(' · ') : ''].filter(Boolean);
});
const selectors = computed(() => [
  {label:'累積戰績',values:keys.value},
  ...(long.value ? [{label:'單局紀錄',values:bestKeys.value}] : []),
]);

function randomize() {
  if (layered) {
    for (const [slot,items] of Object.entries(wardrobe || {})) outfit.value[slot] = Math.floor(Math.random()*items.length);
  } else pose.value = Math.floor(Math.random()*scenes.length);
  const available = frames.filter(f => f.available);
  look.value.frame = available[Math.floor(Math.random()*available.length)].name;
}
function toggleTitle(name) {
  if (titles.value.includes(name)) titles.value = titles.value.filter(t => t !== name);
  else if (titles.value.length < MAX_CARD_TITLES) titles.value = [...titles.value, name];
}
function makeMain(name) {
  titles.value = [name, ...titles.value.filter(t => t !== name)].slice(0, MAX_CARD_TITLES);
}
watch([titles, keys, bestKeys, footKeys, long, customQuote, theme, look, pose, outfit], () => {
  message.value = '';
  try {
    localStorage.setItem(key, JSON.stringify({ outfitJob: props.member.profession, outfit: outfit.value, sceneName: scenes[pose.value].name, portraitLook: look.value, theme: theme.value, quote: customQuote.value, long: long.value, titleSeason: seasonStart, titles: titles.value, keys: keys.value, bestKeys: bestKeys.value, footKeys: footKeys.value }));
  } catch { message.value = '這台裝置無法保留設定，仍可下載。'; }
}, { deep: true });
const background = ref(null);
const art = new Map();
watch([theme, scene], ([style, scene], _, cleanup) => {
  const id = style === 'cats' ? [scene.url,scene.index,scene.fur,scene.hat,scene.dye].join(':') : style;
  background.value = art.get(id) || null;
  if (background.value) return;
  const image = new Image();
  let stale=false;
  image.onload = async () => {
    const source = style === 'cats' ? sceneTile(image,scene) : image;
    if (style === 'cats' && layered) {
      tintCat(source,scene);
      try { await addCharm(source,scene); }
      catch { if(!stale) message.value='頭飾載入失敗，請重新選擇'; return; }
      if(stale) return;
    }
    if (art.size >= 6) art.delete(art.keys().next().value);
    background.value = prepareArt(source,style,props.member);
    art.set(id, background.value);
  };
  image.onerror = () => { message.value = '底圖載入失敗，請切換樣式重試。'; };
  cleanup(() => { stale=true; image.onload = image.onerror = null; });
  image.src = style === 'cats' ? scene.url : themes[style].url;
}, { immediate: true, flush: 'sync' });
watchPostEffect(() => {
  if (canvas.value && background.value) drawCard(canvas.value, {
    look: frameReady.value ? look.value : null, foot: foot.value, bestMetrics: bestMetrics.value, image: background.value, theme: theme.value, long: long.value, collected: mainCount,
    quote: customQuote.value.trim() || cardQuote(titles.value[0]),
    member: props.member, card, titles: titles.value, metrics: metrics.value,
  });
});
function download() {
  canvas.value.toBlob(blob => {
    if (!blob) { message.value = '圖片產生失敗，請重試。'; return; }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = props.member.name + '-戰績名片.jpg';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }, 'image/jpeg', .95);
}
</script>

<template>
  <v-dialog :model-value="true" max-width="920" aria-labelledby="card-title" @update:model-value="emit('close')">
    <v-card class="card-editor">
      <header>
        <h2 id="card-title">戰績名片</h2>
        <v-btn v-if="fromList" variant="tonal" size="small" color="primary" :loading="refreshing" @click="emit('refresh')">更新戰績</v-btn>
        <v-btn variant="text" @click="emit('close')">關閉</v-btn>
      </header>
      <v-alert v-if="refreshError" density="compact" type="error" variant="tonal">{{ refreshError }}</v-alert>
      <div class="studio">
        <div class="preview">
          <canvas ref="canvas" width="1080" height="1350" :aria-label="member.name + ' 的戰績名片'" role="img" />
        </div>
        <section class="controls">
          <nav class="choices tabs" aria-label="名片編輯">
            <button v-for="name in ['造型','稱號','戰績']" :key="name" :aria-pressed="tab === name" @click="tab = name">
              {{ name }}{{ name === '稱號' ? ' ' + titles.length + '/3' : '' }}
            </button>
          </nav>
          <div v-if="tab === '造型'">
          <div class="choices" role="group" aria-label="名片風格">
            <button v-for="(item, id) in themes" :key="id" :aria-pressed="theme === id"
              @click="theme = id">{{ item.label }}</button>
          </div>
          <div v-if="theme === 'cats'" class="closet">
            <template v-if="layered">
              <h3>{{ member.profession }}造型</h3>
              <div class="dressing">
                <canvas width="416" height="416" aria-label="職業貓預覽" :ref="el => paintPortrait(el,background)" />
                <div>
                  <div v-for="(items,slot) in wardrobe" :key="slot" class="choices" role="group" :aria-label="slot">
                    <small>{{ slot }}</small>
                    <button v-for="(name,i) in items" :key="name" :aria-pressed="outfit[slot]===i" @click="outfit[slot]=i">{{ name }}</button>
                  </div>
                </div>
              </div>
            </template>
            <template v-else>
            <h3>完整造型 <small>{{ scenes[pose].name }}</small></h3>
            <div class="choices poses" role="group" aria-label="完整造型">
              <button v-for="(scene,i) in scenes" :key="scene.name" :aria-pressed="pose === i" @click="pose = i">
                <span :style="scene.thumb"></span>{{ scene.name }}
              </button>
            </div>
            </template>
            <h3>成就外框 <small>已收集 {{ mainCount }} 個稱號</small></h3>
            <div class="choices borders" role="group" aria-label="成就外框">
              <button v-for="f in frames" :key="f.name" :aria-pressed="look.frame === f.name"
                :disabled="!f.available" @click="look.frame = f.name">
                <span class="sample"><canvas v-if="layered" class="mini" width="100" height="100" :ref="el => paintPortrait(el,background)" aria-hidden="true" />
                  <i v-else :style="scenes[pose].thumb"></i>
                  <canvas width="224" height="224" :ref="el => paintFrame(el,f.name,frameReady)" aria-hidden="true" />
                </span>
                {{ f.name }}<small>{{ f.available ? (look.frame === f.name ? '使用中' : '已解鎖') : f.hint }}</small>
              </button>
            </div>
            <div class="choices">
              <button @click="resetLook">恢復原貌</button>
              <button @click="randomize">隨機搭配</button>
            </div>
          </div>
          <div class="choices" role="group" aria-label="名片比例">
            <button :aria-pressed="!long" @click="long = false">精簡 4:5</button>
            <button :aria-pressed="long" @click="long = true">完整 9:16</button>

          </div>
          <v-text-field v-model="customQuote" label="名片留言" class="mt-4" density="compact" variant="outlined"
            maxlength="24" counter="24" :placeholder="cardQuote(titles[0])" persistent-placeholder
            hint="留白使用主稱號評語，只保存在此裝置" persistent-hint />
          </div>
          <div v-else-if="tab === '稱號'">
            <h3>名片稱號 <small>已選 {{ titles.length }} / 3</small></h3>
            <div class="slots">
              <div v-for="(label,i) in ['主稱號','副稱號 1','副稱號 2']" :key="label">
                <strong>{{ label }}</strong>
                <span :class="{ empty: !titles[i] }">{{ titles[i] || '從下方收藏選擇' }}</span>
                <button v-if="i && titles[i]" class="promote" @click="makeMain(titles[i])">設為主稱號</button>
                <button v-if="titles[i]" class="remove" :aria-label="'移除' + titles[i]" @click="toggleTitle(titles[i])">×</button>
              </div>
            </div>
            <h3>我的收藏 <small>稱號 {{ mainCount }}/25 · 影片 {{ unlocked.length-mainCount }}/4</small></h3>
            <p v-if="!unlocked.length">尚未解鎖稱號，名片會顯示「江湖新秀」。</p>
            <div class="choices filters" role="group" aria-label="收藏分類">
              <button v-for="g in categories" :key="g" :aria-pressed="group === g" @click="group=g">{{ g }}</button>
            </div>
            <p v-if="titles.length === MAX_CARD_TITLES">已選滿，可先移除一個再替換。</p>
            <div class="choices library">
              <button v-for="t in unlocked.filter(t => t.category === group)" :key="t.name"
                :aria-pressed="titles.includes(t.name)" :disabled="titles.length >= MAX_CARD_TITLES && !titles.includes(t.name)"
                :data-grade="t.grade" @click="toggleTitle(t.name)">
                <span>{{ t.name }}<b>{{ titles.includes(t.name) ? '✓' : '+' }}</b></span>
                <small>{{ t.rule }}</small>
              </button>
            </div>
            <small>稱號與影片徽章皆自 {{ seasonStart.replaceAll('-', '/') }} 起統計。影片徽章按月計算，不計入 25 個稱號。</small>
          </div>
          <div v-else>
          <p>{{ fromList ? '最近' : '已選' }} {{ entries.length }} 筆戰績。完整名片會列出各項單局最佳與局次，重傷取最少次數。</p>
          <section v-for="group in selectors" :key="group.label">
            <h3>{{ group.label }}</h3>
            <div class="metrics">
              <select v-for="(k,i) in group.values" :key="i" v-model="group.values[i]" :aria-label="group.label + (i+1)">
                <option value="">不顯示</option>
                <option v-for="[label,key] in BATTLE_METRICS" :key="key" :value="key"
                  :disabled="!byKey.has(key) || (key !== k && group.values.includes(key))">{{ label }}{{ byKey.has(key) ? '' : '（無資料）' }}</option>
              </select>
            </div>
          </section>
          <p v-if="!long">切換至完整 9:16 可另外選擇單局紀錄。</p>
          <h3>卡片最下方</h3>
          <p>可選最多三項。出席、請假及影片統計按月份顯示。</p>
          <div class="metrics">
            <select v-for="(k,i) in footKeys" :key="i" v-model="footKeys[i]" :aria-label="'頁尾資訊 ' + (i+1)">
              <option value="">不顯示</option>
              <option v-for="(label,key) in footerOptions" :key="key" :value="key" :disabled="key !== k && footKeys.includes(key)">{{ label }}</option>
            </select>
          </div>
          <p v-if="!canShowAttendance">目前沒有可用的出勤統計。</p>
          </div>
        </section>
      </div>
      <footer>
        <small role="status">{{ message || '設定只保存在此裝置' }}</small>
        <v-btn :disabled="!background || (!frameReady && theme === 'cats' && look.frame !== '原框')" color="primary" @click="download">下載 JPG</v-btn>
      </footer>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.controls .tabs {position:sticky;top:0;z-index:1;background:rgb(var(--v-theme-surface));padding:8px 0;margin:0}
.tabs button {flex:1;font-weight:650}
.controls .poses,.controls .borders,.controls .filters,.slots {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
.controls .poses {grid-template-columns:repeat(auto-fit,minmax(80px,1fr))}
.controls :is(.poses,.borders,.filters) button {min-width:0;padding:5px;font-size:13px}
.poses span,.sample {display:block;aspect-ratio:1;border-radius:6px;margin-bottom:4px;position:relative}
.sample {background:#171933;max-width:88px;margin:0 auto 4px}
.sample i {position:absolute;inset:6.5%}
.sample canvas {position:relative;display:block;width:100%}
.sample canvas.mini {position:absolute;inset:6.5%;width:87%}
.dressing>canvas {display:block;width:min(100%,280px);margin:auto;border-radius:12px}
.dressing .choices {align-items:center;gap:4px}
.dressing button {font-size:13px;padding:7px}
.dressing small {min-width:32px}
.borders small,.library small,.attendance small {display:block;margin-top:3px}
h3 small {font-weight:400;font-size:12px;margin-left:6px}
.controls .slots {display:flex;flex-direction:column;gap:6px}
.slots div {display:flex;gap:8px;align-items:center;min-height:46px;padding:5px 9px;border-radius:10px;background:rgba(var(--v-theme-primary),.06);font-size:13px;flex-wrap:wrap}
.slots div:first-child {background:#cda04417;box-shadow:inset 0 0 0 1px #cda04488}
.slots strong {font-size:12px;min-width:50px}
.slots span {flex:1;min-width:76px;font-weight:600}
.slots .empty {opacity:.65;font-weight:400}
.slots .promote {color:rgb(var(--v-theme-primary));font-size:12px;padding:6px 2px}
.slots .remove {width:30px;height:32px;font-size:20px}
.library {margin-bottom:12px}
.library button {width:100%;text-align:left}
.library span {display:flex;justify-content:space-between;font-weight:600}
.attendance input {accent-color:rgb(var(--v-theme-primary))}
.card-editor {display:flex; flex-direction:column; max-height:90dvh; border-radius:18px}
header,footer {display:flex; align-items:center; justify-content:space-between; padding:14px 22px; gap:10px}
header {border-bottom:1px solid #8883}
footer {border-top:1px solid #8883}
h2 {font-size:21px}
h3 {font-size:16px; margin:18px 0 7px}
.studio {display:grid; grid-template-columns:1fr 1fr; min-height:0; overflow:auto; overscroll-behavior:contain}
.preview {display:grid; place-items:center; padding:24px; background:#83999820}
 .preview canvas {display:block; width:100%; max-width:min(416px,35vh); box-shadow:0 6px 22px #13282e26; border-radius:5px}
.controls {padding:0 20px 20px; overflow:auto; min-width:0; max-height:68dvh}
p, details, label {font-size:14px; line-height:1.65}
p,small {opacity:.8}
details,label {display:block; margin-top:12px}
summary {cursor:pointer}
.choices,.metrics {display:flex; flex-wrap:wrap; gap:7px; margin-top:8px}
.choices button,select {border:1px solid #8886; border-radius:9px; padding:8px 10px; font-size:14px; color:inherit}
select {appearance:auto; background:rgb(var(--v-theme-surface)); max-width:100%}
.metrics select {flex:1 1 100px; min-width:0}
.choices button[aria-pressed=true] {border-color:currentColor; color:rgb(var(--v-theme-primary)); background:rgba(var(--v-theme-primary),.09)}
[data-grade="銅"] {--metal:#ce8152;--shade:#512b27}
[data-grade="銀"] {--metal:#92b7dc;--shade:#304969}
[data-grade="金"] {--metal:#e5ae36;--shade:#674219}
.choices button[data-grade] {border-left:4px solid var(--metal)}
.choices button[data-grade][aria-pressed=true] {background:var(--shade);color:white;border-color:var(--metal)}
.choices button:disabled {opacity:.45}
@media(max-width:720px) {
  .studio {display:block}
  .preview {padding:14px}
  .controls {max-height:none; padding:16px; overflow:visible}
  .preview canvas {max-width:240px}
  .controls .tabs {top:0}
  .controls .poses {grid-template-columns:repeat(3,minmax(0,1fr))}
  header,footer {padding:10px 14px}
}
</style>
