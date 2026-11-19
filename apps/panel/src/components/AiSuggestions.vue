<script setup lang="ts">
import type { ParameterType, ParameterValue } from '@codeway/shared';
import { computed, ref } from 'vue';
import { api, errorMessage } from '../api.ts';
import { countryName } from '../countries.ts';
import { toText } from '../fields.ts';

const { parameterKey, type, defaultValue, description, countries, blockedBy } = defineProps<{
  parameterKey: string;
  type: ParameterType;
  defaultValue: unknown;
  description: string;
  countries: readonly string[];
  blockedBy: string | undefined;
}>();
const emit = defineEmits<{ accept: [values: Record<string, ParameterValue>] }>();

const asking = ref(false);
const error = ref('');
const proposals = ref<Record<string, ParameterValue>>();
const chosen = ref<string[]>([]);
const count = computed(() => Object.keys(proposals.value ?? {}).length);
const sortedProposals = computed(() =>
  Object.entries(proposals.value ?? {})
    .map(([code, value]) => ({ code, name: countryName(code), text: toText(type, value) }))
    .toSorted((a, b) => a.name.localeCompare(b.name)),
);
const asked = ref<string[]>([]);
const unchanged = computed(() =>
  asked.value
    .filter((code) => !(code in (proposals.value ?? {})))
    .map(countryName)
    .toSorted((a, b) => a.localeCompare(b)),
);
const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

async function ask() {
  asking.value = true;
  error.value = '';
  proposals.value = undefined;
  asked.value = [...countries];
  try {
    const { suggestions } = await api.suggestValues(parameterKey, {
      value: defaultValue,
      description,
      countries: [...countries],
    });
    proposals.value = suggestions;
    chosen.value = Object.keys(suggestions);
  } catch (caught) {
    error.value = errorMessage(caught);
  } finally {
    asking.value = false;
  }
}

function add() {
  const accepted = Object.entries(proposals.value ?? {}).filter(([code]) =>
    chosen.value.includes(code),
  );
  emit('accept', Object.fromEntries(accepted));
  proposals.value = undefined;
}
</script>

<template>
  <div class="ai">
    <button
      class="ask"
      type="button"
      :disabled="asking || blockedBy !== undefined || countries.length === 0"
      @click="ask"
    >
      <template v-if="asking">Asking the AI…</template>
      <template v-else-if="countries.length === 0">✨ Suggest values with AI</template>
      <template v-else>
        ✨ Suggest values for
        {{ countries.length === 1 ? '1 country' : `${countries.length} countries` }} with AI
      </template>
    </button>
    <p v-if="blockedBy" class="note">{{ blockedBy }}</p>
    <p v-else-if="countries.length === 0" class="note">
      Add countries first: the AI fills in the ones that still have the default value.
    </p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <section v-if="proposals" class="review" aria-label="AI suggestions">
      <template v-if="count > 0">
        <p class="note">
          Check each suggestion. Only the ones you add are kept, and nothing is saved until you
          click Save.
        </p>
        <label v-for="{ code, name, text } in sortedProposals" :key="code" class="proposal">
          <input v-model="chosen" type="checkbox" :value="code" />
          <span>{{ name }}</span>
          <span class="value" :class="{ code: type === 'json' }">{{ text }}</span>
        </label>
      </template>
      <p v-else class="note">
        No suggestions: the AI found nothing to change for the countries it checked.
      </p>
      <p v-if="count > 0 && unchanged.length > 0" class="note">
        No change needed for {{ listFormat.format(unchanged) }}: the default already suits
        {{ unchanged.length === 1 ? 'it' : 'them' }}.
      </p>
      <div class="actions">
        <button class="button cancel" type="button" @click="proposals = undefined">
          {{ count > 0 ? 'Discard' : 'OK' }}
        </button>
        <button
          v-if="count > 0"
          class="button add"
          type="button"
          :disabled="chosen.length === 0"
          @click="add"
        >
          Add {{ chosen.length }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ai {
  display: contents;
}

.ai > :not(.ask) {
  grid-column: 1 / -1;
}

.ask {
  justify-self: start;
  padding: 8px 14px;
  border: 0;
  border-radius: var(--radius);
  background: rgb(98 123 249 / 15%);
  color: #c3ccff;
  font-size: 14px;
  font-weight: 500;

  &:hover:not(:disabled) {
    background: rgb(98 123 249 / 25%);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.error {
  margin: 0;
  color: var(--danger);
  font-size: 14px;
}

.review {
  display: grid;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.proposal {
  display: grid;
  grid-template-columns: auto 140px minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  cursor: pointer;

  @media (max-width: 520px) {
    grid-template-columns: auto minmax(0, 1fr);
    row-gap: 4px;
  }
}

.value {
  overflow-wrap: anywhere;

  &.code {
    white-space: pre-wrap;
  }

  @media (max-width: 520px) {
    grid-column: 2;
  }
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
