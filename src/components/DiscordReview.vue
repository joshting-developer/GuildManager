<script setup>
import { VCardActions, VSpacer } from 'vuetify/components';
import { computed, onMounted, ref } from 'vue';
import { createAdminClient } from '../api/admin.js';
import DataLoading from './DataLoading.vue';

const client = createAdminClient();
const rows = ref([]);
const status = ref('pending');
const bound = computed(() => status.value === 'approved');
const page = ref(1);
const more = ref(false);
const loading = ref(false);
const error = ref('');
const notice = ref('');
const selected = ref(null);
const proof = ref('');
const saving = ref('');
const reviewError = ref('');
const formatTime = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei', dateStyle: 'short', timeStyle: 'short',
});

async function load(target = 1) {
  if (loading.value) return;
  loading.value = true;
  error.value = '';
  try {
    const result = await client.listDiscordApplications(target, status.value);
    rows.value = result.applications;
    more.value = result.hasMore;
    page.value = target;
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}
function switchList(value) {
  if (loading.value || value === status.value) return;
  status.value = value;
  notice.value = '';
  load();
}
function open(row) {
  selected.value = row;
  proof.value = 'loading';
  reviewError.value = notice.value = '';
}
async function decide(action) {
  if (saving.value || !selected.value || (action === 'approved' && proof.value !== 'ready')) return;
  saving.value = action;
  reviewError.value = '';
  const { id, uid, name } = selected.value;
  try {
    if (action === 'unlink') {
      await client.unlinkDiscord(id, uid);
      notice.value = '已取消「' + name + '」的 Discord 綁定';
    } else {
      await client.reviewDiscordApplication(id, uid, action);
      notice.value = (action === 'approved' ? '已通過' : '已退回') + '「' + name + '」的綁定申請';
    }
    selected.value = null;
    await load(rows.value.length === 1 ? Math.max(1, page.value - 1) : page.value);
  } catch (err) {
    reviewError.value = err.message;
  } finally {
    saving.value = '';
  }
}
onMounted(() => load());
</script>

<template>
  <div class="review-list">
    <div class="toolbar">
      <v-tabs :model-value="status" aria-label="Discord 綁定狀態" @update:model-value="switchList">
        <v-tab value="pending" :disabled="loading">待審核</v-tab>
        <v-tab value="approved" :disabled="loading">已綁定</v-tab>
      </v-tabs>
      <v-btn variant="text" :disabled="loading" @click="load()">重新整理</v-btn>
    </div>
    <v-alert v-if="notice" type="success" variant="tonal" role="status">{{ notice }}</v-alert>
    <DataLoading v-if="loading">正在載入名單…</DataLoading>
    <v-alert v-else-if="error" type="error" variant="tonal" role="alert">{{ error }}</v-alert>
    <template v-else>
      <p v-if="!rows.length" class="text-medium-emphasis" role="status">
        {{ bound ? '目前沒有已綁定的角色' : '目前沒有待審核的申請' }}
      </p>
      <div v-for="row in rows" :key="row.id" class="application">
        <div>
          <strong>{{ row.name }}</strong> · UID {{ row.uid }}
          <p class="text-medium-emphasis">@{{ row.username }} · {{ formatTime.format(new Date(bound ? row.reviewedAt : row.submittedAt)) }}</p>
        </div>
        <v-btn v-if="bound" color="error" variant="outlined" :aria-label="'取消綁定 ' + row.name" @click="open(row)">取消綁定</v-btn>
        <v-btn v-else color="primary" variant="tonal" :aria-label="'審核 ' + row.name" @click="open(row)">查看申請</v-btn>
      </div>
      <div v-if="page > 1 || more" class="toolbar">
        <v-btn :disabled="page === 1" @click="load(page - 1)">上一頁</v-btn>
        <span>第 {{ page }} 頁</span>
        <v-btn :disabled="!more" @click="load(page + 1)">下一頁</v-btn>
      </div>
    </template>
  </div>
  <v-dialog :model-value="!!selected" :persistent="!!saving" :max-width="bound ? 480 : 900" aria-labelledby="review-title"
    @update:model-value="!saving && (selected = null)">
    <v-card v-if="selected" class="pa-5 review-detail">
      <h2 id="review-title">{{ bound ? '取消 Discord 綁定？' : '核對號主證明' }}</h2>
      <p>遊戲角色　<strong>{{ selected.name }}</strong> · UID {{ selected.uid }}</p>
      <p>Discord　@{{ selected.username }} · ID {{ selected.discordId }}</p>
      <p v-if="bound">所有使用此 Discord 帳號登入本站的裝置都會登出, 下次登入需重新申請綁定。角色和活動紀錄會保留</p>
      <template v-else>
        <DataLoading v-if="proof === 'loading'">正在載入證明圖…</DataLoading>
        <v-alert v-if="proof === 'error'" type="error" variant="tonal" role="alert">
          無法顯示證明圖, 請關閉後重新整理清單
        </v-alert>
        <a v-else :href="'/api/admin/discord-applications/' + selected.id + '/proof'" target="_blank" rel="noopener noreferrer"
          aria-label="另開分頁檢視原圖">
          <img :src="'/api/admin/discord-applications/' + selected.id + '/proof'" alt="號主證明"
            @load="proof = 'ready'" @error="proof = 'error'" />
        </a>
        <p class="text-medium-emphasis">確認名稱跟 UID 一致再通過。通過後, 同一個 UID 的其他申請會一起退回</p>
      </template>
      <v-alert v-if="reviewError" type="error" variant="tonal" role="alert">{{ reviewError }}</v-alert>
      <v-card-actions>
        <v-btn :disabled="!!saving" @click="selected = null">關閉</v-btn>
        <v-spacer />
        <v-btn v-if="bound" variant="flat" color="error" :loading="saving === 'unlink'" :disabled="!!saving"
          @click="decide('unlink')">確認取消綁定</v-btn>
        <v-btn v-if="!bound" variant="outlined" color="error" :loading="saving === 'rejected'" :disabled="!!saving" @click="decide('rejected')">退回</v-btn>
        <v-btn v-if="!bound" variant="flat" color="primary" :loading="saving === 'approved'" :disabled="!!saving || proof !== 'ready'"
          @click="decide('approved')">通過</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.review-list, .review-detail { display: grid; gap: 16px; overflow-wrap: anywhere; }
.toolbar, .application { display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: 12px; }
.application { padding-block: 16px; border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)); }
.application > div { min-width: 0; }
.review-detail img { display: block; width: 100%; max-height: 52vh; object-fit: contain; cursor: zoom-in; }
.review-detail .v-card-actions { padding: 0; gap: 12px; flex-wrap: wrap; }
</style>
