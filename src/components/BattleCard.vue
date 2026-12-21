<script setup>
import { ref, onMounted } from 'vue';
import { createMemberClient } from '../api/members.js';
import BattleCardEditor from './BattleCardEditor.vue';
import DataLoading from './DataLoading.vue';

const props = defineProps({ uid: { type: String, required: true } });
defineOptions({ inheritAttrs: false });
defineEmits(['close']);
const collection = ref(null);
const error = ref('');
const client = createMemberClient();
async function load() {
  error.value = '';
  try {
    const result = await client.getBattleRecords(props.uid, 1, { collection: 'true' });
    if (!Array.isArray(result.collection)) throw new Error('無法讀取收藏，請重試。');
    collection.value = result.collection;
  } catch (cause) {
    error.value = cause.message;
  }
}
onMounted(load);
</script>
<template>
  <BattleCardEditor v-if="collection" v-bind="$attrs" :uid="uid" :collection="collection" @close="$emit('close')" />
  <v-dialog v-else :model-value="true" max-width="380" @update:model-value="$emit('close')">
    <v-card class="pa-5">
      <DataLoading v-if="!error">讀取稱號收藏…</DataLoading>
      <p v-else role="alert">{{ error }}</p>
      <v-btn v-if="error" @click="load">重試</v-btn>
      <v-btn variant="text" @click="$emit('close')">關閉</v-btn>
    </v-card>
  </v-dialog>
</template>
