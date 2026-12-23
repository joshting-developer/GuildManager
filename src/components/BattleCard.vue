<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { createMemberClient } from '../api/members.js';
import BattleCardEditor from './BattleCardEditor.vue';
import DataLoading from './DataLoading.vue';

const props = defineProps({
  uid: { type: String, required: true }, member: Object, entries: Array, fromList: Boolean,
});
defineOptions({ inheritAttrs: false });
defineEmits(['close']);
const member = ref(props.member);
const entries = ref(props.entries);
const collection = ref(null);
const error = ref('');
const client = createMemberClient();
const generation = ref(0);
const loading = ref(false);
let disposed = false;
onUnmounted(() => { disposed = true; });
async function load(refresh = false) {
  if (loading.value) return;
  loading.value = true;
  error.value = '';
  try {
    const [result, recent] = await Promise.all([
      client.getBattleRecords(props.uid, 1, { collection: 'true' }),
      props.entries && !refresh ? null : client.getBattleRecords(props.uid, 1),
    ]);
    if (disposed) return;
    if (!Array.isArray(result.collection)) throw new Error('無法讀取收藏，請重試。');
    if (recent) {
      if (!recent.member?.name || !Array.isArray(recent.entries)) throw new Error('無法讀取戰績，請重試。');
      member.value = recent.member;
      entries.value = recent.entries.slice(0, 10);
    }
    member.value = { ...member.value, color: result.professionColor, activity: result.activity };
    collection.value = result.collection;
    generation.value++;
  } catch (cause) {
    error.value = cause.message;
  } finally {
    loading.value = false;
  }
}
onMounted(() => load());
</script>
<template>
  <BattleCardEditor v-if="collection" :key="generation" v-bind="$attrs" :from-list="fromList"
    :refreshing="loading" :refresh-error="error" @refresh="load(true)" :member="member" :entries="entries" :uid="uid" :collection="collection" @close="$emit('close')" />
  <v-dialog v-else :model-value="true" max-width="380" @update:model-value="$emit('close')">
    <v-card class="pa-5">
      <DataLoading v-if="!error">讀取稱號收藏…</DataLoading>
      <p v-else role="alert">{{ error }}</p>
      <v-btn v-if="error" @click="load()">重試</v-btn>
      <v-btn variant="text" @click="$emit('close')">關閉</v-btn>
    </v-card>
  </v-dialog>
</template>
