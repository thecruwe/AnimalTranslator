<script setup lang="ts">
import Button from 'primevue/button';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import SelectButton from 'primevue/selectbutton';
import Skeleton from 'primevue/skeleton';
import Textarea from 'primevue/textarea';
import { computed, ref, watch } from 'vue';
import type { ApiError } from '../../shared/api/http';
import { useRequest } from '../../shared/api/useRequest';
import LoadError from '../../shared/ui/LoadError.vue';
import { fetchCatalog, type Species } from '../knowledge';
import { addCuratorSource } from './api';
import FormField from './FormField.vue';
import type { CuratorSource, NewCuratorSource, Params } from './types';

const props = defineProps<{ species: Species[]; params: Params; sources: CuratorSource[] }>();
const emit = defineEmits<{ added: [] }>();

const LEVELS = [
  { value: 'A', hint: 'исследование с контролем или проверенная шкала' },
  { value: 'B', hint: 'наблюдение или обзор' },
  { value: 'C', hint: 'упоминание или косвенное подтверждение' },
];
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
  const { hint } = LEVELS.find((l) => l.value === level)!;
  return `${level}: ${hint}. Потолок уверенности ${props.params.confidenceCeiling[level]}`;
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
}
</script>

<template>
  <form class="panel stack form" novalidate @submit.prevent="submit">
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
            {{ s.authors }}, {{ s.year }}. {{ s.title }}. Уровень {{ s.evidenceLevel }}
          </li>
        </ul>
      </div>

      <h3>Источник</h3>
      <FormField v-slot="{ id }" label="Название" :error="fieldErrors['source.title']">
        <InputText :id="id" v-model="source.title" :invalid="!!fieldErrors['source.title']" fluid />
      </FormField>
      <div class="authors">
        <FormField v-slot="{ id }" label="Авторы" :error="fieldErrors['source.authors']">
          <InputText :id="id" v-model="source.authors" :invalid="!!fieldErrors['source.authors']" fluid />
        </FormField>
        <FormField v-slot="{ id }" label="Год" :error="fieldErrors['source.year']">
          <InputNumber
            v-model="source.year"
            :input-id="id"
            :use-grouping="false"
            :invalid="!!fieldErrors['source.year']"
            fluid
          />
        </FormField>
      </div>
      <FormField
        v-slot="{ id }"
        label="Библиографическая запись"
        hint="Как в списке литературы: авторы, год, название, журнал"
        :error="fieldErrors['source.citation']"
      >
        <InputText :id="id" v-model="source.citation" :invalid="!!fieldErrors['source.citation']" fluid />
      </FormField>
      <FormField
        v-slot="{ id }"
        label="Адрес страницы"
        hint="Достаточно одного из трёх: адрес, DOI или ISBN"
        :error="fieldErrors['source.url']"
      >
        <InputText
          :id="id"
          v-model="source.url"
          type="url"
          placeholder="https://"
          :invalid="!!fieldErrors['source.url']"
          fluid
        />
      </FormField>
      <div class="pair">
        <FormField v-slot="{ id }" label="DOI" :error="fieldErrors['source.doi']">
          <InputText
            :id="id"
            v-model="source.doi"
            placeholder="10.xxxx/..."
            :invalid="!!fieldErrors['source.doi']"
            fluid
          />
        </FormField>
        <FormField v-slot="{ id }" label="ISBN" :error="fieldErrors['source.isbn']">
          <InputText :id="id" v-model="source.isbn" :invalid="!!fieldErrors['source.isbn']" fluid />
        </FormField>
      </div>
      <div class="pair">
        <FormField v-slot="{ labelId }" label="Уровень доказательности" :hint="levelHint">
          <SelectButton
            v-model="source.evidenceLevel"
            :aria-labelledby="labelId"
            :options="LEVELS"
            option-label="value"
            option-value="value"
            :allow-empty="false"
          />
        </FormField>
        <FormField v-slot="{ labelId }" label="Проверен: цитата сверена с текстом?" :hint="verificationHint">
          <SelectButton
            v-model="source.verification"
            :aria-labelledby="labelId"
            :options="VERIFICATIONS"
            option-label="label"
            option-value="value"
            :allow-empty="false"
          />
        </FormField>
      </div>

      <h3>Цитата</h3>
      <FormField v-slot="{ id }" label="Дословно, на языке оригинала" :error="fieldErrors['quote.quote']">
        <Textarea
          :id="id"
          v-model="quote.quote"
          rows="3"
          :invalid="!!fieldErrors['quote.quote']"
          auto-resize
          fluid
        />
      </FormField>
      <FormField
        v-slot="{ id }"
        label="Место в тексте"
        hint="Страница или раздел и абзац"
        :error="fieldErrors['quote.locator']"
      >
        <InputText :id="id" v-model="quote.locator" :invalid="!!fieldErrors['quote.locator']" fluid />
      </FormField>
      <FormField v-slot="{ id }" label="Пересказ на русском" :error="fieldErrors['quote.paraphraseRu']">
        <Textarea
          :id="id"
          v-model="quote.paraphraseRu"
          rows="2"
          :invalid="!!fieldErrors['quote.paraphraseRu']"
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

.authors,
.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1rem;
  align-items: start;
}

.authors {
  grid-template-columns: minmax(0, 3fr) minmax(0, 1fr);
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
