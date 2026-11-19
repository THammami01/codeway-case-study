<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { COUNTRIES, countryMatches, countryName, TOP_ECONOMIES } from '../countries.ts';
import { hasFinePointer } from '../pointer.ts';
import StrokeIcon from './StrokeIcon.vue';

const selected = defineModel<string[]>({ required: true });
const { inUse } = defineProps<{
  inUse: readonly string[];
}>();

const search = ref('');
const topEconomies = TOP_ECONOMIES.map(countryName).join(', ');
const helpShown = ref(false);
const collapsed = ref(new Set<string>());

function isOpen(label: string): boolean {
  return search.value.trim() !== '' || !collapsed.value.has(label);
}

function toggleGroup(label: string) {
  const next = new Set(collapsed.value);
  if (!next.delete(label)) next.add(label);
  collapsed.value = next;
}
const searchField = useTemplateRef<HTMLInputElement>('search-field');
const list = useTemplateRef<HTMLDivElement>('list');

/** The explanation at the top of the list. */
async function toggleHelp() {
  helpShown.value = !helpShown.value;
  if (helpShown.value) {
    await nextTick();
    list.value?.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function onToggle(event: ToggleEvent) {
  search.value = '';
  if (event.newState === 'open' && hasFinePointer()) {
    searchField.value?.focus();
  }
}

const groups = computed(() => {
  const shown = new Set<string>();
  /** Codes no earlier group has shown. */
  const take = (codes: readonly string[]) => {
    const fresh = codes.filter((code) => !shown.has(code));
    for (const code of fresh) shown.add(code);
    return fresh;
  };
  const all = COUNTRIES.map(({ code }) => code);
  return [
    { label: 'Selected', codes: take(all.filter((code) => selected.value.includes(code))) },
    { label: 'Used in your parameters', codes: take(inUse) },
    { label: 'Top 10 economies', codes: take(TOP_ECONOMIES) },
    { label: 'Other', codes: take(all) },
  ]
    .map(({ label, codes }) => ({
      label,
      countries: codes
        .map((code) => ({ code, name: countryName(code) }))
        .filter((country) => countryMatches(country, search.value))
        .toSorted((a, b) => a.name.localeCompare(b.name)),
    }))
    .filter(({ countries }) => countries.length > 0);
});

const shortcuts = computed(() =>
  [
    { label: 'Select all used', codes: inUse },
    { label: 'Select all top 10 economies', codes: TOP_ECONOMIES },
  ].map(({ label, codes }) => ({
    label,
    missing: codes.filter((code) => !selected.value.includes(code)),
  })),
);

function tick(codes: readonly string[]) {
  selected.value = [...selected.value, ...codes];
}
</script>

<template>
  <button class="dropdown open" type="button" popovertarget="country-picker">
    + Add countries
  </button>
  <div id="country-picker" class="panel floating" popover @toggle="onToggle">
    <div class="sheet-bar">
      <h3>Add countries</h3>
      <button
        class="link done"
        type="button"
        popovertarget="country-picker"
        popovertargetaction="hide"
      >
        Done
      </button>
    </div>
    <div class="search-row">
      <input
        ref="search-field"
        v-model="search"
        class="search"
        type="text"
        placeholder="Search countries"
        aria-label="Search countries"
        autocomplete="off"
        @keydown.enter.prevent
      />
      <button
        class="icon-button close"
        type="button"
        popovertarget="country-picker"
        popovertargetaction="hide"
        aria-label="Close"
      >
        <StrokeIcon d="m6 6 12 12M18 6 6 18" />
      </button>
    </div>
    <div class="shortcuts">
      <template v-for="shortcut in shortcuts" :key="shortcut.label">
        <button
          v-if="shortcut.missing.length > 0"
          class="link"
          type="button"
          @click="tick(shortcut.missing)"
        >
          {{ shortcut.label }}
        </button>
      </template>
      <span v-if="shortcuts.every(({ missing }) => missing.length === 0)" class="all-picked">
        All used countries and top 10 economies are selected
      </span>
      <button
        class="icon-button info"
        type="button"
        aria-label="What these mean"
        :aria-expanded="helpShown"
        aria-controls="country-picker-help"
        @click="toggleHelp"
      >
        <StrokeIcon d="M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18M12 11v5M12 8h.01" />
      </button>
    </div>
    <div ref="list" class="list">
      <!-- Inside the list, so it scrolls with it. -->
      <dl v-if="helpShown" id="country-picker-help" class="help">
        <dt>Selected</dt>
        <dd>Countries this parameter has its own value for.</dd>
        <dt>Used in your parameters</dt>
        <dd>
          Countries your saved parameters, this one included, have values for (i.e. the app's
          existing audiences). Those already selected show under Selected only.
        </dd>
        <dt>Top 10 economies</dt>
        <dd>
          The 10 largest economies by GDP (IMF, 2026): {{ topEconomies }}. Those in a group above
          show there only.
        </dd>
        <dt>Other</dt>
        <dd>Every other country.</dd>
      </dl>
      <div
        v-for="(group, index) in groups"
        :key="group.label"
        class="group"
        role="group"
        :aria-labelledby="`country-group-${index}`"
      >
        <div class="title">
          <button
            :id="`country-group-${index}`"
            class="fold"
            type="button"
            :aria-expanded="isOpen(group.label)"
            @click="toggleGroup(group.label)"
          >
            <StrokeIcon d="m9 6 6 6-6 6" :size="14" />
            {{ group.label }}
          </button>
        </div>
        <template v-if="isOpen(group.label)">
          <label v-for="{ code, name } in group.countries" :key="code">
            <input v-model="selected" type="checkbox" :value="code" />
            {{ name }} <span class="country-code">{{ code }}</span>
          </label>
        </template>
      </div>
      <p v-if="groups.length === 0" class="note">No country matches “{{ search }}”.</p>
    </div>
  </div>
</template>

<style scoped>
.open {
  width: 100%;
  height: 40px;
}

.panel {
  width: min(360px, calc(100vw - 32px));
  max-height: min(320px, calc(100dvh - 32px));

  &:popover-open {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
}

@media (pointer: fine) {
  @supports (anchor-name: --a) {
    .open {
      anchor-name: --country-picker;
    }

    .panel {
      position-anchor: --country-picker;
      inset: auto;
      top: anchor(bottom);
      left: anchor(left);
      width: anchor-size(width);
      margin: 4px 0;
      position-try-fallbacks: flip-block;
    }
  }

  .sheet-bar {
    display: none;
  }
}

.search-row {
  display: flex;
  flex: none;
  gap: 4px;
  align-items: center;
}

.search {
  flex: 1;
  min-width: 0;
  height: 36px;
}

.list {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.group + .group {
  margin-top: 6px;
  border-top: 1px solid var(--border);
}

.title {
  display: flex;
  align-items: center;
  padding: 4px 8px 2px;
  color: var(--heading);
  font-size: 12px;
}

.fold {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;

  & svg {
    transition: rotate 0.15s ease;
  }

  &[aria-expanded='true'] svg {
    rotate: 90deg;
  }
}

.shortcuts {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 4px 16px;
  align-items: center;
  padding-inline: 8px;
  font-size: 13px;
}

.all-picked {
  color: var(--text-muted);
}

.info {
  width: 28px;
  height: 28px;
  margin-left: auto;
}

.help {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 12px;
  margin: 0 0 6px;
  padding: 10px 12px;
  border-radius: var(--radius);
  background: var(--hover);
  font-size: 12px;

  & dt {
    color: var(--text);
    font-weight: 500;
  }

  & dd {
    margin: 0;
    color: var(--heading);
  }
}

label {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;

  &:hover {
    background: var(--hover);
  }
}

.note {
  padding: 8px;
}

/* A full-screen sheet on touch screens was needed as the keyboard misplaced the menu tied to the dropdown. */
@media (pointer: coarse) {
  .panel {
    inset: 0;
    width: auto;
    height: auto;
    max-height: none;
    margin: 0;
    padding: max(12px, env(safe-area-inset-top)) var(--gutter) env(safe-area-inset-bottom);
    border: 0;
    border-radius: 0;
    box-shadow: none;
    translate: 0 100%;
    transition:
      translate 0.25s ease,
      display 0.25s allow-discrete,
      overlay 0.25s allow-discrete;

    &:popover-open {
      translate: none;

      @starting-style {
        translate: 0 100%;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }

  .sheet-bar {
    display: flex;
    flex: none;
    justify-content: space-between;
    align-items: center;

    & h3 {
      margin: 0;
      font-size: 17px;
      font-weight: 600;
    }
  }

  .done {
    font-size: 16px;
    font-weight: 600;
    text-decoration: none;
  }

  .close {
    display: none;
  }

  .search {
    height: 40px;
  }

  label {
    padding-block: 10px;
    font-size: 16px;
  }
}
</style>
