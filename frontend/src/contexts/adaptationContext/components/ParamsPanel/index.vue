<script setup lang="ts">
import type { Params } from '../../domain/types';

defineProps<{ params: Params }>();

// На узком экране параметры стоят между сбросом и журналом, поэтому там сначала свёрнуты
const openAtFirst = window.matchMedia('(min-width: 60rem)').matches;
</script>

<template>
  <details class="panel" :open="openAtFirst">
    <summary><h2>Параметры</h2></summary>
    <p class="small muted note">
      Это экспертная настройка, а не данные исследований. Отзывы и куратор её не меняют.
    </p>
    <dl>
      <div>
        <dt>Потолок уверенности по уровню источника</dt>
        <dd>
          <span v-for="(ceiling, level) in params.confidenceCeiling" :key="level">{{ level }}: {{ ceiling }}</span>
        </dd>
      </div>
      <div>
        <dt>Границы множителя отзывов</dt>
        <dd>от {{ params.multiplier.min }} до {{ params.multiplier.max }}</dd>
      </div>
      <div>
        <dt>Шаг отзыва: доля расстояния, оставшегося до границы</dt>
        <dd>{{ params.feedbackStep }}</dd>
      </div>
      <div>
        <dt>Прибавка за проверенный источник куратора</dt>
        <dd>
          <span>+{{ params.sourceBonus.perSource }}</span>
          <span>всего до +{{ params.sourceBonus.max }}</span>
        </dd>
      </div>
      <div>
        <dt>Порог, ниже которого данных недостаточно</dt>
        <dd>{{ params.insufficientDataThreshold }}</dd>
      </div>
      <div>
        <dt>Вес обязательного и дополнительного признака</dt>
        <dd>{{ params.featureWeight.required }} и {{ params.featureWeight.supporting }}</dd>
      </div>
      <div>
        <dt>Наибольший штраф за неучтённый контекст</dt>
        <dd>{{ params.contextPenalty }}</dd>
      </div>
      <div>
        <dt>Опора на данные «хорошая» и «средняя»</dt>
        <dd>от {{ params.confidenceGrade.high }} и от {{ params.confidenceGrade.medium }}</dd>
      </div>
    </dl>
  </details>
</template>

<style scoped>
summary {
  cursor: pointer;
}

h2 {
  display: inline;
}

.note {
  margin-block: 0.75rem;
}

dl > div {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.125rem 1rem;
  padding-block: 0.5rem;
  border-top: 1px solid var(--line);
  font-size: 0.875rem;
}

/* Рядом со значением, а если оно не помещается — над ним */
dt {
  flex: 1 1 9rem;
}

dd {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  font-weight: 600;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
