<script setup lang="ts">
import type { Difference } from '../differences.ts';

const { differences } = defineProps<{ differences: Difference[] }>();
</script>

<template>
  <table>
    <thead>
      <tr>
        <th></th>
        <th>Theirs</th>
        <th>Yours</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="line in differences" :key="line.label">
        <th>{{ line.label }}</th>
        <td
          v-for="side in ['theirs', 'yours'] as const"
          :key="side"
          :class="{ code: line.code && line[side] !== undefined }"
        >
          <template v-if="line.pieces">
            <span
              v-for="(piece, index) in line.pieces[side]"
              :key="index"
              :class="{ [side === 'theirs' ? 'removed' : 'added']: piece.changed }"
              >{{ piece.text }}</span
            >
          </template>
          <template v-else-if="line[side] !== undefined">{{ line[side] }}</template>
          <span v-else class="none">None</span>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
table {
  width: 100%;
  margin-bottom: 18px;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 14px;
}

th,
td {
  padding: 8px;
  border-bottom: 1px solid var(--border);
  text-align: left;
  vertical-align: top;
  overflow-wrap: anywhere;
}

thead th {
  color: var(--heading);
  font-weight: 400;
}

tbody th {
  width: 20%;
  color: var(--text-muted);
  font-weight: 400;
}

td.code {
  white-space: pre-wrap;
}

.removed,
.added {
  border-radius: 3px;
}

.removed {
  background: color-mix(in srgb, var(--danger) 25%, transparent);
}

.added {
  background: color-mix(in srgb, #2fbf71 25%, transparent);
}

.none {
  color: var(--text-muted);
}
</style>
