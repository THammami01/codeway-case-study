<script setup lang="ts">
import {
  AI_SUGGESTION_TYPES,
  parameterValueSchema,
  updateParameterInputSchema,
  type Parameter,
  type ParameterValue,
  type UpdateParameterInput,
} from '@codeway/shared';
import { computed, ref } from 'vue';
import { api, conflictIn, errorMessage, hasCode } from '../api.ts';
import { differencesBetween } from '../differences.ts';
import { useFreshParameter } from '../fresh-parameter.ts';
import {
  type CountryField,
  firstProblem,
  fromText,
  isDefault,
  rowsFor,
  timeAgo,
  toText,
  TYPE_LABELS,
} from '../fields.ts';
import AiSuggestions from './AiSuggestions.vue';
import BaseDialog from './BaseDialog.vue';
import BusyButton from './BusyButton.vue';
import CountryValuesEditor from './CountryValuesEditor.vue';
import DifferencesTable from './DifferencesTable.vue';
import ValueInput from './ValueInput.vue';

const { parameter, countriesInUse } = defineProps<{
  parameter: Parameter;
  countriesInUse: readonly string[];
}>();
const emit = defineEmits<{
  updated: [parameter: Parameter];
  deleted: [key: string];
  close: [];
}>();

/** The version saves are checked against (409 if it's outdated). */
const base = ref(parameter);
const text = ref('');
const description = ref('');
const countries = ref<CountryField[]>([]);
const saving = ref(false);
const error = ref('');
const conflict = ref<{ theirs: Parameter; yours: UpdateParameterInput }>();

function formOf(version: Parameter) {
  return {
    text: toText(version.type, version.value),
    description: version.description,
    countries: Object.entries<ParameterValue>(version.countryValues).map(([country, value]) => ({
      country,
      text: toText(version.type, value),
    })),
  };
}

function load(version: Parameter) {
  base.value = version;
  ({
    text: text.value,
    description: description.value,
    countries: countries.value,
  } = formOf(version));
}
load(parameter);

const edited = computed(
  () =>
    JSON.stringify({
      text: text.value,
      description: description.value,
      countries: countries.value,
    }) !== JSON.stringify(formOf(base.value)),
);

/** Switches to a newer version only if nothing was edited, otherwise saving shows both. */
const gone = useFreshParameter(() => base.value, {
  onNewer: (fresh) => {
    emit('updated', fresh);
    if (!edited.value) load(fresh);
  },
  onGone: () => {
    emit('deleted', parameter.key);
    error.value = 'Someone else deleted this parameter.';
  },
});

/** Rows still on the default follow it as you type, so they stay Default (not Edited). */
function setDefault(next: string) {
  countries.value = countries.value.map((field) =>
    isDefault(field, text.value) ? { ...field, text: next } : field,
  );
  text.value = next;
}

const defaultValue = computed(() => fromText(parameter.type, text.value));

const aiCountries = computed(() =>
  countries.value.filter((field) => isDefault(field, text.value)).map((field) => field.country),
);

const aiBlockedBy = computed(() =>
  parameterValueSchema(parameter.type).safeParse(defaultValue.value).success
    ? undefined
    : 'Fix the default value first: the AI works from it.',
);

function acceptSuggestions(values: Record<string, ParameterValue>) {
  const accepted = Object.entries(values).map(([country, value]) => ({
    country,
    text: toText(parameter.type, value),
  }));
  countries.value = [...countries.value.filter((field) => !(field.country in values)), ...accepted];
}

async function save() {
  error.value = '';
  const { type } = parameter;
  const input = updateParameterInputSchema.safeParse({
    type,
    value: fromText(type, text.value),
    description: description.value,
    countryValues: Object.fromEntries(
      countries.value.map((field) => [field.country, fromText(type, field.text)]),
    ),
    version: base.value.version,
  });
  if (!input.success) {
    error.value = firstProblem(input.error);
    return;
  }

  saving.value = true;
  try {
    emit('updated', await api.updateParameter(parameter.key, input.data));
    emit('close');
  } catch (caught) {
    const theirs = conflictIn(caught);
    if (theirs) {
      conflict.value = { theirs, yours: input.data };
      emit('updated', theirs);
    } else {
      conflict.value = undefined; // Back to the form, where the problem shows.
      if (hasCode(caught, 'NOT_FOUND')) emit('deleted', parameter.key);
      error.value = errorMessage(caught);
    }
  } finally {
    saving.value = false;
  }
}

function useTheirs() {
  if (conflict.value) load(conflict.value.theirs);
  conflict.value = undefined;
}

/** While saving, the comparison stays on screen and its button shows the spinner. */
async function keepMine() {
  if (conflict.value) base.value = conflict.value.theirs;
  await save();
}

const differences = computed(() =>
  conflict.value ? differencesBetween(conflict.value.theirs, conflict.value.yours) : [],
);

const savedAt = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
</script>

<template>
  <BaseDialog class="edit-dialog" :class="{ comparing: conflict }" @close="emit('close')">
    <h2>
      Edit {{ parameter.key }} <span class="tag">{{ TYPE_LABELS[parameter.type] }}</span>
    </h2>

    <section v-if="conflict" role="alert">
      <p>
        <strong>
          Someone else saved this parameter
          <time
            :datetime="conflict.theirs.updatedAt"
            :title="`At ${savedAt(conflict.theirs.updatedAt)}`"
            >{{ timeAgo(conflict.theirs.updatedAt) }}</time>, while you were editing. Choose the
          version to keep.
        </strong>
      </p>
      <DifferencesTable v-if="differences.length > 0" :differences="differences" />
      <p v-else>Their version has the same values as yours.</p>
      <div class="actions">
        <button class="button cancel" type="button" @click="useTheirs">Use theirs</button>
        <BusyButton
          class="button edit"
          type="button"
          :busy="saving"
          busy-label="Saving…"
          @click="keepMine"
        >
          Save mine over theirs
        </BusyButton>
      </div>
    </section>

    <form v-else @submit.prevent="save">
      <label>
        <span>Default value</span>
        <ValueInput
          :model-value="text"
          :type="parameter.type"
          :rows="rowsFor(text)"
          @update:model-value="setDefault"
        />
      </label>
      <label>
        <span>Description</span>
        <input v-model="description" maxlength="200" />
      </label>
      <fieldset>
        <legend>Country values</legend>
        <p class="hint">Apps in these countries get their own value, all others get the default.</p>
        <CountryValuesEditor
          v-model="countries"
          :type="parameter.type"
          :start-text="text"
          :in-use="countriesInUse"
        >
          <AiSuggestions
            v-if="AI_SUGGESTION_TYPES.has(parameter.type)"
            :parameter-key="parameter.key"
            :type="parameter.type"
            :default-value="defaultValue"
            :description="description"
            :countries="aiCountries"
            :blocked-by="aiBlockedBy"
            @accept="acceptSuggestions"
          />
          <p v-else class="hint">
            AI suggestions are only for String and JSON parameters, which have texts to translate.
          </p>
        </CountryValuesEditor>
      </fieldset>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button class="button cancel" type="button" @click="emit('close')">Cancel</button>
        <BusyButton
          class="button edit"
          type="submit"
          :busy="saving"
          busy-label="Saving…"
          :disabled="gone"
        >
          Save
        </BusyButton>
      </div>
    </form>
  </BaseDialog>
</template>

<style scoped>
.edit-dialog {
  width: min(640px, calc(100% - 32px));

  &.comparing {
    width: min(960px, calc(100% - 32px));
  }
}

form,
label,
fieldset {
  display: grid;
  gap: 6px;
}

form {
  gap: 18px;
}

fieldset {
  margin: 0;
  padding: 0;
  border: 0;
}

label > span,
legend {
  padding: 0;
  color: var(--heading);
  font-size: 14px;
}

input,
select,
textarea {
  width: 100%;
}

input,
select {
  height: 42px;
}

.hint {
  margin: 0 0 4px;
  font-size: 13px;
}
</style>
