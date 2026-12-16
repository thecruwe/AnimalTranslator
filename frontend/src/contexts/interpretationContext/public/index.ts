// Публичный API контекста interpretation (ввод сигнала, трактовка, отзыв). Снаружи импортируют только этот файл.
export { useInterpretation } from '../application/composables/useInterpretation';
export { useRepeat } from '../application/composables/useRepeat';
export { useSignalStore } from '../application/stores/signal';
export { findTied } from '../application/utils/findTied';
export { default as ChangeNote } from '../components/ChangeNote/index.vue';
export { default as ComparisonTable } from '../components/ComparisonTable/index.vue';
export { default as ConfidenceScale } from '../components/ConfidenceScale/index.vue';
export { default as EnteredSignal } from '../components/EnteredSignal/index.vue';
export { default as IncompleteRules } from '../components/IncompleteRules/index.vue';
export { default as NoInterpretation } from '../components/NoInterpretation/index.vue';
export { default as ResultHero } from '../components/ResultHero/index.vue';
export { default as SignalForm } from '../components/SignalForm/index.vue';
export { default as TieNote } from '../components/TieNote/index.vue';
