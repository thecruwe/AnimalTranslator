import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import { primeVue } from './providers/primevue';
import { router } from './router';
import 'primeicons/primeicons.css';
import './styles/main.css';

createApp(App).use(createPinia()).use(router).use(primeVue).mount('#app');
