import { createApp } from 'vue';
import App from './App.vue';
import './fonts/fonts.css';
import { countVisits } from './state/visits.ts';
import './style.css';

createApp(App).mount('#app');
// Last, so that it never delays the page. Only on Vercel: nothing answers it on your own computer.
if (import.meta.env.ON_VERCEL) addEventListener('load', countVisits, { once: true });
