<script setup>
import { inject, ref, watch } from 'vue';
import WinterTown from '../components/WinterTown.vue';
import SantaCabin from '../components/SantaCabin.vue';
import MonthCalendar from './MonthCalendar.vue';

const active = ref('');
const christmas = inject('christmas', null);
watch(() => christmas?.value, () => { active.value = ''; });
</script>
<template>
  <section class="page-heading" aria-labelledby="calendar-home-title">
    <div>
      <p class="eyebrow">GUILD CALENDAR</p>
      <h1 id="calendar-home-title">幫會行事曆<span class="heading-dot">.</span></h1>
      <p class="page-subtitle">點選戰鬥日期，選擇場次後報名、請假或上傳影片。</p>
    </div>
    <SantaCabin v-if="christmas" v-model:active="active" />
  </section>
  <MonthCalendar :management="false" />
  <WinterTown v-if="christmas" v-model:active="active" />
</template>
