<script setup>
import { computed, onMounted, ref } from 'vue';
import { createAdminClient } from '../api/admin.js';
import DataLoading from './DataLoading.vue';

const emit = defineEmits(['changed']);
const client = createAdminClient();
const settings = ref(null);
const clientId = ref('');
const secret = ref('');
const loading = ref(true);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const dirty = computed(() => !!settings.value && (clientId.value !== settings.value.clientId || !!secret.value));
defineExpose({ busy, dirty });

function apply(value) {
  settings.value = value;
  clientId.value = value.clientId;
  secret.value = '';
  emit('changed', value.configured);
}

async function load() {
  if (busy.value || (dirty.value && !window.confirm('重新載入會清掉未儲存的設定, 確定繼續嗎？'))) return;
  loading.value = true;
  notice.value = error.value = '';
  try {
    apply(await client.getDiscordOAuth());
  } catch (cause) {
    error.value = cause.message;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function save(remove = false) {
  if (busy.value || !settings.value) return;
  if (remove && !window.confirm('停用 Discord 登入並移除憑證？已綁定的角色會保留')) return;
  busy.value = true;
  notice.value = error.value = '';
  try {
    apply(await client.saveDiscordOAuth({
      clientId: remove ? '' : clientId.value.trim(),
      clientSecret: remove ? '' : secret.value.trim(),
      revision: settings.value.revision,
      remove,
    }));
    notice.value = remove ? '已停用 Discord 登入' : '已儲存, 可開無痕視窗測試 Discord 登入';
  } catch (cause) {
    error.value = cause.message;
  } finally {
    busy.value = false;
  }
}

async function copyRedirect() {
  notice.value = error.value = '';
  try {
    await navigator.clipboard.writeText(settings.value.redirectUri);
    notice.value = '已複製回呼網址';
  } catch {
    error.value = '請選取回呼網址後手動複製';
  }
}
</script>

<template>
  <div class="discord-login-settings">
    <div class="setting-row">
      <h2>Discord 登入設定</h2>
      <span v-if="settings" class="text-medium-emphasis">{{ settings.configured ? '已設定' : '尚未啟用' }}</span>
    </div>
    <DataLoading v-if="loading" compact>正在載入登入設定…</DataLoading>
    <form v-else-if="settings" @submit.prevent="save()">
      <p>在 <a href="https://discord.com/developers/applications" target="_blank" rel="noopener noreferrer">Discord Developer Portal</a>
        選擇應用程式, 將回呼網址加到 OAuth2 的 Redirects 並儲存</p>
      <div class="setting-row redirect">
        <code>{{ settings.redirectUri }}</code>
        <v-btn variant="text" color="primary" type="button" @click="copyRedirect">複製回呼網址</v-btn>
      </div>
      <div class="credentials">
        <v-text-field v-model="clientId" label="Client ID" variant="outlined" required
          inputmode="numeric" maxlength="20" autocomplete="off" :disabled="busy" hide-details />
        <v-text-field v-model="secret" label="Client Secret" variant="outlined" type="password" required
          maxlength="256" autocomplete="new-password" :disabled="busy" hide-details
          :placeholder="settings.configured ? '已儲存, 如需更換請輸入新密鑰' : '貼上應用程式密鑰'" />
      </div>
      <div class="setting-row">
        <v-btn type="submit" color="primary" :disabled="busy || !clientId.trim() || !secret.trim()" :loading="busy">
          儲存登入設定
        </v-btn>
        <v-btn v-if="settings.configured" type="button" variant="text" color="error" :disabled="busy" @click="save(true)">
          停用登入
        </v-btn>
      </div>
    </form>
    <v-alert v-if="error" type="error" variant="tonal" role="alert">
      {{ error }} <v-btn variant="text" :disabled="busy" @click="load">重新載入</v-btn>
    </v-alert>
    <v-alert v-if="notice" type="success" variant="tonal" role="status">{{ notice }}</v-alert>
  </div>
</template>

<style scoped>
.discord-login-settings, form { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); }
.discord-login-settings { padding-block: 16px 24px; margin-bottom: 24px; border-bottom: 1px solid var(--color-border); }
.setting-row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
.credentials { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.redirect { justify-content: space-between; background: var(--color-muted-surface); border-radius: 8px; padding: 8px 12px; }
code { overflow-wrap: anywhere; user-select: all; }
a { color: rgb(var(--v-theme-primary)); }
@media (max-width: 680px) {
  .credentials { grid-template-columns: minmax(0, 1fr); }
  .setting-row { gap: 8px; }
}
</style>
