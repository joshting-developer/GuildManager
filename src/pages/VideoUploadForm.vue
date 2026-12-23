<script setup>
import DataLoading from '../components/DataLoading.vue';
import { computed, inject, nextTick, onUnmounted, ref, watch } from 'vue';
import { createEventVideoClient } from '../api/event-videos.js';
import { createEventClient } from '../api/events.js';
import { VIDEO_GROUP_OPTIONS, validateVideoDetails } from '../domain/event-videos.js';
import { memberChoices } from '../domain/member-choices.js';
import NameSourcePicker from './NameSourcePicker.vue';

const props = defineProps({
  event: { type: Object, required: true }, disabled: Boolean,
  members: { type: Array, default: () => [] },
  professions: { type: Array, default: () => [] },
});
const emit = defineEmits(['busy', 'dirty', 'event-refreshed']);
const battleCardsEnabled = inject('battleCardsEnabled', false);
const calendarAuth = inject('calendarAuth', null);
const showCard = inject('showMemberCard', null);
const recent = inject('recentVideoUpload', null);
const uploaded = ref(null);
const successPanel = ref(null);
const client = createEventVideoClient();
const eventClient = createEventClient();
const emptyDraft = () => ({ name: '', professionId: null, firstUrl: '', secondUrl: '', groupName: null, note: '' });
const draft = ref(emptyDraft());
const nameSource = ref('guild');
const selectedMemberUid = ref(null);
const selectedMember = computed(() => props.members.find(member => member.uid === selectedMemberUid.value));
const errors = ref({}),
  notice = ref('');
const busy = ref(false),
  reloading = ref(false),
  reloadError = ref('');
let attempt = null;
let disposed = false,
  reloadToken = 0;
watch(() => props.event, () => {
  reloadError.value = '';
});
watch(nameSource, () => {
  selectedMemberUid.value = null;
  draft.value.name = '';
  draft.value.professionId = null;
  errors.value = {};
  notice.value = '';
  attempt = null;
});
watch(selectedMemberUid, () => {
  draft.value.name = selectedMember.value?.name || '';
  if (selectedMember.value) errors.value = {};
});
watch([() => props.members, () => draft.value.professionId], () => {
  if (!selectedMemberUid.value) return;
  if (!memberChoices(props.members, nameSource.value, draft.value.professionId)
    .some(member => member.uid === selectedMemberUid.value && member.name === draft.value.name)) {
    selectedMemberUid.value = null;
    errors.value = { name: '請依目前職業重新選擇成員', message: '請依目前職業重新選擇成員' };
  }
}, { flush: 'post' });
watch(busy, (value) => emit('busy', value), { flush: 'sync' });
watch(
  () => JSON.stringify(draft.value),
  () => {
    const dirty = Object.values(draft.value).some(Boolean);
    if (dirty) notice.value = '';
    emit('dirty', dirty);
  },
  { flush: 'sync' },
);
async function reloadEvent() {
  const token = ++reloadToken;
  reloading.value = true;
  reloadError.value = '';
  try {
    const data = await eventClient.getEvent(props.event.id);
    if (disposed || token !== reloadToken) return;
    const event = data.event;
    if (!event || event.id !== props.event.id || !['scrimmage', 'guild_war', 'dragon_tiger'].includes(event.type))
      throw new Error('這個場次已無法上傳影片，請重新載入行事曆');
    emit('event-refreshed', event);
  } catch (cause) {
    if (!disposed && token === reloadToken) reloadError.value = cause.message;
  } finally {
    if (!disposed && token === reloadToken) reloading.value = false;
  }
}
defineExpose({ reloadEvent });
onUnmounted(() => {
  disposed = true;
  reloadToken++;
});
async function submit() {
  if (busy.value || reloading.value || props.disabled || reloadError.value) return;
  errors.value = {};
  notice.value = '';
  let details;
  try {
    if (draft.value.professionId == null) {
      errors.value = { professionId: '請選擇職業', message: '請選擇職業' };
      return;
    }
    if (nameSource.value !== 'manual' && !memberChoices(props.members, nameSource.value, draft.value.professionId).some(member => member.uid === selectedMemberUid.value)) {
      errors.value = { name: '請選擇成員', message: '請選擇成員' };
      return;
    }
    details = validateVideoDetails(draft.value);
  } catch (cause) {
    errors.value = { ...cause.fields, message: cause.message };
    return;
  }
  const input = {
    ...details,
    ...(nameSource.value !== 'manual' ? { memberUid: selectedMemberUid.value } : {}),
  };
  const encoded = JSON.stringify(input);
  if (attempt?.encoded !== encoded) attempt = { encoded, requestId: crypto.randomUUID() };
  busy.value = true;
  try {
    await client.submitVideo(props.event.id, { ...input, requestId: attempt.requestId });
    if (disposed) return;
    draft.value = emptyDraft();
    selectedMemberUid.value = null;
    attempt = null;
    uploaded.value = input.memberUid ? { uid: input.memberUid, name: input.name } : null;
    if (battleCardsEnabled.value) recent?.rememberUpload(uploaded.value);
    notice.value = '影片連結上傳成功';
    await nextTick();
    successPanel.value?.scrollIntoView({ block: 'nearest' });
  } catch (cause) {
    if (!disposed) errors.value = { ...cause.fields, message: cause.message };
  } finally {
    if (!disposed) busy.value = false;
  }
}
</script>

<template>
  <div class="video-upload-form">
    <form class="video-fields" @submit.prevent="submit" novalidate>
      <NameSourcePicker v-model:source="nameSource" v-model:name="draft.name"
        v-model:member-uid="selectedMemberUid" :members="members" :professions="professions"
        :disabled="disabled || busy || reloading" :error-messages="errors.name"
        v-model:profession-id="draft.professionId" filter-by-profession show-manual
        :profession-error-messages="errors.professionId" id-prefix="video-name" />
      <v-text-field
        v-model="draft.firstUrl"
        label="第一場網址（選填）"
        placeholder="https://"
        maxlength="2048"
        type="url"
        variant="outlined"
        density="compact"
        :disabled="disabled || busy || reloading"
        :error-messages="errors.firstUrl"
        hide-details="auto"
      />
      <v-text-field
        v-model="draft.secondUrl"
        label="第二場網址（選填）"
        placeholder="https://"
        maxlength="2048"
        type="url"
        variant="outlined"
        density="compact"
        :disabled="disabled || busy || reloading"
        :error-messages="errors.secondUrl"
        hide-details="auto"
      />
      <v-select
        v-model="draft.groupName"
        :items="VIDEO_GROUP_OPTIONS"
        label="團別"
        variant="outlined"
        density="compact"
        :disabled="disabled || busy || reloading"
        :error-messages="errors.groupName"
        aria-required="true"
        hide-details="auto"
      />
      <v-textarea
        v-model="draft.note"
        label="備註（選填）"
        maxlength="500"
        rows="2"
        auto-grow
        variant="outlined"
        density="compact"
        :disabled="disabled || busy || reloading"
        :error-messages="errors.note"
        hide-details="auto"
      />
      <v-alert v-if="errors.message || reloadError" type="error" variant="tonal" role="alert">
        {{ reloadError || errors.message }}
        <v-btn
          v-if="reloadError || errors.message?.includes('場次') || errors.message?.includes('成員')"
          variant="text"
          :disabled="busy || reloading || disabled"
          @click="reloadEvent"
          >重新載入場次</v-btn
        >
      </v-alert>
      <div v-if="notice" ref="successPanel">
        <v-alert type="success" variant="tonal" role="status">
          <strong>{{ notice }}</strong>
          <div v-if="uploaded && battleCardsEnabled && showCard" class="upload-card-action">
            <span>{{ uploaded.name }} 的戰績名片</span>
            <v-btn type="button" color="primary" @click="showCard(uploaded.uid)">
              {{ calendarAuth?.user.value ? '查看個人名片' : '登入查看個人名片' }}
            </v-btn>
          </div>
        </v-alert>
      </div>
      <DataLoading v-if="busy || reloading" compact :spinner="!busy">{{ busy ? '正在上傳影片連結，請稍候…' : '正在重新載入場次…' }}</DataLoading>
      <v-btn
        type="submit"
        color="primary"
        :loading="busy"
        :disabled="disabled || busy || reloading || !!reloadError"
        >送出</v-btn
      >
    </form>
  </div>
</template>

<style scoped>
.video-upload-form {
  padding-top: 12px;
  min-width: 0;
}
.video-fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  padding: 20px 0;
}
.upload-card-action {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 8px;
  overflow-wrap: anywhere;
}
.video-fields > .v-btn {
  justify-self: start;
}
</style>
