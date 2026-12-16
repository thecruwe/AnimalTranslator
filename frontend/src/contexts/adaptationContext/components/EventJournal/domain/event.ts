import { formatNumber, plural } from '../../../../../utils/format';
import type { JournalEvent } from '../../../domain/types';

export const TITLES: Record<JournalEvent['type'], string> = {
  feedback_applied: 'Отзыв',
  curator_added: 'Источник добавлен',
  curator_revoked: 'Источник откачен',
  reset_species: 'Сброс вида',
  reset_all: 'Полный сброс',
};

export const ICONS: Record<JournalEvent['type'], string> = {
  feedback_applied: 'pi-comment',
  curator_added: 'pi-book',
  curator_revoked: 'pi-undo',
  reset_species: 'pi-refresh',
  reset_all: 'pi-refresh',
};

/** Что именно изменилось. */
export function describeChange({ type, before, after }: JournalEvent): string {
  switch (type) {
    case 'feedback_applied':
      return `Множитель: ${formatNumber(before!.multiplier!)} → ${formatNumber(after!.multiplier!)}`;
    case 'curator_added':
      return `Уровень ${after!.evidenceLevel}, ${after!.verification === 'verified' ? 'проверен' : 'не проверен'}`;
    case 'curator_revoked':
      return 'Источник больше не влияет на трактовки';
    default: {
      const rules = plural(before!.multipliers!.length, ['множитель', 'множителя', 'множителей']);
      const sources = plural(before!.curatorBatchIds!.length, ['источник', 'источника', 'источников']);
      return `Возвращено к 1: ${rules}. Отозвано: ${sources}`;
    }
  }
}
