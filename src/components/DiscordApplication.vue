<script setup>
import { computed, ref, watch } from 'vue';
import { mdiImagePlusOutline } from '@mdi/js';
import { createMemberClient } from '../api/members.js';
import NameSourcePicker from '../pages/NameSourcePicker.vue';
import { applyDiscord, discordChoices, readProof } from '../api/discord.js';
import DataLoading from './DataLoading.vue';

const props = defineProps({ applicant: { type: Object, required: true }, busy: Boolean, error: String });
const emit = defineEmits(['logout', 'refresh']);
const source = ref('guild');
const memberClient = createMemberClient();
const professions = ref([]);
const professionId = ref(null);
const uid = ref(null);
const search = ref('');
const members = ref([]);
const more = ref(false);
const searching = ref(false);
const searchError = ref('');
const retry = ref(0);
const proof = ref(null);
const fileName = ref('');
const formError = ref('');
const reading = ref(false);
const submitting = ref(false);
const sent = ref(false);
const checked = ref(false);
const pending = computed(() => sent.value || props.applicant.status === 'pending');
const editable = computed(() => !pending.value && props.applicant.status !== 'inactive');
const locked = computed(() => props.busy || submitting.value || reading.value);

watch([editable, retry], async ([enabled]) => {
  if (!enabled || professions.value.length) return;
  searchError.value = '';
  try {
    const data = await memberClient.getProfessions();
    professions.value = [...data.professions, { job_id: 0, name: '全部職業' }];
  } catch (error) {
    searchError.value = error.message;
  }
}, { immediate: true });

watch([source, professionId, search, retry, editable, uid], ([list, job, term, , enabled, selected], _, onCleanup) => {
  searching.value = false;
  if (!enabled || selected || job == null) return;
  let current = true;
  searchError.value = '';
  members.value = [];
  searching.value = true;
  more.value = false;
  const timer = setTimeout(async () => {
    try {
      const result = await discordChoices(list, term, job);
      if (!current) return;
      members.value = result.members;
      more.value = result.hasMore;
    } catch (error) {
      if (current) searchError.value = error.message;
    } finally {
      if (current) searching.value = false;
    }
  }, term ? 250 : 0);
  onCleanup(() => { current = false; clearTimeout(timer); });
}, { immediate: true });

function chooseMember(value) {
  uid.value = value;
  if (!value) search.value = '';
}
function changeFilter(list, job) {
  uid.value = null;
  search.value = '';
  source.value = list;
  professionId.value = job;
}
async function choose(event) {
  const file = event.target.files[0];
  proof.value = null;
  formError.value = '';
  if (!file) return;
  reading.value = true;
  try {
    proof.value = await readProof(file);
    fileName.value = file.name;
  } catch (error) {
    event.target.value = '';
    formError.value = error.message;
  } finally {
    reading.value = false;
  }
}
async function submit() {
  if (!uid.value || !proof.value || locked.value) return;
  submitting.value = true;
  formError.value = '';
  try {
    await applyDiscord(uid.value, proof.value);
    sent.value = true;
    proof.value = null;
    emit('refresh');
  } catch (error) {
    formError.value = error.message;
  } finally {
    submitting.value = false;
  }
}
watch(() => props.applicant, (value, previous) => {
  checked.value = previous.status === 'pending' && value.status === 'pending';
  sent.value = false;
  if (value.status === 'rejected') changeFilter('guild', null);
});
</script>

<template>
  <v-dialog :model-value="true" persistent :max-width="editable ? 600 : 460" aria-labelledby="discord-title">
    <v-card class="login-card discord-application">
      <header>
        <h2 id="discord-title">{{ pending ? '等待審核' : '綁定遊戲角色' }}</h2>
        <p class="text-medium-emphasis">Discord · @{{ applicant.username }}</p>
      </header>
      <p v-if="pending" role="status">
        已送出{{ applicant.name ? '「' + applicant.name + '」的' : '' }}綁定申請。通過後就能用 Discord 登入, 不用再輸入通行密碼
      </p>
      <p v-else-if="!editable">綁定的角色已不在名單中, 請聯絡管理者</p>
      <form v-else id="discord-apply" @submit.prevent="submit">
        <v-alert v-if="applicant.status === 'rejected'" type="warning" variant="tonal">
          上次申請未通過, 請確認角色跟證明圖後重新送出
        </v-alert>
        <DataLoading v-if="!professions.length && !searchError" compact>正在載入職業…</DataLoading>
        <NameSourcePicker v-if="professions.length" id-prefix="discord" :source="source" :member-uid="uid" :members="members"
          filter-by-profession :professions="professions" :profession-id="professionId"
          :disabled="locked" :show-manual="false" remote-search :searching="searching"
          @update:source="changeFilter($event, professionId)" @update:profession-id="changeFilter(source, $event)"
          @update:member-uid="chooseMember"
          @search="!uid && (search = $event || '')" />
        <p v-if="more && !uid" class="text-medium-emphasis">顯示前 50 位, 可輸入遊戲名稱搜尋</p>
        <v-alert v-if="searchError" type="error" variant="tonal" role="alert">
          {{ searchError }} <v-btn variant="text" @click="retry++">重試</v-btn>
        </v-alert>
        <div class="proof">
          <label for="discord-proof" class="font-weight-bold">號主證明</label>
          <p id="proof-help" class="text-medium-emphasis">請上傳含角色名稱和 UID 的遊戲截圖, 並遮住個資</p>
          <div class="upload">
            <img v-if="proof" :src="'data:' + proof.mimeType + ';base64,' + proof.base64" alt="號主證明預覽" />
            <v-icon v-else :icon="mdiImagePlusOutline" />
            <span v-if="proof" class="file-name" :title="fileName">{{ fileName }}</span>
            <span>{{ proof ? '更換圖片' : '選擇圖片' }}</span>
            <input id="discord-proof" type="file" accept="image/png,image/jpeg,image/webp"
              aria-describedby="proof-help proof-format" :disabled="locked" required @change="choose" />
          </div>
          <p id="proof-format" class="text-medium-emphasis">PNG、JPEG 或 WebP, 上限 4 MB</p>
        </div>
        <DataLoading v-if="reading" compact>正在讀取圖片…</DataLoading>
        <v-alert v-if="formError" type="error" variant="tonal" role="alert">{{ formError }}</v-alert>
      </form>
      <v-alert v-if="error" type="error" variant="tonal" role="alert">{{ error }}</v-alert>
      <p v-if="checked && !busy" role="status">已更新, 目前還在等管理者審核</p>
      <footer>
        <v-btn variant="text" :disabled="locked" @click="emit('logout')">登出並回首頁</v-btn>
        <v-btn v-if="editable" type="submit" form="discord-apply" color="primary"
          :loading="submitting" :disabled="locked || !uid || !proof">送出申請</v-btn>
        <v-btn v-else color="primary" :loading="busy" :disabled="locked" @click="emit('refresh')">確認審核狀態</v-btn>
      </footer>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.discord-application, form { display: flex; flex-direction: column; gap: 22px; overflow-wrap: anywhere; }
.discord-application { padding: 28px; }
.discord-application > * { flex: none; }
p { line-height: 1.6; font-size: 14px; }
header p, .proof p { margin-top: 4px; }
.proof { border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)); padding-top: 20px; }
.upload {
  position: relative; display: flex; align-items: center; justify-content: center; gap: 12px;
  margin: 12px 0 6px; padding: 8px 14px; min-height: 60px; border-radius: 10px;
  color: rgb(var(--v-theme-primary)); border: 1px dashed currentColor; font-weight: 600;
}
.upload:hover, .upload:focus-within { background: rgba(var(--v-theme-primary), .06); }
.upload:focus-within { outline: 2px solid currentColor; outline-offset: 2px; }
input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
img { width: 58px; height: 58px; object-fit: contain; }
.file-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgb(var(--v-theme-on-surface)); }
footer { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
footer .v-btn { min-height: 44px; }
@media (max-width: 599px) {
  .discord-application { padding: 20px 16px; gap: 16px; }
  footer .v-btn { padding-inline: 10px; flex-grow: 1; }
}
</style>
