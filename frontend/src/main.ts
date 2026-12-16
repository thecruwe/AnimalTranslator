import { createPinia } from 'pinia';
import { definePreset, palette } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import PrimeVue from 'primevue/config';
import ConfirmationService from 'primevue/confirmationservice';
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import 'primeicons/primeicons.css';
import './style.css';

// Тот же цвет, что --primary в style.css
const preset = definePreset(Aura, {
  // Красный и зелёный из Aura слишком светлые: тексту сообщений и кнопок не хватает контраста
  primitive: { red: palette('#c0322b'), green: palette('#23804a') },
  semantic: {
    primary: palette('#1f6b57'),
    colorScheme: {
      light: { primary: { color: '{primary.500}', hoverColor: '{primary.600}', activeColor: '{primary.700}' } },
    },
  },
});

createApp(App)
  .use(createPinia())
  .use(router)
  .use(PrimeVue, {
    // Тёмной темы у приложения нет: без этой настройки компоненты темнели бы вслед за системой
    theme: { preset, options: { darkModeSelector: false } },
    locale: { emptyMessage: 'Ничего нет', emptySelectionMessage: 'Ничего не выбрано' },
  })
  .use(ConfirmationService)
  .mount('#app');
