<script setup>
import { computed, ref, watch } from 'vue';
import MemberPicker from './MemberPicker.vue';
import { createInnerPowerClient } from '../../api/inner-power.js';
const props = defineProps({ kind: { type: Object, required: true }, member: Object, configs: { type: Array, default: () => [] } });
const client = createInnerPowerClient({ scope: props.kind.scope });
const sides = ref([{ member: null, configs: [], id: null, loading: false, error: '', version: 0 }, { member: null, configs: [], id: null, loading: false, error: '', version: 0 }]);
const left = computed(() => sides.value[0].configs.find(c => c.id === sides.value[0].id));
const right = computed(() => sides.value[1].configs.find(c => c.id === sides.value[1].id));
const comparison = computed(() => left.value && right.value ? props.kind.compare(left.value, right.value) : null);
const format = value => value == null ? '—' : value.toLocaleString('zh-TW', { maximumFractionDigits: 2 });
const signed = value => `${value > 0 ? '+' : ''}${format(value)}`;
async function selectMember(side, member) {
  const version = ++side.version;
  side.member = member; side.configs = []; side.id = null; side.error = ''; side.loading = !!member;
  if (!member) return;
  try {
    const data = await client.list(member.uid);
    if (side.version === version) side.configs = data.configs;
  } catch (e) { if (side.version === version) side.error = e.message; }
  finally { if (side.version === version) side.loading = false; }
}
watch([() => props.member?.uid, () => props.configs], () => {
  for (const side of sides.value) {
    ++side.version; side.member = props.member || null; side.configs = [...props.configs];
    side.id = null; side.error = ''; side.loading = false;
  }
}, { immediate: true });
</script>
<template>
  <section aria-label="套路比較">
    <div class="comparison-selectors">
      <div v-for="(side, index) in sides" :key="index">
        <h3 class="text-subtitle-1 mb-3">{{ index === 0 ? 'A 套路' : 'B 套路' }}</h3>
        <MemberPicker :model-value="side.member" :label="index === 0 ? 'A 成員' : 'B 成員'" @update:model-value="selectMember(side, $event)" />
        <v-select v-model="side.id" class="mt-3" :items="side.configs" item-title="name" item-value="id" :label="index === 0 ? 'A 已儲存套路' : 'B 已儲存套路'" variant="outlined" density="compact" hide-details :disabled="!side.member || side.loading" :loading="side.loading" no-data-text="這位成員尚未儲存套路" />
        <v-alert v-if="side.error" class="mt-2" type="error">{{ side.error }}<v-btn variant="text" @click="selectMember(side, side.member)">重試</v-btn></v-alert>
      </div>
    </div>
    <p v-if="!left || !right" class="mt-4">選擇兩套已儲存套路, 可比較同成員或不同成員</p>
    <template v-else>
          <p class="mt-2">{{ kind.formulaNote }}</p>
          <v-alert v-if="!comparison" type="warning">配置類型或公式版本不同, 無法比較</v-alert>
          <template v-else>
            <p class="mt-3">總分 A：{{ format(comparison.left) }}　B：{{ format(comparison.right) }}　差值：{{ signed(comparison.total) }}</p>
            <div class="comparison-table mt-3" role="region" aria-label="配置比較表格, 可左右捲動" tabindex="0">
              <table>
                <caption class="sr-only">兩套配置的屬性、評分與差值</caption>
                <thead><tr><th scope="col">項目</th><th scope="col">A 數值</th><th scope="col">B 數值</th><th scope="col">A 評分</th><th scope="col">B 評分</th><th scope="col">評分差</th></tr></thead>
                <tbody>
                  <tr v-for="item in comparison.rows" :key="item.label"><th scope="row">{{ item.label }}</th><td>{{ typeof item.a === 'string' ? item.a : format(item.a) }}</td><td>{{ typeof item.b === 'string' ? item.b : format(item.b) }}</td><td>{{ format(item.scoreA) }}</td><td>{{ format(item.scoreB) }}</td><td>{{ signed(item.diff) }}</td></tr>
                  <tr><th scope="row">總分</th><td colspan="2"></td><td>{{ format(comparison.left) }}</td><td>{{ format(comparison.right) }}</td><td>{{ signed(comparison.total) }}</td></tr>
                </tbody>
              </table>
            </div>
            <p v-for="(note, index) in comparison.notes" :key="note" :class="{ 'mt-3': index === 0 }">{{ note }}</p>
          </template>
    </template>
  </section>
</template>
<style scoped>
.comparison-selectors { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.comparison-table { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { text-align: right; padding: 8px; border-bottom: 1px solid var(--color-border); white-space: nowrap; }
th:first-child { text-align: left; }
@media (max-width: 600px) { .comparison-selectors { grid-template-columns: minmax(0, 1fr); } }
</style>
