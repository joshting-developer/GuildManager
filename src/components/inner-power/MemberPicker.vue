<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { createInnerPowerClient } from '../../api/inner-power.js';
const props = defineProps({ modelValue: Object, label: { type: String, default: '成員' }, disabled: Boolean });
const emit = defineEmits(['update:modelValue']);
const client = createInnerPowerClient();
const query = ref(''), members = ref([]), page = ref(1), hasMore = ref(false), loading = ref(false), error = ref('');
const items = computed(() => props.modelValue && !members.value.some(m => m.uid === props.modelValue.uid) ? [props.modelValue, ...members.value] : members.value);
let timer, sequence = 0;
async function search(nextPage = 1) {
  const current = ++sequence, text = query.value;
  loading.value = true; error.value = '';
  try {
    const data = await client.members(text, nextPage);
    if (current !== sequence) return;
    members.value = nextPage === 1 ? data.members : [...members.value, ...data.members];
    page.value = nextPage; hasMore.value = data.hasMore;
  } catch (e) { if (current === sequence) error.value = e.message; }
  finally { if (current === sequence) loading.value = false; }
}
function schedule(text) {
  if (text === props.modelValue?.name) return;
  clearTimeout(timer); ++sequence;
  query.value = (text || '').slice(0, 64);
  timer = setTimeout(() => search(), 250);
}
watch(() => props.modelValue?.uid, () => { clearTimeout(timer); ++sequence; loading.value = false; });
onBeforeUnmount(() => { clearTimeout(timer); ++sequence; });
search();
</script>
<template>
  <v-autocomplete :model-value="modelValue" :items="items" item-title="name" item-value="uid" return-object no-filter :label="label" placeholder="輸入名稱或 UID 搜尋" variant="outlined" density="compact" hide-details="auto" :disabled="disabled" :loading="loading" :error-messages="error ? [error] : []" @update:search="schedule" @update:model-value="emit('update:modelValue', $event)">
    <template #no-data><p class="pa-4">{{ loading ? '搜尋中…' : '找不到成員, 請試試其他名稱或 UID' }}</p></template>
    <template #append-item><v-btn v-if="hasMore || error" block variant="text" :loading="loading" @click.stop="search(error ? 1 : page + 1)">{{ error ? '重試搜尋' : '載入更多成員' }}</v-btn></template>
  </v-autocomplete>
</template>
