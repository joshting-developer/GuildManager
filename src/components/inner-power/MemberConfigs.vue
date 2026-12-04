<script setup>
import { computed, onMounted, ref } from 'vue';
import { VCardText, VCardActions } from 'vuetify/components';
import { createInnerPowerClient } from '../../api/inner-power.js';
import { compareInnerPowerConfigs, defenseFormulaVersion } from '../../domain/inner-power-config.js';
import { defenseFields } from '../../domain/inner-power.js';

const props = defineProps({ values: { type: Array, required: true }, traits: { type: Array, required: true }, valid: Boolean });
const emit = defineEmits(['load', 'busy']);
const client = createInnerPowerClient();
const members = ref([]), query = ref(''), page = ref(1), hasMore = ref(false), uid = ref(null);
const configs = ref([]), selectedId = ref(null), name = ref(''), busy = ref(false), error = ref(''), notice = ref('');
const left = ref(null), right = ref(null), comparing = ref(false), confirmingDelete = ref(false);
const selected = computed(() => configs.value.find(config => config.id === selectedId.value));
const comparison = computed(() => compareInnerPowerConfigs(left.value, right.value));
let pending = null;
const format = value => value == null ? '—' : value.toLocaleString('zh-TW', { maximumFractionDigits: 2 });
const signed = value => `${value > 0 ? '+' : ''}${format(value)}`;
function requestId(payload) {
  const signature = JSON.stringify(payload);
  if (pending?.signature !== signature) pending = { signature, id: crypto.randomUUID() };
  return pending.id;
}
async function run(work) {
  if (busy.value) return;
  busy.value = true; emit('busy', true); error.value = ''; notice.value = '';
  try { await work(); } catch (e) { error.value = e.message; } finally { busy.value = false; emit('busy', false); }
}
async function search(nextPage = 1) {
  await run(async () => {
    const data = await client.members(query.value, nextPage);
    members.value = data.members; page.value = nextPage; hasMore.value = data.hasMore;
  });
}
async function refresh() {
  const data = await client.list(uid.value);
  configs.value = data.configs;
  for (const side of [left, right]) {
    if (side.value?.memberUid === uid.value) {
      const current = data.configs.find(config => config.id === side.value.id);
      side.value = current ? { ...current, memberName: data.member.name } : null;
    }
  }
  return data;
}
async function changeMember(value) {
  uid.value = value; selectedId.value = null; name.value = ''; configs.value = [];
  if (value) await run(refresh);
}
function load(value) {
  selectedId.value = value;
  name.value = selected.value?.name || '';
  if (selected.value) emit('load', selected.value);
}
function newConfig() { selectedId.value = null; name.value = ''; notice.value = ''; }
async function reload() {
  await run(async () => { await refresh(); load(selectedId.value); });
}
async function save() {
  await run(async () => {
    const input = { name: name.value, type: 'defense', formulaVersion: defenseFormulaVersion, values: props.values.map(value => Number(value || 0)), traits: [...props.traits], ...(selected.value ? { revision: selected.value.revision } : {}) };
    input.requestId = requestId(['save', uid.value, selectedId.value, input]);
    const data = await client.save(uid.value, selectedId.value, input);
    pending = null;
    configs.value = [...configs.value.filter(config => config.id !== data.config.id), data.config];
    load(data.config.id);
    notice.value = '配置已儲存';
    await refresh(); load(data.config.id);
  });
}
async function remove() {
  await run(async () => {
    const input = { revision: selected.value.revision };
    input.requestId = requestId(['delete', uid.value, selectedId.value, input]);
    await client.remove(uid.value, selectedId.value, input);
    pending = null; confirmingDelete.value = false; newConfig(); await refresh(); notice.value = '配置已刪除';
  });
}
function pick(side) {
  const memberName = members.value.find(member => member.uid === uid.value)?.name || uid.value;
  side.value = { ...selected.value, memberName };
}
function pickLeft() { pick(left); }
function pickRight() { pick(right); }
onMounted(() => search());
</script>

<template>
  <section class="member-configs" aria-labelledby="member-configs-title">
    <div class="config-heading">
      <h2 id="member-configs-title" class="text-h6">成員配置</h2>
      <v-btn variant="text" :disabled="!left || !right" @click="comparing = true">比較兩套</v-btn>
    </div>
    <form class="config-search" @submit.prevent="search()">
      <v-text-field v-model="query" label="搜尋成員名稱或 UID" variant="outlined" density="compact" hide-details :disabled="busy" maxlength="64" />
      <v-btn type="submit" variant="text" :loading="busy">搜尋</v-btn>
    </form>
    <div v-if="page > 1 || hasMore" class="config-heading">
      <v-btn variant="text" :disabled="busy || page === 1" @click="search(page - 1)">上一頁</v-btn>
      <span>第 {{ page }} 頁</span>
      <v-btn variant="text" :disabled="busy || !hasMore" @click="search(page + 1)">下一頁</v-btn>
    </div>
    <div class="config-fields">
      <v-select :model-value="uid" :items="members" item-title="name" item-value="uid" label="成員" variant="outlined" density="compact" hide-details :disabled="busy" @update:model-value="changeMember" />
      <v-select :model-value="selectedId" :items="configs" item-title="name" item-value="id" label="已儲存配置" placeholder="選擇配置以載入" variant="outlined" density="compact" hide-details :disabled="busy || !uid" @update:model-value="load" />
      <v-text-field v-model="name" label="配置名稱" variant="outlined" density="compact" hide-details maxlength="64" :disabled="busy || !uid" />
    </div>
    <div class="config-actions">
      <span>{{ configs.length }} / 4 套</span>
      <v-btn color="primary" :disabled="busy || !uid || !name.trim() || !valid || (!selectedId && configs.length >= 4)" @click="save">{{ selectedId ? '更新配置' : '儲存新套' }}</v-btn>
      <v-btn variant="text" :disabled="busy || !selectedId" @click="newConfig">另存新套</v-btn>
      <v-btn variant="text" :disabled="busy || !selectedId" @click="pickLeft">設為 A</v-btn>
      <v-btn variant="text" :disabled="busy || !selectedId" @click="pickRight">設為 B</v-btn>
      <v-btn variant="text" color="error" :disabled="busy || !selectedId" @click="confirmingDelete = true">刪除</v-btn>
      <v-btn variant="text" :disabled="busy || !uid" @click="reload">重新載入</v-btn>
    </div>
    <p v-if="left || right" class="mt-2">A：{{ left ? `${left.memberName} / ${left.name}` : '未選擇' }}　B：{{ right ? `${right.memberName} / ${right.name}` : '未選擇' }}</p>
    <v-alert v-if="error" class="mt-2" type="error" variant="tonal">{{ error }}</v-alert>
    <p v-if="notice" role="status" class="mt-2">{{ notice }}</p>
    <v-dialog v-model="confirmingDelete" max-width="440" :persistent="busy">
      <v-card title="刪除配置">
        <v-card-text>確定刪除「{{ selected?.name }}」？</v-card-text>
        <v-card-actions><v-btn :disabled="busy" @click="confirmingDelete = false">取消</v-btn><v-btn color="error" :loading="busy" @click="remove">刪除</v-btn></v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog v-model="comparing" max-width="1000" scrollable>
      <v-card title="兩套配置比較">
        <v-card-text>
          <p>A：{{ left?.memberName }} / {{ left?.name }}　B：{{ right?.memberName }} / {{ right?.name }}</p>
          <p class="mt-2">3.1.1 台服防守固定評分, 差值為 B − A, 不代表對特定目標的傷害</p>
          <v-alert v-if="!comparison" type="warning">配置類型或公式版本不同, 無法比較</v-alert>
          <template v-else>
            <p class="mt-3">總分 A：{{ format(comparison.left.total) }}　B：{{ format(comparison.right.total) }}　差值：{{ signed(comparison.total) }}</p>
            <div class="comparison-table mt-3" role="region" aria-label="配置比較表格, 可左右捲動" tabindex="0">
              <table>
                <caption class="sr-only">兩套配置的屬性、評分與差值</caption>
                <thead><tr><th scope="col">項目</th><th scope="col">A 數值</th><th scope="col">B 數值</th><th scope="col">A 評分</th><th scope="col">B 評分</th><th scope="col">評分差</th></tr></thead>
                <tbody>
                  <tr v-for="(field, index) in defenseFields" :key="field"><th scope="row">{{ field }}</th><td>{{ index >= 13 && index <= 18 ? (left.values[index] ? '有' : '無') : format(left.values[index]) }}</td><td>{{ index >= 13 && index <= 18 ? (right.values[index] ? '有' : '無') : format(right.values[index]) }}</td><td>{{ format(comparison.left.scores[index]) }}</td><td>{{ format(comparison.right.scores[index]) }}</td><td>{{ signed(comparison.scores[index]) }}</td></tr>
                  <tr><th scope="row">總分</th><td colspan="2"></td><td>{{ format(comparison.left.total) }}</td><td>{{ format(comparison.right.total) }}</td><td>{{ signed(comparison.total) }}</td></tr>
                </tbody>
              </table>
            </div>
            <p class="mt-3">A 特質：{{ left.traits.join('、') || '無' }}</p>
            <p>B 特質：{{ right.traits.join('、') || '無' }}</p>
          </template>
        </v-card-text>
        <v-card-actions><v-btn @click="comparing = false">關閉</v-btn></v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<style scoped>
.member-configs { padding-block: 16px; border-bottom: 1px solid var(--color-border); }
.config-heading, .config-search, .config-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.config-heading { justify-content: space-between; }
.config-search { margin-block: 12px; }
.config-search :deep(.v-input) { flex: 1; min-width: 160px; }
.config-fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.config-actions { margin-top: 12px; }
.comparison-table { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { text-align: right; padding: 8px; border-bottom: 1px solid var(--color-border); white-space: nowrap; }
th:first-child { text-align: left; }
@media (max-width: 600px) { .config-fields { grid-template-columns: minmax(0, 1fr); } }
</style>
