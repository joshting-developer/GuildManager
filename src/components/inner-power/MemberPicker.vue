<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { createInnerPowerClient } from '../../api/inner-power.js';
import { createMemberClient } from '../../api/members.js';
import { hasProfession } from '../../domain/member-choices.js';
const props = defineProps({ modelValue: Object, label: { type: String, default: '成員' }, disabled: Boolean });
const emit = defineEmits(['update:modelValue']);
const client = createInnerPowerClient(), memberClient = createMemberClient();
const professions = ref([]), professionId = ref(null), professionLoading = ref(false), professionError = ref('');
const members = ref([]), page = ref(1), hasMore = ref(false), loading = ref(false), error = ref('');
const matches = member => professionId.value == null || hasProfession(member, professionId.value);
const noDataText = computed(() => loading.value ? '載入成員中…' : hasMore.value ? '已載入名單沒有符合的成員, 可載入更多成員' : '沒有符合的成員, 請更換職業或搜尋文字');
const items = computed(() => props.modelValue && matches(props.modelValue) && !members.value.some(m => m.uid === props.modelValue.uid) ? [props.modelValue, ...members.value] : members.value);
let sequence = 0, alive = true;
async function loadProfessions() {
  professionLoading.value = true; professionError.value = '';
  try { const data = await memberClient.getProfessions(); if (alive) professions.value = data.professions; }
  catch (e) { if (alive) professionError.value = e.message; }
  finally { if (alive) professionLoading.value = false; }
}
async function search(nextPage = 1) {
  const current = ++sequence, id = professionId.value;
  error.value = '';
  if (id == null) { members.value = []; loading.value = false; hasMore.value = false; return; }
  loading.value = true;
  try {
    const data = await client.members('', nextPage, id);
    if (!alive || current !== sequence) return;
    members.value = nextPage === 1 ? data.members : [...members.value, ...data.members];
    page.value = nextPage; hasMore.value = data.hasMore;
  } catch (e) { if (alive && current === sequence) error.value = e.message; }
  finally { if (alive && current === sequence) loading.value = false; }
}
function changeProfession(value) {
  professionId.value = value; members.value = []; hasMore.value = false; page.value = 1;
  emit('update:modelValue', null); search();
}
function filterMember(_value, query, item) {
  return `${item.raw.name} ${item.raw.uid}`.toLocaleLowerCase().includes(query.toLocaleLowerCase());
}
function select(uid) {
  const member = uid ? items.value.find(m => m.uid === uid) : null;
  if (member || !uid) emit('update:modelValue', member);
}
watch(() => props.modelValue?.uid, () => {
  const member = props.modelValue;
  if (member && !hasProfession(member, professionId.value)) {
    professionId.value = member.primaryProfessionId ?? null; members.value = []; hasMore.value = false; search();
  }
}, { immediate: true });
onBeforeUnmount(() => { alive = false; ++sequence; });
loadProfessions();
</script>
<template>
  <div class="inner-member-picker">
    <v-select :model-value="professionId" :items="professions" item-title="name" item-value="job_id" :label="label.replace('成員', '職業')" variant="outlined" density="compact" hide-details="auto" :disabled="disabled || professionLoading" :loading="professionLoading" :error-messages="professionError ? [professionError] : []" @update:model-value="changeProfession" />
    <v-autocomplete :model-value="modelValue?.uid || null" :items="items" item-title="name" item-value="uid" :custom-filter="filterMember" :label="label" placeholder="選擇成員或搜尋名稱、UID" autocomplete="off" variant="outlined" density="compact" hide-details="auto" clearable :disabled="disabled || professionId == null" :loading="loading" :error-messages="error ? [error] : []" @update:model-value="select">
      <template #no-data><p class="pa-4">{{ noDataText }}</p></template>
      <template #append-item><v-btn v-if="hasMore || error" block variant="text" :loading="loading" :disabled="loading" @click.stop="search(error ? 1 : page + 1)">{{ error ? '重試載入成員' : '載入更多成員' }}</v-btn></template>
    </v-autocomplete>
  </div>
  <v-btn v-if="professionError" variant="text" :loading="professionLoading" @click="loadProfessions">重試載入職業</v-btn>
</template>
<style scoped>
.inner-member-picker { display: grid; grid-template-columns: minmax(120px, 1fr) minmax(0, 2fr); gap: 12px; }
.inner-member-picker :deep(.v-input) { min-width: 0; }
@media (max-width: 600px) { .inner-member-picker { grid-template-columns: minmax(0, 1fr); } }
</style>
