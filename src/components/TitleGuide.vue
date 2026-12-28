<script setup>
import { ref, computed } from 'vue';
import { mdiCastle, mdiShieldHalfFull, mdiFire, mdiStarFourPoints, mdiHelpCircleOutline,
  mdiChevronDown, mdiMedalOutline, mdiVideo } from '@mdi/js';
import { achievements, benchmarks, cardNumber, videoBadges, seasonStart } from '../domain/battle-card.js';
import { BATTLE_METRICS } from '../domain/battle-statistics.js';

const groups = [
  ['銅牌', mdiCastle, '#c2772c'], ['銀牌', mdiShieldHalfFull, '#5282ce'],
  ['金牌', mdiFire, '#d36040'], ['出勤紀錄', mdiStarFourPoints, '#8564ce'],
  ['隱藏', mdiHelpCircleOutline, '#75809a'], ['影片徽章', mdiVideo, '#179477'],
].map(([name, icon, color]) => ({
  name, icon, color, items: [...achievements, ...videoBadges].filter(t => t.category === name),
}));
const job = ref('潮光');
const medals = ['銅','銀','金'];
function routeLabel(key) {
  if (key === 'totalKills') return '擊敗（含清泉）';
  if (key === 'revive') return job.value === '潮光' ? '施放清泉' : '化羽';
  return BATTLE_METRICS.find(m => m[1] === key)?.[0] ?? key;
}
const expanded = ref(true);
const selected = ref('銅牌');
const current = computed(() => groups.find(g => g.name === selected.value));
</script>

<template>
  <section class="guide" aria-labelledby="guide-title">
    <header>
      <h3 id="guide-title"><v-icon :icon="mdiMedalOutline" size="21" />稱號圖鑑 <small>{{ achievements.length }} 個稱號</small></h3>
      <button type="button" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? '收合' : '展開' }} <v-icon :icon="mdiChevronDown" :class="{ up: expanded }" size="16" />
      </button>
    </header>
    <div v-show="expanded">
      <p>25 個稱號與 4 個影片徽章皆從 {{ seasonStart.replaceAll('-', '/') }} 起統計。影片分享部數按月計算。</p>
      <details>
        <summary>我的職業怎麼拿牌？</summary>
        <label>出戰職業
          <select v-model="job">
            <option v-for="name in Object.keys(benchmarks)" :key="name">{{ name }}</option>
          </select>
        </label>
        <p>每局達成任一項即可。拿銀牌也累積銅牌，拿金牌則銅、銀、金各累積 1 局。</p>
        <div class="targets" aria-live="polite">
          <section v-for="(medal,i) in medals" :key="medal">
            <h4><b :data-grade="medal">{{ medal }}牌</b>{{ 80+i*10 }} 分</h4>
            <div v-for="(limits,key,index) in benchmarks[job]" :key="key" class="target">
              <span><small v-if="index">或 </small>{{ routeLabel(key) }}</span>
              <strong>{{ cardNumber(limits[i]) }}{{ limits[i] < 10000 ? ' 次' : '' }}</strong>
            </div>
          </section>
        </div>
        <p>同一局達成多項條件，每個等級最多累積 1 局。</p>
      </details>
      <nav aria-label="稱號分類">
        <button v-for="g in groups" :key="g.name" type="button" :aria-pressed="selected === g.name"
          :style="{ '--mark':g.color }" @click="selected = g.name">
          <v-icon :icon="g.icon" size="21" />{{ g.name }}<small>（{{ g.items.length }}）</small>
        </button>
      </nav>
      <p v-if="selected === '出勤紀錄'" class="hint">同一天打兩局，出戰算 2 局，拿牌天數只算 1 天。天數可以不連續。</p>
      <div class="awards" aria-live="polite" :class="{ secret:selected === '隱藏' }">
        <article v-for="t in current.items" :key="t.name">
          <h4><b :data-grade="t.grade">{{ t.grade }}</b>{{ t.name }}</h4>
          <p v-if="selected !== '隱藏'">{{ t.rule }}</p>
        </article>
      </div>
      <p v-if="selected === '隱藏'" class="hint">解鎖後可在個人名片查看取得條件。</p>
    </div>
  </section>
</template>
<style scoped>
details label {display:flex;align-items:center;gap:12px;margin-top:10px;font-size:14px}
details select {appearance:auto;border:1px solid var(--color-border);border-radius:8px;padding:6px 12px;min-width:125px;background:rgb(var(--v-theme-surface));color:inherit}
.targets {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:10px 0}
.targets section {border:1px solid var(--color-border);border-radius:12px;padding:12px;font-size:14px}
.targets h4 {margin-bottom:7px}
.targets b {border-radius:7px}
.target {display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;line-height:1.9}
.target strong {font-variant-numeric:tabular-nums}
@container (max-width:760px) {.targets {grid-template-columns:1fr}}
details {margin-top:8px;line-height:1.75}
summary {cursor:pointer}
[data-grade] {border-radius:50%;padding:3px 6px;background:#e6b48c;color:#48290e;font-size:13px}
[data-grade="銀"] {background:#d8e0ee;color:#293649}
[data-grade="金"] {background:#ffdf80;color:#503900}
.guide {margin:0 0 20px; padding:16px 18px; border:1px solid var(--color-border); border-radius:16px; container-type:inline-size}
header,h3,button,h4 {display:flex; align-items:center; gap:8px}
header {justify-content:space-between}
header button,small,p {color:var(--color-text-muted);font-size:13px;font-weight:400}
header button {padding:7px 0 7px 7px;gap:2px}
h3 {font-size:16px}
h3 .v-icon {color:var(--color-primary)}
.up {transform:rotate(180deg)}
nav,.awards {display:grid;gap:8px}
nav {grid-template-columns:repeat(6,1fr);margin:10px 0 14px}
nav button {justify-content:center; padding:12px 4px; font-size:14px; font-weight:600; border-radius:10px; background:var(--color-muted-surface); border:1px solid transparent}
nav .v-icon {color:var(--mark)}
nav button:is(:hover,[aria-pressed=true]) {border-color:var(--mark);background:color-mix(in srgb,var(--mark) 10%,transparent)}
.awards {grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr)); gap:14px}
article {padding-left:14px;border-left:2px solid var(--color-border)}
h4 {font-size:15px}
h4 span {background:var(--color-muted-surface); color:var(--color-text-secondary);font-size:12px;font-weight:500;padding:1px 7px;border-radius:6px}
p {line-height:1.6;margin:4px 0 0}
.secret {grid-template-columns:repeat(auto-fit,minmax(120px,1fr))}
.hint {margin-top:10px}
@container (max-width:810px) {
  nav {grid-template-columns:repeat(3,1fr)}
  nav button {gap:4px}
}
@container (max-width:480px) {
  nav {grid-template-columns:repeat(3,1fr);gap:5px}
  nav button {flex-direction:column;font-size:13px;padding:7px 0}
  nav small {display:none}
  .awards {gap:10px}
  h3 {gap:4px}
}
</style>
