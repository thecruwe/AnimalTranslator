// Публичный API области interpretation (ввод сигнала, трактовка, отзыв). Снаружи импортируют только этот файл.
export { fetchInterpretation, interpretSignal } from './api/interpretations';
export { findTied } from './lib/ties';
export { useSignalStore } from './model/signal.store';
export { default as ChangeNote } from './ui/ChangeNote.vue';
export { default as ComparisonTable } from './ui/ComparisonTable.vue';
export { default as ConfidenceScale } from './ui/ConfidenceScale.vue';
export { default as EnteredSignal } from './ui/EnteredSignal.vue';
export { default as IncompleteRules } from './ui/IncompleteRules.vue';
export { default as NoInterpretation } from './ui/NoInterpretation.vue';
export { default as ResultHero } from './ui/ResultHero.vue';
export { default as SignalForm } from './ui/SignalForm.vue';
export { default as TieNote } from './ui/TieNote.vue';
