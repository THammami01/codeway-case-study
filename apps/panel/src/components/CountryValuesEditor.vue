<script setup lang="ts">
import type { ParameterType } from '@codeway/shared';
import { computed, ref } from 'vue';
import { countryName } from '../countries.ts';
import { rowsFor, type CountryField } from '../fields.ts';
import CountryPicker from './CountryPicker.vue';
import ValueInput from './ValueInput.vue';
import StrokeIcon from './StrokeIcon.vue';

const fields = defineModel<CountryField[]>({ required: true });
const { type, startText, inUse } = defineProps<{
  type: ParameterType;
  startText: string;
  inUse: readonly string[];
}>();

const sorted = computed(() =>
  fields.value.toSorted((a, b) => countryName(a.country).localeCompare(countryName(b.country))),
);

const countries = computed({
  get: () => fields.value.map((field) => field.country),
  set: (codes: string[]) => {
    const kept = fields.value.filter((field) => codes.includes(field.country));
    const added = codes
      .filter((code) => !kept.some((field) => field.country === code))
      .map((country) => ({ country, text: startText }));
    fields.value = [...kept, ...added];
  },
});

function setText(country: string, text: string) {
  fields.value = fields.value.map((field) =>
    field.country === country ? { ...field, text } : field,
  );
}

function remove(country: string) {
  fields.value = fields.value.filter((field) => field.country !== country);
}

const confirmingRemoveAll = ref(false);

function removeAll() {
  fields.value = [];
  confirmingRemoveAll.value = false;
}
</script>

<template>
  <CountryPicker v-model="countries" :in-use="inUse" />
  <div class="toolbar">
    <slot />
    <div v-if="fields.length > 0" class="remove-all">
      <button
        v-if="!confirmingRemoveAll"
        class="link danger"
        type="button"
        @click="confirmingRemoveAll = true"
      >
        Remove all
      </button>
      <p v-else class="note" role="alert">
        Remove all {{ fields.length }} countries and their values? Nothing is saved until you click
        Save.
        <span class="choices">
          <button class="link danger" type="button" @click="removeAll">Remove all</button>
          <button class="link" type="button" @click="confirmingRemoveAll = false">Keep</button>
        </span>
      </p>
    </div>
  </div>
  <p v-if="fields.length === 0" class="note">No country has its own value yet.</p>
  <ul v-else>
    <li v-for="field in sorted" :key="field.country">
      <span class="country">
        <span>
          {{ countryName(field.country) }} <span class="country-code">{{ field.country }}</span>
        </span>
        <span v-if="field.text === startText" class="tag">Default</span>
        <span v-else class="tag accent">Edited</span>
      </span>
      <ValueInput
        :model-value="field.text"
        :type="type"
        :aria-label="`Value for ${countryName(field.country)}`"
        :rows="rowsFor(field.text, 2, 8)"
        @update:model-value="setText(field.country, $event)"
      />
      <span class="row-buttons">
        <button
          v-if="field.text !== startText"
          class="icon-button"
          type="button"
          :aria-label="`Reset ${countryName(field.country)} to the default value`"
          :title="`Reset to the default value`"
          @click="setText(field.country, startText)"
        >
          <StrokeIcon d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" />
        </button>
        <button
          class="icon-button remove"
          type="button"
          :aria-label="`Remove ${countryName(field.country)}`"
          @click="remove(field.country)"
        >
          <StrokeIcon d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
        </button>
      </span>
    </li>
  </ul>
</template>

<style scoped>
.toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px 12px;
  align-items: start;
  margin-bottom: 12px;
}

.remove-all {
  grid-row: 1;
  grid-column: 2;
  padding-top: 8px;
  font-size: 14px;
  text-align: right;

  &:has(.note) {
    grid-row: 2;
    grid-column: 1 / -1;
    padding-top: 0;
  }
}

.danger {
  color: var(--danger);
}

.choices {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
  margin-top: 6px;
  font-size: 14px;
}

ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.country {
  display: grid;
  gap: 4px;
  justify-items: start;
}

.row-buttons {
  display: flex;
  justify-content: flex-start;
  gap: 2px;
  width: 66px;
}

li {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
}

input,
select,
textarea {
  width: 100%;
}

input,
select {
  height: 40px;
}

.remove:hover {
  color: var(--danger);
}

@media (max-width: 520px) {
  li {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .country {
    display: flex;
    flex-wrap: wrap;
    grid-column: 1 / -1;
    gap: 4px 8px;
    align-items: center;
  }
}
</style>
