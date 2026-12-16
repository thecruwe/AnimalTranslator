// Публичный API контекста adaptation. Другие контексты импортируют только этот файл (проверяет oxlint).
export { AdaptationModule } from './adaptation.module.js';
export { AdaptationCommands, type NewFeedback } from './adaptation.commands.js';
export { AdaptationQueries } from './adaptation.queries.js';
