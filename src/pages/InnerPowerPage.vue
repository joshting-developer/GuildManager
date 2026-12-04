<script setup>
import { computed, reactive, ref } from 'vue';
import { calculateDefense, defenseFields, defenseTraits, defaultDefenseTraits } from '../domain/inner-power.js';

const tab = ref('defense');
const values = reactive(defenseFields.map(() => ''));
const selected = ref([...defaultDefenseTraits]);
const result = computed(() => calculateDefense(values, selected.value));
const format = (value) => value == null ? '—' : value.toLocaleString('zh-TW', { maximumFractionDigits: 2 });
function reset() {
  values.fill('');
  selected.value = [...defaultDefenseTraits];
}
</script>

<template>
  <section class="inner-power" aria-labelledby="inner-power-title">
    <h1 id="inner-power-title" class="text-h5 mb-4">內功計算</h1>
    <v-tabs v-model="tab" color="primary" aria-label="計算類型">
      <v-tab id="inner-attack-tab" value="attack" aria-controls="inner-attack-panel">進攻</v-tab>
      <v-tab id="inner-defense-tab" value="defense" aria-controls="inner-defense-panel">防守</v-tab>
    </v-tabs>
      <div v-show="tab === 'attack'" id="inner-attack-panel" role="tabpanel" aria-labelledby="inner-attack-tab">
        <v-alert class="mt-6" type="info" variant="tonal">進攻計算尚未提供資料, 待補上計算表後開放</v-alert>
      </div>
      <div v-show="tab === 'defense'" id="inner-defense-panel" role="tabpanel" aria-labelledby="inner-defense-tab">
        <div class="defense-layout mt-6">
          <div>
            <div class="d-flex align-center justify-space-between mb-3">
              <h2 class="text-h6">屬性與靈韻</h2>
              <v-btn variant="text" @click="reset">重設</v-btn>
            </div>
            <p class="mb-4">屬性填入數值, 空白以 0 計算；一木周天與靈韻勾選表示有攜帶</p>
            <div class="defense-inputs">
              <div v-for="(label, index) in defenseFields" :key="label" class="defense-input">
                <v-checkbox v-if="label === '一木周天' || label.includes('靈韻')" v-model="values[index]" :label="label" :true-value="1" :false-value="0" density="compact" hide-details />
                <v-text-field v-else v-model="values[index]" :label="label" type="number" min="0" step="any" inputmode="decimal" variant="outlined" density="compact"
                  :error-messages="values[index] !== '' && (!Number.isFinite(Number(values[index])) || Number(values[index]) < 0) ? '請輸入大於或等於 0 的數字' : []" />
                <span class="defense-score" :class="{ 'defense-score--choice': label === '一木周天' || label.includes('靈韻') }">評分 {{ format(result?.scores[index]) }}</span>
              </div>
            </div>
          </div>
          <aside>
            <h2 class="text-h6 mb-3">攜帶特質與內功</h2>
            <v-checkbox v-for="trait in defenseTraits" :key="trait" v-model="selected" :value="trait" :label="trait" density="compact" hide-details />
            <div class="defense-result mt-6" aria-live="polite" aria-atomic="true">
              <h2 class="text-h6">防守總分</h2>
              <p class="text-h4 my-2">{{ format(result?.total) }}</p>
              <p v-if="result">{{ result.rank }}</p>
              <p v-else role="alert">請修正輸入數值</p>
            </div>
            <dl v-if="result" class="defense-coefficients mt-4">
              <div><dt>攻擊係數</dt><dd>{{ format(result.attack) }}</dd></div>
              <div><dt>元素係數</dt><dd>{{ format(result.element) }}</dd></div>
              <div><dt>會心係數</dt><dd>{{ result.critical.toFixed(3) }}</dd></div>
            </dl>
            <p class="mt-4">命中封頂 1000；原表仍依輸入值計分。預設攜帶劍心、不攜帶破戟, 一木周天未計入循環優化收益</p>
            <p class="mt-3">每多帶 1 個 T1 或 T2 內功, 原表建議酌減 400–800 分, 此處不自動扣分</p>
          </aside>
        </div>
        <footer class="mt-6">依 3.1.1 台服防守團內功計算器；月望舒 原創, 音免 台服修訂, 阿娟 協助</footer>
      </div>
  </section>
</template>

<style scoped>
.inner-power { max-width: 1200px; margin-inline: auto; }
.defense-layout { display: grid; grid-template-columns: minmax(0, 2fr) minmax(260px, 1fr); gap: 32px; }
.defense-inputs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 20px; }
.defense-input { min-width: 0; }
.defense-score { display: block; text-align: right; margin: -12px 0 16px; font-variant-numeric: tabular-nums; }
.defense-score--choice { margin-top: 0; }
.defense-result { padding: 20px; background: var(--color-muted-surface); color: var(--color-text); }
.defense-coefficients > div { display: flex; justify-content: space-between; }
.defense-coefficients dd { font-variant-numeric: tabular-nums; }
@media (max-width: 700px) {
  .defense-layout, .defense-inputs { grid-template-columns: minmax(0, 1fr); }
  .defense-layout aside { grid-row: 1; }
}
</style>
