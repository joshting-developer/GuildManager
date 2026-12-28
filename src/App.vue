<script setup>
import { recapSeason, christmasSeason, readDecorations } from './season.js';
import { ref, computed, onMounted, onUnmounted, nextTick, provide, watch, defineAsyncComponent } from 'vue';
import { useTheme } from 'vuetify';
import {
  FONT_SCALES,
  FONT_SCALE_LABELS,
  THEMES,
  THEME_LABELS,
  VUETIFY_THEMES,
  applyDocumentTheme,
  applyFontScale,
  readFontScale,
  readTheme,
  saveFontScale,
  saveTheme,
} from './theme.js';
import {
  mdiSwordCross,
  mdiViewDashboardOutline,
  mdiMenu,
  mdiAccountGroupOutline,
  mdiCalendarMonthOutline,
  mdiLogin,
  mdiLogout,
  mdiFileUploadOutline,
  mdiChartBoxOutline,
  mdiAccountCogOutline,
  mdiVideoOutline,
  mdiGiftOutline,
  mdiHistory,
  mdiWeatherNight,
  mdiWhiteBalanceSunny,
  mdiChevronDown,
  mdiTableLarge,
  mdiBookOpenVariant,
  mdiFormatSize,
  mdiCheck,
} from '@mdi/js';
import { createAuthClient } from './api/auth.js';
import { forgetEventList } from './api/events.js';
import { createPlatformSettingsClient } from './api/platform-settings.js';
import { createPlatformCache } from './api/platform-cache.js';
import { setCsrfToken } from './api/session.js';
import LoginDialog from './components/LoginDialog.vue';
import DataLoading from './components/DataLoading.vue';
import PageLoadError from './components/PageLoadError.vue';
import PlatformBrand from './components/PlatformBrand.vue';
import MobileNavigation from './components/MobileNavigation.vue';
import SnowField from './components/SnowField.vue';
function lazyPage(loader) {
  return defineAsyncComponent({ loader, loadingComponent: DataLoading, errorComponent: PageLoadError, delay: 0, timeout: 30000 });
}
const HomePage = lazyPage(() => import('./pages/HomePage.vue'));
import CalendarHomePage from './pages/CalendarHomePage.vue';
const ProfessionsPage = lazyPage(() => import('./pages/ProfessionsPage.vue'));
const MembersPage = lazyPage(() => import('./pages/MembersPage.vue'));
const EventsPage = lazyPage(() => import('./pages/EventsPage.vue'));
const LineupsPage = lazyPage(() => import('./pages/LineupsPage.vue'));
const BattleUploadPage = lazyPage(() => import('./pages/BattleUploadPage.vue'));
const BattleRecordsPage = lazyPage(() => import('./pages/BattleRecordsPage.vue'));
const AdminPage = lazyPage(() => import('./pages/AdminPage.vue'));
const MemberBattleRecordsPage = lazyPage(() => import('./pages/MemberBattleRecordsPage.vue'));
const VideosPage = lazyPage(() => import('./pages/VideosPage.vue'));
const AttendancePage = lazyPage(() => import('./pages/AttendancePage.vue'));
const LotteryPage = lazyPage(() => import('./pages/lottery/LotteryPage.vue'));
const InnerPowerPage = lazyPage(() => import('./pages/InnerPowerPage.vue'));
const ReleaseNotesPage = lazyPage(() => import('./pages/ReleaseNotesPage.vue'));
import releaseNotes from './content/release-notes.json';

const decorations = ref(readDecorations());
const recapActive = ref(recapSeason());
provide('recapActive', computed(() => decorations.value && recapActive.value));
const inSeason = ref(christmasSeason());
const christmas = computed(() => decorations.value && inSeason.value);
provide('christmas', christmas);
watch(christmas, active => {
  document.documentElement.toggleAttribute('data-christmas', active);
}, { immediate: true });
function toggleDecorations() {
  decorations.value = !decorations.value;
  try { localStorage.setItem('guild-christmas', decorations.value ? 'on' : 'off'); } catch {}
}
let seasonTimer;
function refreshSeason() {
  clearTimeout(seasonTimer);
  const now = Date.now();
  recapActive.value = recapSeason(now);
  inSeason.value = christmasSeason(now);
  seasonTimer = setTimeout(refreshSeason, 86400000 - (now + 28800000) % 86400000);
}
onMounted(() => {
  refreshSeason();
  document.addEventListener('visibilitychange', refreshSeason);
});
onUnmounted(() => {
  clearTimeout(seasonTimer);
  document.removeEventListener('visibilitychange', refreshSeason);
  document.documentElement.removeAttribute('data-christmas');
});

const vuetifyTheme = useTheme();
const colorTheme = ref(readTheme());
const fontScale = ref(readFontScale());
// One 顯示 menu picks colour theme and text size directly instead of cycling icon buttons.
const THEME_ICONS = { light: mdiWhiteBalanceSunny, sepia: mdiBookOpenVariant, dark: mdiWeatherNight };
function chooseTheme(name) {
  colorTheme.value = name;
  vuetifyTheme.global.name.value = VUETIFY_THEMES[name];
  applyDocumentTheme(name);
  saveTheme(name);
}
function chooseFontScale(name) {
  fontScale.value = name;
  applyFontScale(name);
  saveFontScale(name);
}
const appVersion = __APP_VERSION__;
const versionLabel = releaseNotes.some((release) => release.version === 'Unreleased')
  ? '未發布' : `v${appVersion}`;
const authClient = createAuthClient();
const platformClient = createPlatformSettingsClient();
const platformCache = createPlatformCache();
const cachedPlatform = platformCache.read();
const platformName = ref(cachedPlatform?.name || ''),
  platformIcon = ref(cachedPlatform?.iconSrc || null),
  platformError = ref('');
if (cachedPlatform) document.title = `${cachedPlatform.name} · 幫會管理平台`;
const battleCardsEnabled = ref(false);
provide('battleCardsEnabled', battleCardsEnabled);
let platformLoadVersion = 0;
function applyPlatform(platform) {
  platformLoadVersion++;
  platformName.value = platform.name;
  platformIcon.value = platform.iconSrc || null;
  platformCache.write(platform);
  document.title = `${platform.name} · 幫會管理平台`;
  platformError.value = '';
}
async function loadPlatform() {
  const version = ++platformLoadVersion;
  try {
    const result = await platformClient.getSettings();
    if (!disposed && version === platformLoadVersion) {
      battleCardsEnabled.value = result.battleCardsEnabled !== false;
      applyPlatform(result.platform);
    }
  } catch (cause) {
    if (!disposed && version === platformLoadVersion) platformError.value = cause.message;
  }
}
// Desktop order follows the header; `group: 'battle'` items share the 戰鬥 menu.
const navigation = [
  { page: 'home', signedIn: true, label: '回首頁', icon: mdiCalendarMonthOutline },
  { page: 'members', signedIn: true, label: '成員清單', icon: mdiAccountGroupOutline },
  { page: 'events', label: '活動安排', icon: mdiCalendarMonthOutline },
  { page: 'magament', label: '管理總覽', icon: mdiViewDashboardOutline },
  { page: 'inner-power', public: true, label: '內功計算', icon: mdiSwordCross, group: 'battle' },
  { page: 'videos', public: true, label: '影片閱覽', icon: mdiVideoOutline },
  { page: 'lineups', label: '戰場排表', icon: mdiTableLarge, group: 'battle' },
  { page: 'battle-upload', label: '上傳數據', icon: mdiFileUploadOutline, group: 'battle' },
  {
    page: 'battle-records',
    signedIn: true,
    label: '數據分析',
    icon: mdiChartBoxOutline,
    group: 'battle',
  },
  {
    page: 'admin',
    label: '帳號管理',
    icon: mdiAccountCogOutline,
    adminOnly: true,
  },
  // Occasional tool: reachable from 管理總覽 and the drawer, keeping the desktop bar on one line.
  { page: 'professions', label: '職業管理', icon: mdiSwordCross, drawerOnly: true },
  { page: 'attendance', label: '出勤紀錄', icon: mdiCalendarMonthOutline, drawerOnly: true },
  { page: 'lottery', label: '抽獎活動', icon: mdiGiftOutline, drawerOnly: true },
  { page: 'release-notes', label: '更新紀錄', icon: mdiHistory, drawerOnly: true },
];
const mobileMenu = ref(false);
const mobileMenuButton = ref(null);
let menuOriginRoute;
let mobileViewport;
watch(mobileMenu, (open) => {
  if (open) menuOriginRoute = window.location.hash;
});
function closeDesktopMenu(event) {
  if (!event.matches) mobileMenu.value = false;
}
function restoreMenuFocus() {
  const button = mobileMenuButton.value?.$el;
  if (menuOriginRoute === window.location.hash && button?.getClientRects().length) {
    button.focus({ preventScroll: true });
  } else document.getElementById('main')?.focus({ preventScroll: true });
}
const lineupFocus = ref(false);
const pageGuard = ref(null);
const battleUploadEventId = ref(null);
provide('openBattleUpload', (eventId) => {
  battleUploadEventId.value = eventId;
  navigate('battle-upload');
});
const user = ref(null);
watch(user, (value) => {
  if (!value) mobileMenu.value = false;
});
const canManage = computed(() => ['admin', 'manager'].includes(user.value?.role));
const canReadBattles = computed(() => ['admin', 'manager', 'member'].includes(user.value?.role));
const memberCanVisit = (page) => ['home', 'members', 'battle-records', 'member-records', 'videos', 'inner-power'].includes(page);
const visibleNavigation = computed(() =>
  navigation.filter(
    (item) =>
      (item.public || canManage.value || (item.signedIn && canReadBattles.value)) &&
      (!item.adminOnly || user.value?.role === 'admin'),
  ),
);
// Keep the 戰鬥 group even when the current role only has one visible entry.
const desktopNavigation = computed(() => {
  const items = visibleNavigation.value.filter(
    (item) => !item.adminOnly && !item.drawerOnly,
  );
  const battle = items.filter((item) => item.group === 'battle');
  const plain = items.filter((item) => item.group !== 'battle');
  return battle.length ? [...plain, { group: 'battle', label: '戰鬥', items: battle }] : plain;
});
const authLoading = ref(true);
const authBusy = ref(false);
const authError = ref('');
const DiscordApplication = defineAsyncComponent(() => import('./components/DiscordApplication.vue'));
const discordEnabled = ref(false);
const applicant = ref(null);
const loginOpen = ref(false);
const loginError = ref('');
const authNotice = ref('');
provide('calendarAuth', { user, loading: authLoading });
const RecentBattleCard = defineAsyncComponent(() => import('./components/BattleCard.vue'));
const activeCardUid = ref(null);
let afterLoginCard = null;
// A shared member login does not identify a character. Keep only this tab's latest upload.
const recentUpload = ref(null);
const recentKey = 'battle-card:last-upload';
try {
  const cached = JSON.parse(sessionStorage.getItem(recentKey));
  if (typeof cached?.uid === 'string' && typeof cached.name === 'string') recentUpload.value = cached;
} catch { /* Storage may be blocked. */ }
function rememberUpload(value) {
  recentUpload.value = value;
  try {
    if (value) sessionStorage.setItem(recentKey, JSON.stringify(value));
    else sessionStorage.removeItem(recentKey);
  } catch { /* Tab memory is enough. */ }
}
provide('recentVideoUpload', { recentUpload, rememberUpload });
provide('showMemberCard', uid => {
  if (!uid || !battleCardsEnabled.value) return;
  if (canReadBattles.value) activeCardUid.value = uid;
  else {
    openLogin();
    afterLoginCard = uid;
  }
});
watch(loginOpen, open => { if (!open) afterLoginCard = null; });
watch(canReadBattles, allowed => {
  if (!allowed) {
    activeCardUid.value = null;
    rememberUpload(null);
  }
});
let expiryTimer;
let disposed = false;
let loginOrigin;
const requestedPage = ref('');
let requestedDetailId = null;
let sessionVersion = 0;
provide('registerNavigationGuard', (guard) => {
  pageGuard.value = guard;
  return () => {
    if (pageGuard.value === guard) pageGuard.value = null;
  };
});
function currentView() {
  const route = window.location.hash.slice(2);
  if (route === 'management') return 'magament';
  if (route.startsWith('member-records/')) return 'member-records';
  if (route.startsWith('battle-records/')) return 'battle-records';
  return navigation.some((item) => item.page === route) ? route : 'home';
}
function currentDetailId() {
  const route = window.location.hash.slice(2);
  const prefix = route.startsWith('member-records/') ? 'member-records/' : 'battle-records/';
  if (!route.startsWith(prefix)) return null;
  const id = route.slice(prefix.length);
  try {
    return decodeURIComponent(id) || null;
  } catch {
    return id;
  }
}
const detailId = ref(currentDetailId());
const view = ref(currentView());
// Same pages game hid its petals on: dense editors and the full-screen race.
// Moving snow stays on the home calendar only; work pages keep still for the eyes.
const showSnow = computed(() => christmas.value && view.value === 'home');
function returnHome() {
  view.value = 'home';
  lineupFocus.value = false;
  mobileMenu.value = false;
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/`);
}
function openLogin(page = 'home', recordId = null) {
  afterLoginCard = null;
  requestedPage.value = page;
  requestedDetailId = recordId;
  loginOrigin = document.activeElement;
  loginError.value = '';
  mobileMenu.value = false;
  loginOpen.value = true;
}
function syncView() {
  const next = currentView();
  if (!['home', 'videos', 'inner-power'].includes(next) && !user.value && !authLoading.value) {
    const recordId = currentDetailId();
    returnHome();
    openLogin(next, recordId);
    return;
  }
  if (next !== view.value && pageGuard.value && !pageGuard.value()) {
    window.location.hash = view.value === 'home' ? '/' : `/${view.value}`;
    return;
  }
  if (!memberCanVisit(next) && user.value?.role === 'member') {
    authNotice.value = 'member 登入可使用行事曆、成員清單與數據分析，其他管理操作需要管理者帳號';
    returnHome();
    return;
  }
  view.value = next;
  if (next === 'admin' && user.value?.role !== 'admin' && !authLoading.value) {
    authNotice.value = '只有 admin 可以管理帳號';
    returnHome();
    return;
  }
  detailId.value = currentDetailId();
  mobileMenu.value = false;
  window.scrollTo({ top: 0, behavior: 'instant' });
  nextTick(() => document.getElementById('main')?.focus({ preventScroll: true }));
}
function navigate(page) {
  const target = navigation.some((item) => item.page === page) ? page : 'home';
  if (!['home', 'videos', 'inner-power'].includes(target) && !user.value) return openLogin(target);
  if (!memberCanVisit(target) && user.value?.role === 'member') {
    authNotice.value = 'member 登入可使用行事曆、成員清單與數據分析，其他管理操作需要管理者帳號';
    returnHome();
    return;
  }
  if (target === 'admin' && user.value?.role !== 'admin') {
    authNotice.value = '只有 admin 可以管理帳號';
    returnHome();
    return;
  }
  window.location.hash = target === 'home' ? '/' : `/${target}`;
  mobileMenu.value = false;
}
function applySession(session) {
  // Event visibility depends on the signed-in role; drop the shared list before watchers reload.
  if ((user.value?.id ?? null) !== (session.user?.id ?? null) || user.value?.role !== session.user?.role)
    forgetEventList();
  if (!session.user || session.discordEnabled !== undefined) discordEnabled.value = !!session.discordEnabled;
  applicant.value = session.applicant || null;
  user.value = session.user;
  clearTimeout(expiryTimer);
  if (session.user)
    expiryTimer = setTimeout(
      expireSession,
      Math.max(0, Date.parse(session.expiresAt) - Date.now()),
    );
}
function expireSession() {
  if (applicant.value) {
    applicant.value = null;
    authNotice.value = 'Discord 登入已到期, 請重新登入';
    return;
  }
  if (!user.value) return;
  forgetEventList();
  sessionVersion++;
  requestedPage.value = view.value === 'home' ? 'magament' : view.value;
  const recordId = detailId.value;
  user.value = null;
  setCsrfToken('');
  clearTimeout(expiryTimer);
  if (view.value === 'home') {
    authNotice.value = '登入已到期, 請重新登入後繼續報名';
    return;
  }
  authNotice.value = '登入已到期, 請重新登入後繼續操作';
  returnHome();
  openLogin(requestedPage.value, recordId);
}
async function refreshDiscord() {
  if (authBusy.value) return;
  authBusy.value = true;
  try {
    await restoreSession();
  } finally {
    authBusy.value = false;
  }
}
async function restoreSession() {
  const version = ++sessionVersion;
  authError.value = '';
  try {
    const session = await authClient.getSession();
    if (disposed || version !== sessionVersion) return;
    if (user.value && !session.user && !session.applicant) expireSession();
    else applySession(session);
  } catch (error) {
    if (disposed || version !== sessionVersion) return;
    authError.value = error.message;
    if (user.value) expireSession();
  } finally {
    if (!disposed && version === sessionVersion) {
      authLoading.value = false;
      if (!['home', 'videos', 'inner-power'].includes(view.value) && !user.value) {
        const target = view.value;
        returnHome();
        if (!applicant.value) openLogin(target, detailId.value);
      }
      if (!memberCanVisit(view.value) && user.value?.role === 'member') {
        authNotice.value = 'member 登入可使用行事曆、成員清單與數據分析，其他管理操作需要管理者帳號';
        returnHome();
      }
      if (view.value === 'admin' && user.value && user.value.role !== 'admin') {
        authNotice.value = '只有 admin 可以管理帳號';
        returnHome();
      }
    }
  }
}
async function login(input) {
  sessionVersion++;
  authBusy.value = true;
  loginError.value = '';
  try {
    const session =
      input.mode === 'member'
        ? await authClient.loginMember({ password: input.password })
        : await authClient.login({
            username: input.username,
            password: input.password,
          });
    applySession(session);
    authError.value = '';
    authNotice.value = '';
    loginOpen.value = false;
    if (afterLoginCard && canReadBattles.value && battleCardsEnabled.value) {
      activeCardUid.value = afterLoginCard;
      return;
    }
    if (['battle-records', 'member-records'].includes(requestedPage.value) && requestedDetailId) {
      window.location.hash = `/${requestedPage.value}/${encodeURIComponent(requestedDetailId)}`;
    } else
      navigate(
        input.mode === 'member' && requestedPage.value === 'magament'
          ? 'battle-records'
          : requestedPage.value || 'magament',
      );
  } catch (error) {
    loginError.value = error.message;
  } finally {
    authBusy.value = false;
  }
}
async function logout() {
  if (authBusy.value || (pageGuard.value && !pageGuard.value())) return;
  sessionVersion++;
  authBusy.value = true;
  authError.value = '';
  try {
    await authClient.logout();
    applicant.value = null;
    forgetEventList();
    user.value = null;
    clearTimeout(expiryTimer);
    returnHome();
    authNotice.value = '已登出';
  } catch (error) {
    authError.value = error.message;
  } finally {
    authBusy.value = false;
  }
}
function restoreLoginFocus() {
  if (view.value === 'home' && loginOrigin?.isConnected && loginOrigin !== document.body)
    loginOrigin.focus();
  else document.getElementById('main')?.focus({ preventScroll: true });
}
function checkSession() {
  if (document.visibilityState === 'visible' && user.value && !authBusy.value) restoreSession();
}
onMounted(() => {
  mobileViewport = window.matchMedia('(max-width: 1100px)');
  mobileViewport.addEventListener('change', closeDesktopMenu);
  window.addEventListener('hashchange', syncView);
  window.addEventListener('guild-auth-required', expireSession);
  document.addEventListener('visibilitychange', checkSession);
  if (new URLSearchParams(window.location.search).get('discord') === 'failed') {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    authNotice.value = 'Discord 登入未完成, 請重新登入';
  }
  restoreSession();
  loadPlatform();
});
onUnmounted(() => {
  mobileViewport?.removeEventListener('change', closeDesktopMenu);
  disposed = true;
  clearTimeout(expiryTimer);
  window.removeEventListener('hashchange', syncView);
  window.removeEventListener('guild-auth-required', expireSession);
  document.removeEventListener('visibilitychange', checkSession);
});
function skipToMain() {
  document.getElementById('main')?.focus();
}
</script>

<template>
  <v-app :class="{ 'winter-home': christmas && view === 'home', 'lineup-route': view === 'lineups' && user }">
    <SnowField v-if="showSnow" />
    <a class="skip-link" href="#main" @click.prevent="skipToMain">跳至主要內容</a>
    <header v-show="!lineupFocus" class="site-header">
      <div class="header-inner">
        <PlatformBrand
          :name="platformName"
          :icon-src="platformIcon"
          :loading="!platformName && !platformError"
          @home="navigate('home')"
        />
        <nav class="desktop-nav" aria-label="主要導覽">
          <template v-for="item in desktopNavigation" :key="item.page || item.group">
            <v-menu v-if="item.group" location="bottom start" offset="4">
              <template #activator="{ props: menu }">
                <button
                  type="button"
                  v-bind="menu"
                  :class="{ 'nav-current': item.items.some((entry) => entry.page === view) }"
                >
                  <v-icon :icon="mdiSwordCross" size="18" />{{ item.label }}
                  <v-icon :icon="mdiChevronDown" size="16" />
                </button>
              </template>
              <v-list class="nav-menu" density="comfortable" nav>
                <v-list-item
                  v-for="entry in item.items"
                  :key="entry.page"
                  :prepend-icon="entry.icon"
                  :title="entry.label"
                  :active="view === entry.page"
                  :aria-current="view === entry.page ? 'page' : undefined"
                  :href="`#/${entry.page}`"
                  @click.left.exact.prevent="navigate(entry.page)"
                />
              </v-list>
            </v-menu>
            <a
              v-else
              :href="item.page === 'home' ? '#/' : `#/${item.page}`"
              :class="{ 'nav-current': view === item.page }"
              :aria-current="view === item.page ? 'page' : undefined"
              @click.left.exact.prevent="navigate(item.page)"
            >
              <v-icon :icon="item.icon" size="18" />{{ item.label }}
            </a>
          </template>
        </nav>
        <div class="header-actions">
          <v-menu location="bottom end" offset="4" :close-on-content-click="false">
            <template #activator="{ props: menu }">
              <v-btn
                v-bind="menu"
                class="display-settings"
                variant="text"
                :prepend-icon="THEME_ICONS[colorTheme]"
                :aria-label="`顯示設定：${THEME_LABELS[colorTheme]}色系、${FONT_SCALE_LABELS[fontScale]}字級`"
                >顯示</v-btn
              >
            </template>
            <v-list class="nav-menu display-menu" density="comfortable">
              <p class="display-menu-heading">色系</p>
              <v-list-item
                v-for="name in THEMES"
                :key="name"
                :prepend-icon="THEME_ICONS[name]"
                :title="THEME_LABELS[name]"
                :active="colorTheme === name"
                :append-icon="colorTheme === name ? mdiCheck : undefined"
                @click="chooseTheme(name)"
              />
              <v-list-item :title="recapActive ? '跨年佈景' : '聖誕佈景'" role="switch" :aria-checked="decorations"
                :subtitle="(decorations ? '開啟' : '關閉') + (recapActive ? ' · 台灣時間 12/28–1/3' : ' · 台灣時間 12/1–12/27')"
                :append-icon="decorations ? mdiCheck : undefined" @click="toggleDecorations" />
              <p class="display-menu-heading">字級</p>
              <v-list-item
                v-for="(scale, name) in FONT_SCALES"
                :key="name"
                :prepend-icon="mdiFormatSize"
                :title="`${FONT_SCALE_LABELS[name]}（${Math.round(scale * 100)}%）`"
                :active="fontScale === name"
                :append-icon="fontScale === name ? mdiCheck : undefined"
                @click="chooseFontScale(name)"
              />
            </v-list>
          </v-menu>
          <span class="environment-tag"
            ><span class="status-dot"></span>網站服務</span
          >
          <template v-if="user">
            <v-btn
              v-if="user.role === 'admin'"
              class="admin-account-button"
              variant="text"
              :prepend-icon="mdiAccountCogOutline"
              aria-label="帳號管理"
              :title="`帳號管理：${user.username}`"
              :href="'#/admin'"
              @click.left.exact.prevent="navigate('admin')"
              >{{ user.username }}</v-btn
            >
            <span v-else-if="user.role !== 'member'" class="login-account" :title="user.username">{{
              user.username
            }}</span>
            <v-btn
              class="desktop-logout"
              variant="text"
              :prepend-icon="mdiLogout"
              :loading="authBusy"
              @click="logout"
              >登出</v-btn
            >
          </template>
          <v-btn
            v-else
            color="primary"
            variant="tonal"
            :prepend-icon="mdiLogin"
            :disabled="authLoading"
            @click="openLogin()"
            >{{ authLoading ? '確認登入' : '登入' }}</v-btn
          >
          <v-btn
            v-if="visibleNavigation.length"
            ref="mobileMenuButton"
            class="mobile-menu-button"
            variant="text"
            :icon="mdiMenu"
            aria-label="主要導覽選單"
            aria-haspopup="dialog"
            :aria-expanded="mobileMenu"
            aria-controls="mobile-navigation"
            @click="mobileMenu = !mobileMenu"
          />
        </div>
      </div>
    </header>
    <MobileNavigation
      v-model="mobileMenu"
      :items="visibleNavigation"
      :current-page="view"
      :account="user?.role !== 'member' ? user?.username : undefined"
      :busy="authBusy"
      :signed-in="!!user"
      :error="authError"
      @navigate="navigate"
      @logout="logout"
      @closed="restoreMenuFocus"
    />
    <main
      id="main"
      class="page"
      :class="{ 'page-lineups': view === 'lineups' && user, 'page-above-snow': showSnow }"
      tabindex="-1"
    >
      <!-- Holds at least one viewport so the footer stays below the fold while pages load. -->
      <div class="page-body">
      <v-alert v-if="authError" type="error" variant="tonal" role="alert" class="mb-4">
        {{ authError }}
        <v-btn variant="text" size="small" @click="restoreSession">重新確認登入</v-btn>
      </v-alert>
      <v-alert v-if="platformError" type="error" variant="tonal" role="alert" class="mb-4">
        {{ platformError }}
        <v-btn variant="text" size="small" @click="loadPlatform">重新載入平台名稱</v-btn>
      </v-alert>
      <v-alert v-if="authNotice" type="info" variant="tonal" role="status" class="mb-4">{{
        authNotice
      }}</v-alert>
      <CalendarHomePage v-if="view === 'home'" />
      <div v-else-if="authLoading" aria-busy="true">
        <DataLoading>正在確認登入狀態…</DataLoading>
        <v-skeleton-loader type="heading, paragraph, article" aria-hidden="true" />
      </div>
      <BattleRecordsPage
        v-else-if="canReadBattles && view === 'battle-records'"
        :record-id="detailId"
      />
      <MemberBattleRecordsPage
        v-else-if="canReadBattles && view === 'member-records' && detailId"
        :key="detailId"
        :member-uid="detailId"
      />
      <MembersPage v-else-if="canReadBattles && view === 'members'" />
      <InnerPowerPage v-else-if="view === 'inner-power'" :logged-in="!!user" @login="openLogin('inner-power')" />
      <VideosPage v-else-if="view === 'videos'" :key="`${user?.id || 'anonymous'}:${user?.role || 'anonymous'}`" :can-manage="canManage" />
      <template v-else-if="canManage">
        <HomePage v-if="view === 'magament'" @open-page="navigate" />
        <ProfessionsPage v-else-if="view === 'professions'" />
        <EventsPage v-else-if="view === 'events'" />
        <LineupsPage v-else-if="view === 'lineups'" @focus-changed="lineupFocus = $event" />
        <BattleUploadPage
          v-else-if="view === 'battle-upload'"
          :initial-event-id="battleUploadEventId"
        />
        <AttendancePage v-else-if="view === 'attendance'" />
        <LotteryPage v-else-if="view === 'lottery'" />
        <ReleaseNotesPage v-else-if="view === 'release-notes'" />
        <AdminPage
          v-else-if="view === 'admin' && user.role === 'admin'"
          @platform-updated="applyPlatform"
          @discord-changed="discordEnabled = $event"
        />
      </template>
      </div>
      <footer v-show="!lineupFocus" class="page-footer">
        <span>{{ platformName || '幫會平台' }} <span class="footer-divider">/</span> 幫會管理平台<a
            v-if="canManage"
            href="#/release-notes"
            class="footer-version footer-version-link"
            title="查看更新紀錄"
            @click.left.exact.prevent="navigate('release-notes')"
          >
            {{ versionLabel }}</a
          ><span v-else class="footer-version">{{ versionLabel }}</span></span
        ><span>每一次集結，都有跡可循。</span>
      </footer>
    </main>
    <RecentBattleCard v-if="activeCardUid && canReadBattles && battleCardsEnabled"
      :key="activeCardUid" :uid="activeCardUid" from-list @close="activeCardUid = null" />
    <DiscordApplication v-if="applicant" :key="applicant.id" :applicant="applicant"
      :busy="authBusy" :error="authError" @logout="logout" @refresh="refreshDiscord" />
    <LoginDialog
      :discord-enabled="discordEnabled"
      v-model="loginOpen"
      :busy="authBusy"
      :error="loginError"
      @login="login"
      @mode-change="loginError = ''"
      @closed="restoreLoginFocus"
    />
  </v-app>
</template>
