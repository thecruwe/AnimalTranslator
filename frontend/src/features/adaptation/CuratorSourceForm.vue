<script setup lang="ts">
import Button from 'primevue/button';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import SelectButton from 'primevue/selectbutton';
import Skeleton from 'primevue/skeleton';
import Textarea from 'primevue/textarea';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import type { ApiError } from '../../shared/api/http';
import { useRequest } from '../../shared/api/useRequest';
import LoadError from '../../shared/ui/LoadError.vue';
import { EVIDENCE_LEVELS, fetchCatalog, originalLang, type Species } from '../knowledge';
import { addCuratorSource } from './api';
import FormField from './FormField.vue';
import type { CuratorSource, NewCuratorSource, Params } from './types';

const props = defineProps<{ species: Species[]; params: Params; sources: CuratorSource[] }>();
const emit = defineEmits<{ added: [] }>();

const VERIFICATIONS = [
  { value: 'unverified', label: 'Нет' },
  { value: 'verified', label: 'Да' },
];

const emptySource = (): NewCuratorSource['source'] => ({
  citation: '',
  authors: '',
  year: null,
  title: '',
  doi: '',
  isbn: '',
  url: '',
  evidenceLevel: 'B',
  verification: 'unverified',
});
const emptyQuote = (): NewCuratorSource['quote'] => ({ quote: '', locator: '', paraphraseRu: '' });

const speciesId = ref<string | null>(null);
const ruleId = ref<string | null>(null);
const source = ref(emptySource());
const quote = ref(emptyQuote());

const {
  data: catalog,
  error: catalogError,
  loading: catalogLoading,
  run: loadCatalog,
} = useRequest(() => fetchCatalog(speciesId.value!));

watch(speciesId, () => {
  ruleId.value = null;
  catalog.value = null;
  loadCatalog();
});
// После добавления или отката у правила уже другие источники
watch(
  () => props.sources,
  () => speciesId.value && loadCatalog(),
);

const speciesOptions = computed(() =>
  props.species.map((s) => ({ ...s, name: s.ruleCount > 0 ? s.name : `${s.name} (правил пока нет)` })),
);
const rule = computed(() => catalog.value?.rules.find((r) => r.id === ruleId.value));
const levelHint = computed(() => {
  const level = source.value.evidenceLevel;
  return `${level}: ${EVIDENCE_LEVELS[level]}. Потолок уверенности ${props.params.confidenceCeiling[level]}`;
});
const verificationHint = computed(() =>
  source.value.verification === 'verified'
    ? `Прибавит к силе правила ${props.params.sourceBonus.perSource}, все источники вместе — не больше ${props.params.sourceBonus.max}`
    : 'Будет показан с пометкой, но уверенность не изменит',
);

/** Ключ — путь поля, как в ответе API: «source.title». */
const fieldErrors = ref<Record<string, string>>({});
const formErrors = ref<string[]>([]);
const submitting = ref(false);
const form = useTemplateRef('form');

async function focusFirstError() {
  await nextTick();
  form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

const added = ref<{ eventId: string; speciesId: string } | null>(null);

function validate() {
  const errors: Record<string, string> = {};
  const isEmpty = (value: string | number | null) => String(value ?? '').trim() === '';
  for (const key of ['title', 'authors', 'year', 'citation'] as const) {
    if (isEmpty(source.value[key])) errors[`source.${key}`] = 'Заполните поле';
  }
  for (const key of ['quote', 'locator', 'paraphraseRu'] as const) {
    if (isEmpty(quote.value[key])) errors[`quote.${key}`] = 'Заполните поле';
  }
  if (isEmpty(source.value.url) && isEmpty(source.value.doi) && isEmpty(source.value.isbn)) {
    errors['source.url'] = 'Нужна хотя бы одна ссылка: адрес, DOI или ISBN';
  }
  fieldErrors.value = errors;
  return Object.keys(errors).length === 0;
}

async function submit() {
  formErrors.value = [];
  added.value = null;
  if (!validate()) {
    formErrors.value = ['Источник не добавлен: проверьте отмеченные поля.'];
    focusFirstError();
    return;
  }

  submitting.value = true;
  try {
    const { eventId } = await addCuratorSource({ ruleId: ruleId.value!, source: source.value, quote: quote.value });
    added.value = { eventId, speciesId: speciesId.value! };
    source.value = emptySource();
    quote.value = emptyQuote();
    emit('added');
  } catch (e) {
    showErrors(e as ApiError);
  } finally {
    submitting.value = false;
  }
}

/** Ошибки проверки приходят строками «source.doi: текст»: показываем их у полей. */
function showErrors({ message, details }: ApiError) {
  formErrors.value = [message];
  for (const detail of details) {
    const match = detail.match(/^((?:source|quote)\.\w+): (.*)$/);
    if (match) fieldErrors.value[match[1]!] = match[2]!;
    else formErrors.value.push(detail);
  }
  focusFirstError();
}
</script>

<template>
  <form ref="form" class="panel stack form" novalidate @submit.prevent="submit">
    <h2>Добавить источник</h2>

    <FormField v-slot="{ labelId }" label="Вид">
      <Select
        v-model="speciesId"
        :aria-labelledby="labelId"
        :options="speciesOptions"
        option-label="name"
        option-value="id"
        :option-disabled="(s: Species) => s.ruleCount === 0"
        placeholder="Выберите вид"
        fluid
      />
    </FormField>

    <LoadError v-if="catalogError" :message="catalogError" :loading="catalogLoading" @retry="loadCatalog" />
    <Skeleton v-else-if="speciesId && !catalog" height="4rem" />
    <FormField v-else-if="catalog" v-slot="{ labelId }" label="Правило, которое подтверждает источник">
      <Select
        v-model="ruleId"
        :aria-labelledby="labelId"
        :options="catalog.rules"
        option-label="interpretation"
        option-value="id"
        placeholder="Выберите правило"
        overlay-class="rule-options"
        :label-style="{ whiteSpace: 'normal' }"
        fluid
      />
    </FormField>
    <p v-else class="muted">Выберите вид, затем правило: новый источник всегда подтверждает конкретное правило.</p>

    <template v-if="rule">
      <div class="current small">
        <h3>Уже подтверждают это правило</h3>
        <ul>
          <li v-for="s in rule.sources" :key="s.code">
            {{ s.authors }}, {{ s.year }}. <span :lang="originalLang(s.origin)">{{ s.title }}</span>. Уровень {{ s.evidenceLevel }}
          </li>
        </ul>
      </div>

      <h3>Источник</h3>
      <p class="small muted">Заполните все поля. Из адреса, DOI и ISBN достаточно одного.</p>
      <FormField v-slot="{ field, invalid }" label="Название" required :error="fieldErrors['source.title']">
        <InputText v-bind="field" v-model="source.title" :invalid="invalid" fluid />
      </FormField>
      <div class="authors">
        <FormField v-slot="{ field, invalid }" label="Авторы" required :error="fieldErrors['source.authors']">
          <InputText v-bind="field" v-model="source.authors" :invalid="invalid" fluid />
        </FormField>
        <FormField v-slot="{ field, invalid }" label="Год" required :error="fieldErrors['source.year']">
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
        :error="fieldErrors['source.citation']"
      >
        <InputText v-bind="field" v-model="source.citation" :invalid="invalid" fluid />
      </FormField>
      <FormField
        v-slot="{ field, invalid }"
        label="Адрес страницы"
        :error="fieldErrors['source.url']"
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
        <FormField v-slot="{ field, invalid }" label="DOI" :error="fieldErrors['source.doi']">
          <InputText
            v-bind="field"
            v-model="source.doi"
            placeholder="10.xxxx/..."
            :invalid="invalid"
            fluid
          />
        </FormField>
        <FormField v-slot="{ field, invalid }" label="ISBN" :error="fieldErrors['source.isbn']">
          <InputText v-bind="field" v-model="source.isbn" :invalid="invalid" fluid />
        </FormField>
      </div>
      <div class="pair">
        <FormField v-slot="{ field, labelId }" label="Уровень доказательности" :hint="levelHint">
          <SelectButton
            v-model="source.evidenceLevel"
            :aria-labelledby="labelId"
            :aria-describedby="field['aria-describedby']"
            :options="Object.keys(EVIDENCE_LEVELS)"
            :allow-empty="false"
          />
        </FormField>
        <FormField v-slot="{ field, labelId }" label="Проверен: цитата сверена с текстом?" :hint="verificationHint">
          <SelectButton
            v-model="source.verification"
            :aria-labelledby="labelId"
            :aria-describedby="field['aria-describedby']"
            :options="VERIFICATIONS"
            option-label="label"
            option-value="value"
            :allow-empty="false"
          />
        </FormField>
      </div>

      <h3>Цитата</h3>
      <FormField v-slot="{ field, invalid }" label="Дословно, на языке оригинала" required :error="fieldErrors['quote.quote']">
        <Textarea
          v-bind="field"
          v-model="quote.quote"
          rows="3"
          :invalid="invalid"
          auto-resize
          fluid
        />
      </FormField>
      <FormField
        v-slot="{ field, invalid }"
        label="Место в тексте"
        required
        hint="Страница или раздел и абзац"
        :error="fieldErrors['quote.locator']"
      >
        <InputText v-bind="field" v-model="quote.locator" :invalid="invalid" fluid />
      </FormField>
      <FormField v-slot="{ field, invalid }" label="Пересказ на русском" required :error="fieldErrors['quote.paraphraseRu']">
        <Textarea
          v-bind="field"
          v-model="quote.paraphraseRu"
          rows="2"
          :invalid="invalid"
          auto-resize
          fluid
        />
      </FormField>

      <Message v-if="formErrors.length > 0" severity="error">
        <p v-for="text in formErrors" :key="text">{{ text }}</p>
      </Message>
      <div><Button type="submit" label="Добавить источник" :loading="submitting" /></div>
    </template>

    <Message v-if="added" severity="success">
      Источник добавлен, новые трактовки его учтут.
      <RouterLink :to="{ name: 'adaptation', query: { species: added.speciesId, event: added.eventId } }">
        Событие в журнале
      </RouterLink>
    </Message>
  </form>
</template>

<style scoped>
.form {
  gap: 1rem;
}

.form > h3 {
  margin-top: 0.5rem;
}

.current {
  display: grid;
  gap: 0.375rem;
  padding: 0.75rem;
  border-radius: 6px;
  background: var(--page);
}

.current h3 {
  font-size: inherit;
}

.current ul {
  display: grid;
  gap: 0.25rem;
}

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

<style>
/* Список правил PrimeVue открывает в body, поэтому стиль не scoped */
.rule-options {
  max-width: min(44rem, calc(100vw - 2rem));
}

.rule-options .p-select-option {
  white-space: normal;
}
</style>
