<script setup>
import { computed, ref } from 'vue';
import { VCardText, VCardActions } from 'vuetify/components';
import MemberPicker from './MemberPicker.vue';
import ComparisonPanel from './ComparisonPanel.vue';
import { createInnerPowerClient } from '../../api/inner-power.js';
import { defenseFormulaVersion } from '../../domain/inner-power-config.js';
import { defenseFields, defaultDefenseTraits } from '../../domain/inner-power.js';
const props = defineProps({ values: { type: Array, required: true }, traits: { type: Array, required: true }, valid: Boolean });
const emit = defineEmits(['load', 'busy', 'compare']);
const client = createInnerPowerClient();
const member = ref(null), tab = ref(1), drafts = ref([]), ready = ref(false);
const busy = ref(false), error = ref(''), notice = ref(''), confirmingDelete = ref(false), copying = ref(false), copyTarget = ref(null);
const cache = new Map();
const savedConfigs = ref([]);
const active = computed(() => drafts.value[tab.value - 1]);
const emptySlots = computed(() => drafts.value.flatMap((draft, index) => {
  const hasContent = draft.id || draft.name.trim() || draft.values.some(v => v !== '' && Number(v) !== 0) || JSON.stringify(draft.traits) !== JSON.stringify(defaultDefenseTraits);
  return index + 1 !== tab.value && !hasContent ? [{ title: `套路 ${index + 1}`, value: index + 1 }] : [];
}));
let pending = null;
let hasLoadedMember = false;
function empty() { return { name: '', values: defenseFields.map(() => ''), traits: [...defaultDefenseTraits] }; }
function snapshot() {
  if (!active.value || tab.value === 'compare') return;
  active.value.values = [...props.values]; active.value.traits = [...props.traits];
}
function show() { if (active.value) emit('load', active.value); }
function changeTab(value) {
  snapshot(); tab.value = value; notice.value = ''; error.value = '';
  emit('compare', value === 'compare');
  if (value !== 'compare') show();
}
async function run(work) {
  if (busy.value) return;
  busy.value = true; emit('busy', true); error.value = ''; notice.value = '';
  try { await work(); } catch (e) { error.value = e.message; } finally { busy.value = false; emit('busy', false); }
}
async function changeMember(value) {
  snapshot(); if (member.value && ready.value) cache.set(member.value.uid, { drafts: drafts.value, configs: savedConfigs.value });
  const first = !hasLoadedMember;
  member.value = value; drafts.value = []; savedConfigs.value = []; ready.value = false; pending = null;
  if (!value) return;
  if (cache.has(value.uid)) { const cached = cache.get(value.uid); drafts.value = cached.drafts; savedConfigs.value = cached.configs; ready.value = true; hasLoadedMember = true; show(); return; }
  await run(async () => {
    const data = await client.list(value.uid);
    savedConfigs.value = data.configs;
    drafts.value = [1, 2, 3, 4].map(slot => {
      const config = data.configs.find(c => c.slot === slot);
      return config ? { ...config, values: [...config.values], traits: [...config.traits] } : empty();
    });
    if (first && !drafts.value[0].id) drafts.value[0] = { ...empty(), values: [...props.values], traits: [...props.traits] };
    ready.value = true; hasLoadedMember = true; show();
  });
}
function requestId(payload) {
  const signature = JSON.stringify(payload);
  if (pending?.signature !== signature) pending = { signature, id: crypto.randomUUID() };
  return pending.id;
}
async function save() {
  snapshot();
  await run(async () => {
    const draft = active.value;
    const input = { name: draft.name, slot: tab.value, type: 'defense', formulaVersion: defenseFormulaVersion, values: draft.values.map(v => Number(v || 0)), traits: [...draft.traits], ...(draft.id ? { revision: draft.revision } : {}) };
    input.requestId = requestId(['save', member.value.uid, draft.id, input]);
    const data = await client.save(member.value.uid, draft.id, input);
    pending = null; savedConfigs.value = [...savedConfigs.value.filter(c => c.id !== data.config.id), data.config]; drafts.value[tab.value - 1] = { ...data.config, values: [...data.config.values], traits: [...data.config.traits] }; show(); notice.value = '套路已儲存';
  });
}
async function reload() {
  await run(async () => {
    const data = await client.list(member.value.uid);
    savedConfigs.value = data.configs;
    const config = data.configs.find(c => c.slot === tab.value);
    drafts.value[tab.value - 1] = config ? { ...config, values: [...config.values], traits: [...config.traits] } : empty(); show(); notice.value = '已重新載入此套路';
  });
}
async function remove() {
  await run(async () => {
    const input = { revision: active.value.revision };
    input.requestId = requestId(['delete', member.value.uid, active.value.id, input]);
    await client.remove(member.value.uid, active.value.id, input);
    savedConfigs.value = savedConfigs.value.filter(c => c.id !== active.value.id);
    pending = null; confirmingDelete.value = false; drafts.value[tab.value - 1] = empty(); show(); notice.value = '套路已刪除';
  });
}
function copy() {
  snapshot(); const source = active.value;
  drafts.value[copyTarget.value - 1] = { name: [...`${source.name || `套路 ${tab.value}`} 副本`].slice(0, 64).join(''), values: [...source.values], traits: [...source.traits] };
  copying.value = false; changeTab(copyTarget.value); notice.value = '已複製為草稿, 儲存後才會保留'; copyTarget.value = null;
}
</script>
<template>
  <section class="member-configs" aria-label="成員套路">
    <MemberPicker :model-value="member" :disabled="busy" @update:model-value="changeMember" />
    <v-tabs :model-value="tab" class="config-tabs mt-3" :height="64" color="primary" grow aria-label="成員套路分頁" @update:model-value="changeTab">
      <v-tab v-for="slot in 4" :id="`config-tab-${slot}`" :key="slot" :value="slot" :aria-controls="`config-panel-${slot}`" :disabled="busy" :title="drafts[slot - 1]?.name || `套路 ${slot}`"><span class="slot-label"><span>套路 {{ slot }}</span><span class="slot-name">{{ drafts[slot - 1]?.name || '未命名' }}</span></span></v-tab>
      <v-tab id="config-tab-compare" value="compare" aria-controls="config-panel-compare" :disabled="busy">套路比較</v-tab>
    </v-tabs>
    <v-alert v-if="error" class="mt-3" type="error" variant="tonal">{{ error }}<v-btn v-if="!ready && member" variant="text" @click="changeMember(member)">重試載入</v-btn></v-alert>
    <p v-if="notice" role="status" class="mt-3">{{ notice }}</p>
    <div v-if="tab !== 'compare'" :id="`config-panel-${tab}`" role="tabpanel" :aria-labelledby="`config-tab-${tab}`" class="mt-4">
      <template v-if="member && ready">
        <div class="config-editor">
          <v-text-field v-model="active.name" label="套路名稱" variant="outlined" density="compact" hide-details maxlength="64" :disabled="busy" />
          <v-btn color="primary" :disabled="busy || !active.name.trim() || !valid" :loading="busy" @click="save">儲存套路</v-btn>
        </div>
        <div class="config-actions">
          <v-btn variant="text" :disabled="busy || !emptySlots.length" @click="copying = true">複製套路</v-btn>
          <v-btn variant="text" :disabled="busy" @click="reload">重新載入此套路</v-btn>
          <v-btn variant="text" color="error" :disabled="busy || !active.id" @click="confirmingDelete = true">刪除套路</v-btn>
        </div>
      </template>
      <p v-else-if="!member">選擇成員後可儲存套路</p>
    </div>
    <div v-show="tab === 'compare'" id="config-panel-compare" role="tabpanel" aria-labelledby="config-tab-compare" class="mt-4"><ComparisonPanel v-if="tab === 'compare'" :member="member" :configs="savedConfigs" /></div>
    <v-dialog v-model="copying" max-width="440">
      <v-card title="複製套路">
        <v-card-text><v-select v-model="copyTarget" :items="emptySlots" label="複製到空套路" variant="outlined" hide-details /></v-card-text>
        <v-card-actions><v-btn @click="copying = false">取消</v-btn><v-btn color="primary" :disabled="!copyTarget" @click="copy">複製</v-btn></v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog v-model="confirmingDelete" max-width="440" :persistent="busy">
      <v-card title="刪除套路">
        <v-card-text>確定刪除「{{ active?.name }}」？</v-card-text>
        <v-card-actions><v-btn :disabled="busy" @click="confirmingDelete = false">取消</v-btn><v-btn color="error" :loading="busy" @click="remove">刪除</v-btn></v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>
<style scoped>
.member-configs { padding-block: 16px; }
.config-editor { display: flex; align-items: center; gap: 12px; }
.config-editor :deep(.v-input) { min-width: 0; }
.config-actions { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
.config-tabs :deep(.v-slide-group__content) { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); width: 100%; }
.config-tabs :deep(.v-tab) { min-width: 0; max-width: 100%; padding-inline: 2px; }
.config-tabs :deep(.v-btn__content) { min-width: 0; max-width: 100%; }
.slot-label { display: flex; flex-direction: column; min-width: 0; max-width: 100%; gap: 2px; }
.slot-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 400; }
</style>
