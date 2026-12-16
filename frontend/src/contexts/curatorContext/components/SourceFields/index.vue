<script setup lang="ts">
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import { computed } from 'vue';
import FormField from '../../../../ui/FormField/index.vue';
import type { Params } from '../../../adaptationContext/public';
import { EVIDENCE_LEVELS } from '../../../knowledgeContext/public';
import type { NewCuratorSource } from '../../domain/types';

/** Поля самого источника: библиография, ссылки, уровень и проверка. */
const props = defineProps<{
  params: Params;
  /** Ключ — путь поля, как в ответе API: «source.title» */
  errors: Record<string, string>;
}>();
const source = defineModel<NewCuratorSource['source']>({ required: true });

const VERIFICATIONS = [
  { value: 'unverified', label: 'Нет' },
  { value: 'verified', label: 'Да' },
];

const levelHint = computed(() => {
  const level = source.value.evidenceLevel;
  return `${level}: ${EVIDENCE_LEVELS[level]}. Потолок уверенности ${props.params.confidenceCeiling[level]}`;
});
const verificationHint = computed(() =>
  source.value.verification === 'verified'
    ? `Прибавит к силе правила ${props.params.sourceBonus.perSource}, все источники вместе — не больше ${props.params.sourceBonus.max}`
    : 'Будет показан с пометкой, но уверенность не изменит',
);
</script>

<template>
  <FormField v-slot="{ field, invalid }" label="Название" required :error="errors['source.title']">
    <InputText v-bind="field" v-model="source.title" :invalid="invalid" fluid />
  </FormField>
  <div class="authors">
    <FormField v-slot="{ field, invalid }" label="Авторы" required :error="errors['source.authors']">
      <InputText v-bind="field" v-model="source.authors" :invalid="invalid" fluid />
    </FormField>
    <FormField v-slot="{ field, invalid }" label="Год" required :error="errors['source.year']">
      <InputNumber
        v-model="source.year"
        :input-id="field.id"
        :pt="{ pcInputText: { root: { 'aria-required': field['aria-required'], 'aria-describedby': field['aria-describedby'] } } }"
        :use-grouping="false"
        :invalid="invalid"
        fluid
      />
    </FormField>
  </div>
  <FormField
    v-slot="{ field, invalid }"
    label="Библиографическая запись"
    required
    hint="Как в списке литературы: авторы, год, название, журнал"
    :error="errors['source.citation']"
  >
    <InputText v-bind="field" v-model="source.citation" :invalid="invalid" fluid />
  </FormField>
  <FormField
    v-slot="{ field, invalid }"
    label="Адрес страницы"
    :error="errors['source.url']"
  >
    <InputText
      v-bind="field"
      v-model="source.url"
      type="url"
      placeholder="https://"
      :invalid="invalid"
      fluid
    />
  </FormField>
  <div class="pair">
    <FormField v-slot="{ field, invalid }" label="DOI" :error="errors['source.doi']">
      <InputText
        v-bind="field"
        v-model="source.doi"
        placeholder="10.xxxx/..."
        :invalid="invalid"
        fluid
      />
    </FormField>
    <FormField v-slot="{ field, invalid }" label="ISBN" :error="errors['source.isbn']">
      <InputText v-bind="field" v-model="source.isbn" :invalid="invalid" fluid />
    </FormField>
  </div>
  <div class="pair">
    <FormField v-slot="{ field, labelId }" label="Уровень доказательности" :hint="levelHint">
      <div class="chips" role="radiogroup" :aria-labelledby="labelId" :aria-describedby="field['aria-describedby']">
        <label v-for="(_, level) in EVIDENCE_LEVELS" :key="level" class="chip">
          <input v-model="source.evidenceLevel" type="radio" name="level" :value="level" />
          <span>{{ level }}</span>
        </label>
      </div>
    </FormField>
    <FormField v-slot="{ field, labelId }" label="Проверен: цитата сверена с текстом?" :hint="verificationHint">
      <div class="chips" role="radiogroup" :aria-labelledby="labelId" :aria-describedby="field['aria-describedby']">
        <label v-for="v in VERIFICATIONS" :key="v.value" class="chip">
          <input v-model="source.verification" type="radio" name="verification" :value="v.value" />
          <span>{{ v.label }}</span>
        </label>
      </div>
    </FormField>
  </div>
</template>

<style scoped>
.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1rem;
  align-items: start;
}

.authors {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.authors > * {
  flex: 3 1 12rem;
}

.authors > :last-child {
  flex: 1 1 6rem;
}

@media (max-width: 40rem) {
  .pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
