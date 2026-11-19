<script setup lang="ts">
import {
  createParameterInputSchema,
  PARAMETER_TYPES,
  type Parameter,
  type ParameterType,
} from '@codeway/shared';
import { ref, useTemplateRef, watch } from 'vue';
import { api, errorMessage } from '../api.ts';
import { emptyText, fromText, TYPE_LABELS } from '../fields.ts';
import { useValidation } from '../validation.ts';
import BusyButton from './BusyButton.vue';
import ValueInput from './ValueInput.vue';

const emit = defineEmits<{ created: [parameter: Parameter] }>();

// The fields are in other table cells, so they link to this form by its ID.
const FORM = 'add-parameter';

const form = useTemplateRef<HTMLFormElement>('form');
const key = ref('');
const type = ref<ParameterType>('string');
const text = ref('');
const description = ref('');
const saving = ref(false);
const error = ref('');

const { errors, validate, reset } = useValidation(() =>
  createParameterInputSchema.safeParse({
    key: key.value,
    type: type.value,
    value: fromText(type.value, text.value),
    description: description.value,
  }),
);

watch(type, (newType) => {
  text.value = emptyText(newType);
});

async function add() {
  error.value = '';
  const input = await validate(form.value);
  if (!input) return;

  saving.value = true;
  try {
    emit('created', await api.createParameter(input));
    key.value = '';
    text.value = emptyText(type.value);
    description.value = '';
    reset();
  } catch (caught) {
    error.value = errorMessage(caught);
  } finally {
    saving.value = false;
  }
}

/** Leaving the row empty means the admin moved on, so hide its problems. */
function onFocusOut(event: FocusEvent) {
  const row = event.currentTarget as HTMLElement;
  if (event.relatedTarget instanceof Node && row.contains(event.relatedTarget)) return;
  const empty =
    key.value.trim() === '' && text.value.trim() === '' && description.value.trim() === '';
  if (empty) reset();
}
</script>

<template>
  <tr @focusout="onFocusOut">
    <td>
      <div class="key-type joined">
        <input
          v-model="key"
          :form="FORM"
          placeholder="New Parameter"
          aria-label="New parameter key"
          maxlength="64"
          autocomplete="off"
          spellcheck="false"
          :aria-invalid="errors.key !== undefined"
          :aria-describedby="errors.key && 'new-key-error'"
        />
        <select v-model="type" :form="FORM" aria-label="Value type">
          <option v-for="option in PARAMETER_TYPES" :key="option" :value="option">
            {{ TYPE_LABELS[option] }}
          </option>
        </select>
      </div>
      <p v-if="errors.key" id="new-key-error" class="field-error">{{ errors.key }}</p>
    </td>
    <td>
      <ValueInput
        v-model="text"
        :type="type"
        :form="FORM"
        placeholder="Default value"
        aria-label="Default value"
        rows="1"
        :aria-invalid="errors.value !== undefined"
        :aria-describedby="errors.value && 'new-value-error'"
      />
      <p v-if="errors.value" id="new-value-error" class="field-error">{{ errors.value }}</p>
    </td>
    <td colspan="2">
      <input
        v-model="description"
        :form="FORM"
        placeholder="Description"
        aria-label="New parameter description"
        maxlength="200"
      />
    </td>
    <td class="actions">
      <form :id="FORM" ref="form" novalidate @submit.prevent="add">
        <BusyButton class="button add" type="submit" :busy="saving" busy-label="ADDING…">
          ADD
        </BusyButton>
      </form>
    </td>
  </tr>
  <tr v-if="error">
    <td colspan="5" class="error" role="alert">{{ error }}</td>
  </tr>
</template>

<style scoped>
input,
select,
textarea {
  width: 100%;
  font-size: 14px;
}

input,
select,
.add {
  height: 40px;
}

textarea {
  display: block;
  max-height: 160px;
  padding-block: 9px;
  line-height: 20px;
  field-sizing: content;
  resize: none;
}

.key-type {
  display: flex;
}

.key-type > :first-child {
  min-width: 0;
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.key-type > :last-child {
  flex: none;
  width: auto;
  margin-left: -1px;
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

.error {
  color: var(--danger);
  font-size: 14px;
}
</style>
