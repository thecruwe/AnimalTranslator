// Публичный API контекста curator (источники куратора). Снаружи импортируют только этот файл.
export { fetchCuratorSources } from '../application/services/sources';
export { default as CuratorSourceForm } from '../components/CuratorSourceForm/index.vue';
export { default as CuratorSourceList } from '../components/CuratorSourceList/index.vue';
