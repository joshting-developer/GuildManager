<script setup>
import { computed, ref, watchPostEffect, watch } from 'vue';
import { wardrobe, requirements, catOptions, catStyle } from '../domain/cat-style.js';
import { battleCard } from '../domain/battle-card.js';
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
const options = catOptions(unlocked);
const scenes = portraitScenes(props.member);
const legacyPose = scenes[1]?.grid === 2 ? [0,1,2,0,3][saved?.pose] : saved?.pose;
const pose = ref(saved?.sceneName
  ? Math.max(0, scenes.findIndex(scene => scene.name === (saved.sceneName === '出戰' ? scenes[1]?.name : saved.sceneName)))
  : scenes[legacyPose] && !scenes[legacyPose].outfit ? legacyPose : 0);
const labels = { fur:'毛色', hat:'頭飾', frame:'頭像外框' };
const baseLook = Object.fromEntries(Object.entries(wardrobe).map(([k,list]) => [k,list[0]]));
const look = ref(saved?.portraitLook ? catStyle(props.uid, options, saved.portraitLook) : { ...baseLook });
const original = computed(() => Object.keys(baseLook).every(k => look.value[k] === baseLook[k]));
const themes = {
  cats: { label: '我的職業貓', url: portraitUrl(props.member) },
  shrine: { label: '職業御守', url: shrineUrl },
};
const theme = ref(Object.hasOwn(themes, saved?.theme) ? saved.theme : 'cats');
const long = ref(saved?.long !== false);
const customQuote = ref(typeof saved?.quote === 'string' ? saved.quote.slice(0, 24) : '');
const titles = ref(Array.isArray(saved?.titles)
  ? [...new Set(saved.titles)].filter(n => unlocked.some(t => t.name === n)).slice(0, MAX_CARD_TITLES) : []);
const suggested = unlocked.find(t => t.category !== '隱藏') || unlocked[0];
if (!Array.isArray(saved?.titles) && suggested) titles.value = [suggested.name];
const keys = ref([...new Set([
  ...(Array.isArray(saved?.keys) ? saved.keys : []),
  ...card.metrics.map(m => m.key),
])].filter(k => card.metrics.some(m => m.key === k)).slice(0, 3));
const metrics = computed(() => keys.value.map(k => card.metrics.find(m => m.key === k)));

function toggleTitle(name) {
  if (titles.value.includes(name)) titles.value = titles.value.filter(t => t !== name);
  else if (titles.value.length < MAX_CARD_TITLES) titles.value = [...titles.value, name];
}
function makeMain(name) {
  titles.value = [name, ...titles.value.filter(t => t !== name)].slice(0, MAX_CARD_TITLES);
}
watch([titles, keys, long, customQuote, theme, look, pose], () => {
  message.value = '';
  try {
    localStorage.setItem(key, JSON.stringify({ sceneName: scenes[pose.value].name, portraitLook: look.value, theme: theme.value, quote: customQuote.value, long: long.value, titles: titles.value, keys: keys.value }));
  } catch { message.value = '這台裝置無法保留設定，仍可下載。'; }
}, { deep: true });
const background = ref(null);
const art = new Map();
watch([theme, pose], ([style, index], _, cleanup) => {
  const id = style + index;
  const scene = scenes[index];
  background.value = art.get(id) || null;
  if (background.value) return;
  const image = new Image();
  image.onload = () => {
    const source = style === 'cats' ? sceneTile(image,scene) : image;
    background.value = { ...prepareArt(source,style,props.member), pose:scene.outfit ? -1 : scene.grid === 2 ? scene.index+1 : index };
    art.set(id, background.value);
  };
  image.onerror = () => { message.value = '底圖載入失敗，請切換樣式重試。'; };
  cleanup(() => { image.onload = image.onerror = null; });
  image.src = style === 'cats' ? scene.url : themes[style].url;
}, { immediate: true, flush: 'sync' });
watchPostEffect(() => {
  if (canvas.value && background.value) drawCard(canvas.value, {
    look: original.value ? null : { ...look.value }, image: background.value, theme: theme.value, long: long.value, collected: mainCount,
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
          <p v-if="fromList">數據取自最近 {{ entries.length }} 筆戰績 · 可從個人戰績頁自選範圍。</p>
          <p v-else>數據依個人戰績頁勾選的 {{ entries.length }} 筆資料計算。回到該頁可調整日期和勾選範圍。</p>
          <div class="choices" role="group" aria-label="名片風格">
            <button v-for="(item, id) in themes" :key="id" :aria-pressed="theme === id"
              @click="theme = id">{{ item.label }}</button>
          </div>
          <div v-if="theme === 'cats'" class="closet">
            <template v-for="outfit in [true,false]" :key="String(outfit)">
              <h3 v-if="scenes.some(s => !!s.outfit === outfit)">{{ outfit ? '試穿套裝' : '職業姿勢' }}</h3>
              <div class="choices poses" role="group" :aria-label="outfit ? '試穿套裝' : '職業姿勢'">
                <template v-for="(scene,i) in scenes" :key="scene.name">
                  <button v-if="!!scene.outfit === outfit" :aria-pressed="pose === i" @click="pose = i">
                    <span :style="scene.thumb"></span>{{ scene.name }}
                  </button>
                </template>
              </div>
            </template>
            <p>套裝使用固定姿勢。選擇其他姿勢會換回該姿勢的服裝。</p>
            <div class="choices">
              <button :disabled="original && !pose" @click="pose = 0; look = { ...baseLook }">恢復原貌</button>
              <button @click="pose = Math.floor(Math.random()*scenes.length); look = { ...baseLook, frame: catStyle(uid, options, null, true).frame }">隨機搭配</button>
            </div>
            <div class="outfit">
              <label v-for="(items, slot) in wardrobe" :key="slot">{{ labels[slot] }}
                <select v-model="look[slot]">
                  <option v-for="item in items" :key="item" :value="item" :disabled="!options[slot].includes(item)">
                    {{ item }}{{ options[slot].includes(item) ? '' : ' · ' + (typeof requirements[item] === 'number' ? requirements[item] + ' 個稱號' : requirements[item]) }}
                  </option>
                </select>
              </label>
            </div>
            <small>造型保存在此裝置，切換套裝或姿勢時會保留毛色。</small>
          </div>
          <div class="choices" role="group" aria-label="名片比例">
            <button :aria-pressed="!long" @click="long = false">精簡 4:5</button>
            <button :aria-pressed="long" @click="long = true">完整 9:16</button>

          </div>
          <v-text-field v-model="customQuote" label="名片留言" class="mt-4" density="compact" variant="outlined"
            maxlength="24" counter="24" :placeholder="cardQuote(titles[0])" persistent-placeholder
            hint="留白使用主稱號評語，只保存在此裝置" persistent-hint />
          <p v-if="!long">精簡版展示 1 項單局紀錄。</p>
          <h3>主圖鑑 {{ mainCount }} / 25 · 影片徽章 {{ unlocked.length - mainCount }} / 4</h3>
          <p v-if="member.activity">{{ member.activity.month }} · 請假 {{ member.activity.leaves }} 次 · 分享 {{ member.activity.videos }} 部影片</p>
          <p>自 2026/12/16 起統計，影片徽章另計。已解鎖的隱藏稱號可在下方查看條件。</p>
          <p>已選 {{ titles.length }} / {{ MAX_CARD_TITLES }} · 1 個主稱號、2 個副稱號。<span v-if="titles.length >= MAX_CARD_TITLES">點選已選稱號即可取消。</span></p>
          <div v-for="group in categories" :key="group" class="choices">
            <small style="align-self:center">{{ group }}</small>
            <button v-for="t in unlocked.filter(item => item.category === group)" :key="t.name"
              :aria-pressed="titles.includes(t.name)" :disabled="titles.length >= MAX_CARD_TITLES && !titles.includes(t.name)"
              :data-grade="t.grade" :title="t.rule" @click="toggleTitle(t.name)">{{ titles[0] === t.name ? '★ ' : '' }}{{ t.grade }} · {{ t.name }}</button>
          </div>
          <label v-if="titles.length > 1">主稱號
            <select :value="titles[0]" @change="makeMain($event.target.value)">
              <option v-for="name in titles" :key="name">{{ name }}</option>
            </select>
          </label>
          <details v-if="unlocked.length" :open="unlocked.some(t => t.category === '隱藏')">
            <summary>已獲得的稱號說明</summary>
            <p v-for="t in unlocked" :key="t.name">{{ t.name }} · {{ t.rule }}</p>
          </details>
          <h3>累積戰績與單局紀錄</h3>
          <p v-if="theme === 'cats'">場均達基準亮 8 格，達 125% 滿格。非專長項目採共用刻度。重傷只表示次數。</p>
          <div class="metrics">
            <select v-for="(k,i) in keys" :key="i" v-model="keys[i]" :aria-label="'數據 ' + (i+1)">
              <option v-for="m in card.metrics" :key="m.key" :value="m.key" :disabled="m.key !== k && keys.includes(m.key)">{{ m.label }}</option>
            </select>
          </div>
          <p v-if="!keys.length">目前沒有可用的數值。</p>
        </section>
      </div>
      <footer>
        <small role="status">{{ message || '設定只保存在此裝置' }}</small>
        <v-btn :disabled="!background" color="primary" @click="download">下載 JPG</v-btn>
      </footer>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.poses button {flex:1;min-width:60px;padding:4px;font-size:12px}
.poses span {display:block;aspect-ratio:1;border-radius:6px;margin-bottom:4px}
.outfit {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 10px;margin-bottom:8px}
.outfit select {display:block;width:100%}
.card-editor {display:flex; flex-direction:column; max-height:90dvh; border-radius:18px}
header,footer {display:flex; align-items:center; justify-content:space-between; padding:14px 22px; gap:10px}
header {border-bottom:1px solid #8883}
footer {border-top:1px solid #8883}
h2 {font-size:21px}
h3 {font-size:16px; margin:18px 0 7px}
.studio {display:grid; grid-template-columns:1fr 1fr; min-height:0; overflow:auto; overscroll-behavior:contain}
.preview {display:grid; place-items:center; padding:24px; background:#83999820}
canvas {display:block; width:100%; max-width:min(416px,35vh); box-shadow:0 6px 22px #13282e26; border-radius:5px}
.controls {padding:20px; overflow:auto; min-width:0; max-height:68dvh}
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
  canvas {max-width:280px}
  header,footer {padding:10px 14px}
}
</style>
