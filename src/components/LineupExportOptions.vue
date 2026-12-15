<script setup>
const exportStyle = defineModel('styleChoice', { required: true });
const exportFormat = defineModel('format', { required: true });
defineProps({ exporting: Boolean });
</script>

<template>
  <div class="export-options">
    <select v-model="exportStyle" aria-label="排表圖片佈景" :disabled="exporting">
      <option value="auto">跟隨佈景</option><option value="normal">一般版</option><option value="christmas">聖誕版</option>
    </select>
    <select v-model="exportFormat" aria-label="排表圖片格式" :disabled="exporting">
      <option value="png">PNG</option><option value="jpg">JPG</option>
    </select>
  </div>
</template>
