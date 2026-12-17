<script setup lang="ts">
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Skeleton from 'primevue/skeleton';
import Textarea from 'primevue/textarea';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import type { ApiError } from '@/infra/api/http';
import { useRequest } from '@/infra/api/useRequest';
import FormField from '@/ui/FormField/index.vue';
import LoadError from '@/ui/LoadError/index.vue';
import type { Params } from '@/contexts/adaptationContext/public';
import { fetchCatalog, originalLang, SpeciesChips, type Species } from '@/contexts/knowledgeContext/public';
import { addCuratorSource } from '../../application/services/sources';
import { emptyQuote, emptySource, validateNewSource } from './domain/newSource';
import type { CuratorSource } from '../../domain/types';
import SourceFields from '../SourceFields/index.vue';

const props = defineProps<{ species: Species[]; params: Params; sources: CuratorSource[] }>();
const emit = defineEmits<{ added: [] }>();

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

const rule = computed(() => catalog.value?.rules.find((r) => r.id === ruleId.value));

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

async function submit() {
  formErrors.value = [];
  added.value = null;
  fieldErrors.value = validateNewSource({ source: source.value, quote: quote.value });
  if (Object.keys(fieldErrors.value).length > 0) {
    formErrors.value = ['Источник не добавлен: проверьте отмеченные поля.'];
    focusFirstError();
    return;
  }

  submitting.value = true;
  // Пока идёт запрос, вид в форме можно сменить, а ссылка должна вести к событию этого вида
  const sentSpeciesId = speciesId.value!;
  try {
    const { eventId } = await addCuratorSource({ ruleId: ruleId.value!, source: source.value, quote: quote.value });
    added.value = { eventId, speciesId: sentSpeciesId };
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
  <form ref="form" class="stack" novalidate @submit.prevent="submit">
    <h2>Добавить источник</h2>
    <div class="panel stack form">
      <SpeciesChips v-model="speciesId" :species="species" label="Вид" needs-rules />

      <LoadError v-if="catalogError" :message="catalogError" :loading="catalogLoading" @retry="loadCatalog" />
      <fieldset v-if="catalog" class="rules">
        <legend>Правило, которое подтверждает источник</legend>
        <label v-for="r in catalog.rules" :key="r.id" class="chip">
          <input v-model="ruleId" type="radio" name="rule" :value="r.id" />
          <span>{{ r.interpretation }}</span>
        </label>
      </fieldset>
      <Skeleton v-else-if="speciesId && !catalogError" height="4rem" />
      <p v-else-if="!speciesId" class="muted">Выберите вид, затем правило: новый источник всегда подтверждает конкретное правило.</p>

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
        <SourceFields v-model="source" :params="params" :errors="fieldErrors" />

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
    </div>
  </form>
</template>

<style scoped>
.form {
  gap: 1rem;
}

.rules {
  display: grid;
  gap: 0.5rem;
}

legend {
  padding: 0 0 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;
}

.form > h3 {
  margin-top: 0.5rem;
}

.current {
  display: grid;
  gap: 0.375rem;
  padding: 0.75rem;
  border-radius: 0.75rem;
  background: var(--page);
}

.current h3 {
  font-size: inherit;
}

.current ul {
  display: grid;
  gap: 0.25rem;
}
</style>
