<script setup lang="ts">
import type { ParameterType } from '@codeway/shared';

const text = defineModel<string>({ required: true });
const { placeholder = 'Value' } = defineProps<{
  type: ParameterType;
  placeholder?: string;
}>();

const JSON_PLACEHOLDER = '{"key": "value"}';

/** Keeps a number field's input as text, v-model would turn it into a number. */
function setText(event: Event) {
  text.value = (event.target as HTMLInputElement).value;
}
</script>

<template>
  <select v-if="type === 'boolean'" v-model="text">
    <option value="true">True</option>
    <option value="false">False</option>
  </select>
  <input
    v-else-if="type === 'number'"
    :value="text"
    type="number"
    step="any"
    :placeholder="placeholder"
    required
    @input="setText"
  />
  <textarea
    v-else
    v-model="text"
    :class="{ code: type === 'json' }"
    :placeholder="type === 'json' ? JSON_PLACEHOLDER : placeholder"
    :spellcheck="type !== 'json'"
    :required="type === 'json'"
  ></textarea>
</template>
