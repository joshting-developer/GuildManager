<script setup>
import { computed, reactive, ref, watch } from 'vue';
import MemberConfigs from '../components/inner-power/MemberConfigs.vue';
import AttackCalculator from '../components/inner-power/AttackCalculator.vue';
import { defenseKind } from '../components/inner-power/config-kinds.js';
import { VExpansionPanels, VExpansionPanel, VExpansionPanelText } from 'vuetify/components';
import { calculateDefense, defenseFields, defenseTraits, defaultDefenseTraits } from '../domain/inner-power.js';

const props = defineProps({ loggedIn: Boolean });
const emit = defineEmits(['login']);
const tab = ref('defense');
const configBusy = ref(false);
const comparing = ref(false);
watch(() => props.loggedIn, () => { configBusy.value = false; comparing.value = false; });
const values = reactive(defenseFields.map(() => ''));
const selected = ref([...defaultDefenseTraits]);
const result = computed(() => calculateDefense(values, selected.value));
const format = (value) => value == null ? '—' : value.toLocaleString('zh-TW', { maximumFractionDigits: 2 });
function loadConfig(config) {
  values.splice(0, values.length, ...config.values);
  selected.value = [...config.traits];
}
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
        <AttackCalculator :logged-in="props.loggedIn" @login="emit('login')" />
      </div>
      <div v-show="tab === 'defense'" id="inner-defense-panel" role="tabpanel" aria-labelledby="inner-defense-tab">
        <MemberConfigs v-if="props.loggedIn" :kind="defenseKind" :current="{ values, traits: selected }" :valid="!!result" @load="loadConfig" @busy="configBusy = $event" @compare="comparing = $event" />
        <p v-else class="mt-4"><v-btn class="login-features" variant="text" color="primary" @click="emit('login')">登入後可儲存成員配置、比較兩套內功</v-btn></p>
        <div v-show="!comparing">
          <div class="defense-summary mt-4" aria-live="polite" aria-atomic="true">
            <div><span>防守總分</span><strong>{{ format(result?.total) }}</strong><span v-if="result">{{ result.rank }}</span><span v-else role="alert">請修正輸入數值</span></div>
            <v-btn variant="text" :disabled="configBusy" @click="reset">重設</v-btn>
          </div>
          <h2 class="text-h6 mt-5 mb-3">屬性</h2>
          <div class="defense-inputs">
            <div v-for="(label, index) in defenseFields.slice(0, 13)" :key="label" class="defense-input">
              <v-text-field :disabled="configBusy" v-model="values[index]" :label="label" type="number" min="0" step="any" inputmode="decimal" variant="outlined" density="compact" hide-details="auto"
                :error-messages="values[index] !== '' && (!Number.isFinite(Number(values[index])) || Number(values[index]) < 0) ? '請輸入大於或等於 0 的數字' : []" />
              <span class="defense-score">評分 {{ format(result?.scores[index]) }}</span>
            </div>
          </div>
          <v-expansion-panels class="mt-3" variant="accordion" multiple>
            <v-expansion-panel title="一木周天與靈韻">
              <v-expansion-panel-text>
                <div class="defense-choices">
                  <div v-for="(label, offset) in defenseFields.slice(13)" :key="label" class="defense-choice">
                    <v-text-field :disabled="configBusy" v-if="label === '其他靈韻'" v-model="values[offset + 13]" :label="label" type="number" min="0" step="any" inputmode="decimal" variant="outlined" density="compact" hide-details="auto"
                      :error-messages="values[offset + 13] !== '' && (!Number.isFinite(Number(values[offset + 13])) || Number(values[offset + 13]) < 0) ? '請輸入大於或等於 0 的數字' : []" />
                    <v-checkbox :disabled="configBusy" v-else v-model="values[offset + 13]" :label="label" :true-value="1" :false-value="0" density="compact" hide-details />
                    <span>{{ format(result?.scores[offset + 13]) }}</span>
                  </div>
                </div>
              </v-expansion-panel-text>
            </v-expansion-panel>
            <v-expansion-panel title="攜帶特質與內功">
              <v-expansion-panel-text>
                <div class="defense-choices">
                  <v-checkbox :disabled="configBusy" v-for="trait in defenseTraits" :key="trait" v-model="selected" :value="trait" :label="trait" density="compact" hide-details />
                </div>
                <p v-if="result" class="mt-2">攻擊係數 {{ format(result.attack) }} · 元素係數 {{ format(result.element) }} · 會心係數 {{ result.critical.toFixed(3) }}</p>
              </v-expansion-panel-text>
            </v-expansion-panel>
            <v-expansion-panel title="計分說明">
              <v-expansion-panel-text>
                <p>屬性與其他靈韻填入數值, 空白以 0 計算；一木周天與具名靈韻勾選表示有攜帶</p>
                <p class="mt-2">命中封頂 1000；原表仍依輸入值計分。預設攜帶劍心、不攜帶破戟, 一木周天未計入循環優化收益</p>
                <p class="mt-2">每多帶 1 個 T1 或 T2 內功, 原表建議酌減 400–800 分, 此處不自動扣分</p>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>
          <footer class="mt-6">依 3.1.1 台服防守團內功計算器；月望舒 原創, 音免 台服修訂, 阿娟 協助</footer>
        </div>
      </div>
  </section>
</template>

<style scoped>
.inner-power { max-width: 1200px; margin-inline: auto; }
.login-features { max-width: 100%; height: auto; min-height: 36px; padding-block: 8px; }
.login-features :deep(.v-btn__content) { white-space: normal; }
.defense-summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; background: var(--color-muted-surface); color: var(--color-text); }
.defense-summary > div { display: flex; align-items: baseline; flex-wrap: wrap; gap: 12px; }
.defense-summary strong { font-size: 28px; font-variant-numeric: tabular-nums; }
.defense-inputs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px 16px; }
.defense-input { min-width: 0; }
.defense-score { display: block; text-align: right; margin-top: 4px; font-size: 13px; font-variant-numeric: tabular-nums; }
.defense-choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 20px; }
.defense-choice { display: grid; grid-template-columns: minmax(0, 1fr) 9ch; align-items: center; gap: 8px; }
.defense-choice > span { min-width: 0; text-align: right; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
@media (max-width: 900px) { .defense-inputs { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 600px) {
  .defense-inputs { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .defense-choices { grid-template-columns: minmax(0, 1fr); }
}
</style>
