<script setup>
import { inject } from 'vue';
// 新年版只在跨年檔期出現。
const newYear = inject('recapActive', null);
const exportStyle = defineModel('styleChoice', { required: true });
defineProps({ exporting: Boolean });
</script>

<template>
  <div v-if="newYear" class="export-options">
    <select v-model="exportStyle" aria-label="排表圖片佈景" :disabled="exporting">
      <option value="auto">跟隨佈景</option><option value="normal">一般版</option><option value="newyear">新年版</option>
    </select>
  </div>
</template>

<style scoped>
.export-options {
  display:flex;
  align-items:center;
  gap:6px;
  flex-wrap:wrap;
}
.export-options select {
  appearance:auto;
  border:1px solid var(--color-border);
  border-radius:6px;
  padding:5px;
  min-height:36px;
  background:var(--color-surface);
  color:var(--color-text);
  cursor:pointer;
}
</style>
