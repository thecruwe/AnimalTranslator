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

// Тот же цвет, что --ink в style.css
const preset = definePreset(Aura, {
  // Красный и зелёный из Aura слишком светлые: тексту сообщений и кнопок не хватает контраста
  primitive: { red: palette('#c0322b'), green: palette('#23804a') },
  semantic: {
    primary: palette('#22272b'),
    formField: { borderRadius: '0.75rem' },
    colorScheme: {
      light: {
        primary: { color: '{primary.500}', hoverColor: '{primary.600}', activeColor: '{primary.700}' },
        // В Aura рамки полей почти сливаются с фоном (1.5:1), а нужно не меньше 3:1
        formField: {
          borderColor: '#85828f',
          hoverBorderColor: '{primary.color}',
          invalidBorderColor: '{red.500}',
          iconColor: '{surface.500}',
        },
      },
    },
  },
  components: {
    button: {
      root: { borderRadius: '999px', paddingX: '1.125rem', sm: { paddingX: '0.875rem' } },
      // Иначе кнопки отзыва выглядят неактивными
      colorScheme: {
        light: { outlined: { secondary: { borderColor: '#85828f', color: '{surface.700}' }, primary: { borderColor: '{primary.500}' } } },
      },
    },
    togglebutton: { colorScheme: { light: { root: { color: '{surface.600}' } } } },
  },
});

createApp(App)
  .use(createPinia())
  .use(router)
  .use(PrimeVue, {
    // Тёмной темы у приложения нет: без этой настройки компоненты темнели бы вслед за системой
    theme: { preset, options: { darkModeSelector: false } },
    locale: {
      emptyMessage: 'Ничего нет',
      emptySelectionMessage: 'Ничего не выбрано',
      aria: { close: 'Закрыть', listLabel: 'Список вариантов' },
    },
  })
  .use(ConfirmationService)
  .mount('#app');
