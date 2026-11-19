<script setup lang="ts">
import type { Parameter } from '@codeway/shared';
import { computed, onMounted, ref } from 'vue';
import { api, errorMessage } from '../api.ts';
import AddParameterRow from '../components/AddParameterRow.vue';
import AppHeader from '../components/AppHeader.vue';
import DeleteParameterDialog from '../components/DeleteParameterDialog.vue';
import EditParameterDialog from '../components/EditParameterDialog.vue';
import ValuePreview from '../components/ValuePreview.vue';
import { countriesInUse } from '../countries.ts';

const LABELS = {
  key: 'Parameter Key',
  value: 'Value',
  description: 'Description',
  createdAt: 'Create Date',
};

/** As in the design: "10/05/2021 01:58". */
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const parameters = ref<Parameter[]>([]);
const loading = ref(true);
const loadError = ref('');
const newestFirst = ref(true);
const editing = ref<Parameter>();
const deleting = ref<Parameter>();

const inUse = computed(() => countriesInUse(parameters.value));

const sorted = computed(() =>
  parameters.value.toSorted(
    (a, b) => (newestFirst.value ? -1 : 1) * a.createdAt.localeCompare(b.createdAt),
  ),
);

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    parameters.value = await api.listParameters();
  } catch (error) {
    loadError.value = errorMessage(error);
  } finally {
    loading.value = false;
  }
}

function add(parameter: Parameter) {
  parameters.value = [...parameters.value, parameter];
}

function remove(key: string) {
  parameters.value = parameters.value.filter((p) => p.key !== key);
}

function replace(parameter: Parameter) {
  parameters.value = parameters.value.map((p) => (p.key === parameter.key ? parameter : p));
}

function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso)).replace(',', '');
}

onMounted(load);
</script>

<template>
  <AppHeader />
  <main class="page">
    <table>
      <colgroup>
        <col class="key-column" />
        <col class="value-column" />
        <col />
        <col class="date-column" />
        <col class="actions-column" />
      </colgroup>
      <thead>
        <tr>
          <th>{{ LABELS.key }}</th>
          <th>{{ LABELS.value }}</th>
          <th>{{ LABELS.description }}</th>
          <th :aria-sort="newestFirst ? 'descending' : 'ascending'">
            <button class="sort" type="button" @click="newestFirst = !newestFirst">
              {{ LABELS.createdAt }} {{ newestFirst ? '↓' : '↑' }}
            </button>
          </th>
          <th aria-label="Actions"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="loading || loadError || parameters.length === 0" class="status">
          <td colspan="5">
            <template v-if="loading">
              <span class="spinner" aria-hidden="true"></span>Loading parameters…
            </template>
            <template v-else-if="loadError">
              {{ loadError }}
              <button class="link retry" type="button" @click="load">Try again</button>
            </template>
            <template v-else>No parameters yet. Add the first one below.</template>
          </td>
        </tr>
        <tr v-for="parameter in sorted" :key="parameter.key">
          <td :data-label="LABELS.key" class="key" :title="parameter.key">{{ parameter.key }}</td>
          <td :data-label="LABELS.value" class="value">
            <ValuePreview :parameter="parameter" />
          </td>
          <td :data-label="LABELS.description" class="description" :title="parameter.description">
            {{ parameter.description }}
          </td>
          <td :data-label="LABELS.createdAt" class="date">{{ formatDate(parameter.createdAt) }}</td>
          <td>
            <div class="buttons">
              <button class="button edit" type="button" @click="editing = parameter">Edit</button>
              <button class="button delete" type="button" @click="deleting = parameter">
                Delete
              </button>
            </div>
          </td>
        </tr>
      </tbody>
      <tfoot>
        <AddParameterRow @created="add" />
      </tfoot>
    </table>
    <EditParameterDialog
      v-if="editing"
      :parameter="editing"
      :countries-in-use="inUse"
      @updated="replace"
      @deleted="remove"
      @close="editing = undefined"
    />
    <DeleteParameterDialog
      v-if="deleting"
      :parameter="deleting"
      @updated="replace"
      @deleted="remove"
      @close="deleting = undefined"
    />
  </main>
</template>

<style scoped>
.page {
  --button-width: 84px;

  padding: 12px var(--gutter) 48px;
  overflow-x: clip;
}

/* Separate borders, so the lines stay on the cells while the titles and add row stick. */
table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
  font-size: 15px;
}

.key-column,
.value-column {
  width: 20%;
}

.date-column {
  width: 15%;
}

.actions-column {
  width: calc(2 * var(--button-width) + 8px + 12px);
}

/* :deep() reaches the add row's cells too. */
th,
:deep(td) {
  padding: 8px 16px 8px 0;
  text-align: left;
  vertical-align: middle;
}

th {
  padding-bottom: 12px;
  color: var(--heading);
  font-size: clamp(18px, 1.5vw, 28px);
  font-weight: 400;
}

.sort {
  padding: 0;
  border: 0;
  background: none;
}

.key {
  overflow-wrap: anywhere;
}

.buttons {
  display: grid;
  grid-template-columns: repeat(2, var(--button-width));
  gap: 8px;
}

tfoot :deep(.button.add) {
  width: 100%;
}

tfoot {
  position: sticky;
  bottom: 0;
  z-index: 1;
  background: var(--bg-end);
}

.status td {
  padding: 24px 0;
  color: var(--text-muted);
}

.retry {
  margin-left: 8px;
}

@media (min-width: 901px) {
  table {
    width: calc(100% + 24px);
    margin-inline: -12px;
  }

  th:first-child,
  :deep(td:first-child) {
    padding-left: 12px;
  }

  th:last-child,
  :deep(td:last-child) {
    padding-right: 12px;
  }

  thead {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--bg);
  }

  th {
    border-bottom: 1px solid var(--border);
  }

  tbody tr:not(.status) td {
    padding-block: 12px;
    border-bottom: 1px solid var(--border);

    &:not(.value) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  tbody tr:last-child td {
    border-bottom: 0;
  }

  tbody tr:not(.status):hover {
    background: var(--surface);
  }

  .key {
    font-weight: 500;
  }

  .description,
  .date {
    color: var(--heading);
  }

  .date {
    font-variant-numeric: tabular-nums;
  }

  tfoot :deep(tr:first-child > td) {
    padding-top: 20px;
    vertical-align: top;
  }

  tfoot :deep(tr:first-child > td:first-child) {
    position: relative;
  }

  tfoot :deep(tr:first-child > td:first-child)::before {
    content: '';
    position: absolute;
    inset: 0 -100vw auto;
    border-top: 1px solid var(--border);
  }

  tfoot :deep(tr:last-child > td) {
    padding-bottom: 16px;
  }
}

@media (max-width: 900px) {
  table,
  thead,
  tfoot,
  :deep(tr),
  :deep(td) {
    display: block;
  }

  th:not([aria-sort]) {
    display: none;
  }

  th[aria-sort] {
    display: block;
    padding: 0 0 12px;
    font-size: 16px;
    text-align: right;
  }

  tbody {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
  }

  .status {
    grid-column: 1 / -1;
  }

  .page {
    padding-bottom: 0;
  }

  tfoot {
    margin: 16px calc(-1 * var(--gutter)) 0;
    padding: 12px var(--gutter) max(16px, env(safe-area-inset-bottom));
    box-shadow: 0 -1px var(--border);
  }

  tbody tr:not(.status) {
    display: flex;
    flex-direction: column;
    padding: 12px 16px;
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--surface);
  }

  tbody td:last-child {
    margin-top: auto;
  }

  :deep(td) {
    padding: 3px 0;
  }

  tfoot :deep(tr:first-child) {
    display: grid;
    grid-template-columns: 1fr var(--button-width);
    gap: 8px;
  }

  tfoot :deep(tr:first-child > td) {
    padding: 0;
  }

  tfoot :deep(tr:first-child > td:nth-child(-n + 2)) {
    grid-column: 1 / -1;
  }

  td[data-label]::before {
    content: attr(data-label) ': ';
    font-weight: 600;
  }

  td[data-label]:empty {
    display: none;
  }

  .buttons {
    justify-content: center;
    padding-top: 8px;
  }
}
</style>
