import { createApp, defineAsyncComponent } from 'vue';
import { createVuetify } from 'vuetify';
import {
  VAutocomplete,
  VApp,
  VBtn,
  VCard,
  VChip,
  VDialog,
  VIcon,
  VSkeletonLoader,
  VAlert,
  VTextField,
  VTextarea,
  VSelect,
  VList,
  VListItem,
  VMenu,
  VPagination,
  VCheckbox,
  VTabs,
  VTab,
} from 'vuetify/components';
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg';
import { zhHant } from 'vuetify/locale';
import 'vuetify/styles/core';
import 'vuetify/styles/utilities';
import './styles.css';
import './christmas.css';
import DataLoading from './components/DataLoading.vue';
import PageLoadError from './components/PageLoadError.vue';

const App = defineAsyncComponent({
  loader: () => import('./App.vue'), loadingComponent: DataLoading,
  errorComponent: PageLoadError, delay: 0, timeout: 30000,
});
import {
  VUETIFY_THEMES,
  applyDocumentTheme,
  applyFontScale,
  readFontScale,
  readTheme,
} from './theme.js';

const initialTheme = readTheme();
applyDocumentTheme(initialTheme);
applyFontScale(readFontScale());

const vuetify = createVuetify({
  components: {
    VAutocomplete,
    VApp,
    VBtn,
    VCard,
    VChip,
    VDialog,
    VIcon,
    VSkeletonLoader,
    VAlert,
    VTextField,
    VTextarea,
    VSelect,
    VList,
    VListItem,
    VMenu,
    VPagination,
    VCheckbox,
    VTabs,
    VTab,
  },
  icons: { defaultSet: 'mdi', aliases, sets: { mdi } },
  locale: { locale: 'zhHant', messages: { zhHant } },
  theme: {
    defaultTheme: VUETIFY_THEMES[initialTheme],
    themes: {
      guild: {
        dark: false,
        colors: {
          background: '#f7f9fc',
          surface: '#ffffff',
          primary: '#1d4ed8',
          'on-background': '#0f172a',
          'on-surface': '#0f172a',
        },
      },
      // 米黃: warm paper tones with brown accents; low glare for long reading.
      guildSepia: {
        dark: false,
        colors: {
          background: '#f1e9d8',
          surface: '#f8f2e4',
          primary: '#8a5a14',
          'on-primary': '#ffffff',
          error: '#a3302b',
          success: '#2f6b3a',
          warning: '#8a5a0a',
          info: '#2c5f80',
          'on-background': '#3b3225',
          'on-surface': '#3b3225',
        },
      },
      guildDark: {
        dark: true,
        colors: {
          background: '#151e2e',
          surface: '#1c2639',
          // Light blue reads on dark surfaces both as text and as a filled button.
          primary: '#60a5fa',
          'on-primary': '#0f172a',
          error: '#f87171',
          success: '#34d399',
          warning: '#fbbf24',
          info: '#60a5fa',
          'on-background': '#e2e8f0',
          'on-surface': '#e2e8f0',
        },
      },
    },
  },
  defaults: {
    VBtn: { rounded: 'lg', elevation: 0, height: 44 },
    VCard: { rounded: 'xl', elevation: 0 },
    VChip: { variant: 'tonal', size: 'small' },
  },
});

createApp(App).use(vuetify).mount('#app');
