<script setup>
import { defineAsyncComponent, inject, ref, watch } from 'vue';
import WinterTown from '../components/WinterTown.vue';
import SantaCabin from '../components/SantaCabin.vue';
import MonthCalendar from './MonthCalendar.vue';

const PearRecap = defineAsyncComponent(() => import('../recap/PearRecap.vue'));
const recapActive = inject('recapActive', false);
const active = ref('');
const recent = inject('recentVideoUpload', null);
const cardsEnabled = inject('battleCardsEnabled', false);
const showCard = inject('showMemberCard', null);
const auth = inject('calendarAuth', null);
const christmas = inject('christmas', null);
watch(() => christmas?.value, () => { active.value = ''; });
</script>
<template>
  <PearRecap v-if="recapActive" />
  <section class="page-heading" aria-labelledby="calendar-home-title">
    <div>
      <p class="eyebrow">GUILD CALENDAR</p>
      <h1 id="calendar-home-title">幫會行事曆<span class="heading-dot">.</span></h1>
      <p class="page-subtitle">點選戰鬥日期，選擇場次後報名、請假或上傳影片。</p>
    </div>
    <SantaCabin v-if="christmas" v-model:active="active" />
  </section>
  <aside v-if="cardsEnabled && auth?.user.value && recent?.recentUpload.value && showCard" class="recent-card">
    <span>最近上傳影片 · <strong>{{ recent.recentUpload.value.name }}</strong></span>
    <v-btn variant="tonal" color="primary" @click="showCard(recent.recentUpload.value.uid)">查看戰績名片</v-btn>
    <v-btn size="small" variant="text" @click="recent.rememberUpload(null)">隱藏</v-btn>
  </aside>
  <MonthCalendar :management="false" />
  <WinterTown v-if="christmas" v-model:active="active" />
</template>

<style scoped>
.recent-card {
  display:flex; align-items:center; gap:8px; flex-wrap:wrap;
  padding:10px 14px; margin-bottom:12px; border-radius:12px;
  background:rgba(var(--v-theme-primary),.07);
}
.recent-card span { margin-right:auto; overflow-wrap:anywhere; font-size:14px }
</style>
