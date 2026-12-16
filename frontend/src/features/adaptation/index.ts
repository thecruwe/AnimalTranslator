// Публичный API области adaptation (множители, журнал, сброс, параметры). Снаружи импортируют только этот файл.
export { fetchChangedRules, fetchEvents, fetchParams } from './api/adaptation';
export type { EventRef, Params } from './model/types';
export { default as ChangedRules } from './ui/ChangedRules.vue';
export { default as EventJournal } from './ui/EventJournal.vue';
export { default as EventLinks } from './ui/EventLinks.vue';
export { default as ParamsPanel } from './ui/ParamsPanel.vue';
export { default as ResetPanel } from './ui/ResetPanel.vue';
