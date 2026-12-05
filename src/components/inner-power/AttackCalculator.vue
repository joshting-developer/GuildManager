<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { VExpansionPanels, VExpansionPanel, VExpansionPanelText } from 'vuetify/components';
import MemberConfigs from './MemberConfigs.vue';
import { attackKind } from './config-kinds.js';
import { calculateAttack, attackScale, attackOutputFields, attackTankFields, attackClasses, attackClassTraits, attackPercentTraits, defaultAttackOptions, attackRanks } from '../../domain/attack-inner-power.js';

const props = defineProps({ loggedIn: Boolean });
const emit = defineEmits(['login']);
const configBusy = ref(false);
const comparing = ref(false);
watch(() => props.loggedIn, () => { configBusy.value = false; comparing.value = false; });
const output = reactive(attackOutputFields.map(() => ''));
const tank = reactive(attackTankFields.map(() => ''));
const options = reactive({ ...defaultAttackOptions });
const result = computed(() => calculateAttack(output, tank, options));
const format = (value) => value == null ? '—' : value.toLocaleString('zh-TW', { maximumFractionDigits: 2 });
const percent = (value) => value == null ? '—' : `${(value * 100).toLocaleString('zh-TW', { maximumFractionDigits: 2 })}%`;
const invalid = (value) => value !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0) ? '請輸入大於或等於 0 的數字' : [];
const rankRows = attackRanks.map((rank, i) => ({ ...rank, max: attackRanks[i - 1]?.min }));
function loadConfig(config) {
  output.splice(0, output.length, ...config.output);
  tank.splice(0, tank.length, ...config.tank);
  Object.assign(options, config.options);
}
function reset() {
  output.fill('');
  tank.fill('');
  Object.assign(options, defaultAttackOptions);
}
</script>

<template>
  <section aria-label="進攻計算">
    <MemberConfigs v-if="props.loggedIn" :kind="attackKind" :current="{ output, tank, options }" :valid="!!result" @load="loadConfig" @busy="configBusy = $event" @compare="comparing = $event" />
    <p v-else class="mt-4"><v-btn class="login-features" variant="text" color="primary" @click="emit('login')">登入後可儲存成員進攻套路、比較兩套內功</v-btn></p>
    <div v-show="!comparing">
      <div class="attack-summary mt-4" aria-live="polite" aria-atomic="true">
        <div>
          <span>進攻總分</span><strong>{{ format(result?.total) }}</strong>
          <span v-if="result">{{ result.rank }}</span><span v-else role="alert">請修正輸入數值</span>
          <span v-if="result" class="attack-meta">輸出 {{ percent(result.outputGain) }} · 坦度折算 {{ percent(result.tankGain) }} · 原表 {{ format(result.original) }} 分</span>
        </div>
        <v-btn variant="text" :disabled="configBusy" @click="reset">重設</v-btn>
      </div>
      <div class="attack-options mt-4">
        <v-select :disabled="configBusy" v-model="options.className" :items="attackClasses" label="計算職業" variant="outlined" density="compact" hide-details />
        <v-select :disabled="configBusy" v-model="options.classTrait" :items="attackClassTraits" label="職業特質" variant="outlined" density="compact" hide-details />
        <v-select :disabled="configBusy" v-model="options.percentTrait" :items="attackPercentTraits" label="百分比攻/元特質" variant="outlined" density="compact" hide-details />
      </div>
      <h2 class="text-h6 mt-5 mb-3">輸出屬性</h2>
      <div class="attack-inputs">
        <div v-for="(label, index) in attackOutputFields" :key="label" class="attack-input">
          <v-text-field :disabled="configBusy" v-model="output[index]" :label="label" type="number" min="0" step="any" inputmode="decimal" variant="outlined" density="compact" hide-details="auto" :error-messages="invalid(output[index])" />
          <span class="attack-score">評分 {{ format(result?.outputScores[index]) }}</span>
        </div>
      </div>
      <v-expansion-panels class="mt-3" variant="accordion" multiple>
        <v-expansion-panel title="坦度屬性">
          <v-expansion-panel-text>
            <div class="attack-inputs">
              <div v-for="(label, index) in attackTankFields" :key="label" class="attack-input">
                <v-text-field :disabled="configBusy" v-model="tank[index]" :label="label" type="number" min="0" step="any" inputmode="decimal" variant="outlined" density="compact" hide-details="auto" :error-messages="invalid(tank[index])" />
                <span class="attack-score">評分 {{ format(result?.tankScores[index]) }}</span>
              </div>
            </div>
          </v-expansion-panel-text>
        </v-expansion-panel>
        <v-expansion-panel title="評級區間">
          <v-expansion-panel-text>
            <ul class="attack-ranks">
              <li v-for="rank in rankRows" :key="rank.label">
                <span>{{ rank.max == null ? `＞${format(rank.min)}` : rank.min === 0 ? `＜${format(rank.max)}` : `${format(rank.min)}–${format(rank.max)}` }}</span>
                <span>{{ rank.label }}</span>
              </li>
            </ul>
          </v-expansion-panel-text>
        </v-expansion-panel>
        <v-expansion-panel title="計分說明">
          <v-expansion-panel-text>
            <p>原表以 1% 輸出收益 = 100 分計算, 此處總分與各項評分再乘 {{ attackScale }} 倍, 對齊防守計算的刻度；各項比例與排名和原表相同, 原表分數列在總分旁</p>
            <p class="mt-2">坦度 2% 折算輸出 1%, 各項坦度評分已折半；未填坦度時原表建議自行加 400 分（此處刻度約 {{ format(400 * attackScale) }} 分）</p>
            <p class="mt-2">氣血只計算超過基礎 122,454 的部分, 氣血與格擋按 0.8 倍計算；御鐵衣的氣盾乘 1.2。命中不計分</p>
            <p class="mt-2">靈韻填攜帶數量；普通內功靈韻含破戟、汲川、嘯凌雲、掠時紋、熔甲、梵鈴決、逢虛等, 統一以 1.4% 計算</p>
            <p class="mt-2">預設攜帶劍心神特；血河僅計算百分比攻/元特質, 天賦傷害未計入</p>
          </v-expansion-panel-text>
        </v-expansion-panel>
      </v-expansion-panels>
      <footer class="mt-6">依 3.1.1 進攻團抗拆內功計算器；滿天丶星河 製表, 風何往、折字 數據參考, 休寒 優化</footer>
    </div>
  </section>
</template>

<style scoped>
.login-features { max-width: 100%; height: auto; min-height: 36px; padding-block: 8px; }
.login-features :deep(.v-btn__content) { white-space: normal; }
.attack-summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; background: var(--color-muted-surface); color: var(--color-text); }
.attack-summary > div { display: flex; align-items: baseline; flex-wrap: wrap; gap: 12px; }
.attack-summary strong { font-size: 28px; font-variant-numeric: tabular-nums; }
.attack-meta { font-size: 13px; font-variant-numeric: tabular-nums; }
.attack-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 16px; }
.attack-inputs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px 16px; }
.attack-input { min-width: 0; }
.attack-score { display: block; text-align: right; margin-top: 4px; font-size: 13px; font-variant-numeric: tabular-nums; }
.attack-ranks { list-style: none; padding: 0; display: grid; gap: 4px; }
.attack-ranks li { display: grid; grid-template-columns: 16ch minmax(0, 1fr); gap: 12px; font-variant-numeric: tabular-nums; }
@media (max-width: 900px) { .attack-inputs { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 600px) {
  .attack-options { grid-template-columns: minmax(0, 1fr); }
  .attack-inputs { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
}
</style>
