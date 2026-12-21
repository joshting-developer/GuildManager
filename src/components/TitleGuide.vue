<script setup>
import { ref, computed } from 'vue';
import { mdiCastle, mdiHeartPulse, mdiShieldHalfFull, mdiFire, mdiSwordCross,
  mdiStarFourPoints, mdiHelpCircleOutline, mdiChevronDown, mdiMedalOutline } from '@mdi/js';
import { achievements } from '../domain/battle-card.js';

const groups = [
  ['拆塔', mdiCastle, '#c2772c'], ['治療救援', mdiHeartPulse, '#179477'],
  ['承傷', mdiShieldHalfFull, '#5282ce'], ['焚骨', mdiFire, '#d36040'],
  ['輸出', mdiSwordCross, '#af5492'], ['通用', mdiStarFourPoints, '#8564ce'],
  ['隱藏', mdiHelpCircleOutline, '#75809a'],
].map(([name, icon, color]) => ({
  name, icon, color, items: achievements.filter(t => t.category === name),
}));
const expanded = ref(true);
const selected = ref('拆塔');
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
      <nav aria-label="稱號分類">
        <button v-for="g in groups" :key="g.name" type="button" :aria-pressed="selected === g.name"
          :style="{ '--mark':g.color }" @click="selected = g.name">
          <v-icon :icon="g.icon" size="21" />{{ g.name }}<small>{{ g.items.length }}</small>
        </button>
      </nav>
      <div class="awards" aria-live="polite" :class="{ secret:selected === '隱藏' }">
        <article v-for="t in current.items" :key="t.name">
          <h4>{{ t.name }}<span v-if="t.playful">自嘲</span></h4>
          <p v-if="selected !== '隱藏'">{{ t.rule }}</p>
        </article>
      </div>
      <p v-if="selected === '隱藏'" class="hint">取得方式保密，所有職業都有機會解鎖。</p>
    </div>
  </section>
</template>
<style scoped>
.guide {margin:0 0 20px; padding:16px 18px; border:1px solid var(--color-border); border-radius:16px; container-type:inline-size}
header,h3,button,h4 {display:flex; align-items:center; gap:8px}
header {justify-content:space-between}
header button,small,p {color:var(--color-text-muted);font-size:13px;font-weight:400}
header button {padding:7px 0 7px 7px;gap:2px}
h3 {font-size:16px}
h3 .v-icon {color:var(--color-primary)}
.up {transform:rotate(180deg)}
nav,.awards {display:grid;gap:8px}
nav {grid-template-columns:repeat(7,1fr);margin:10px 0 14px}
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
  nav {grid-template-columns:repeat(4,1fr)}
  nav button {gap:4px}
}
@container (max-width:480px) {
  nav {grid-template-columns:repeat(4,1fr);gap:5px}
  nav button {flex-direction:column;font-size:13px;padding:7px 0}
  nav small {display:none}
  .awards {gap:10px}
  h3 {gap:4px}
}
</style>
