<script setup lang="ts">
import type { Parameter } from '@codeway/shared';
import { computed, ref, useTemplateRef, watch } from 'vue';
import { countryCount } from '../countries.ts';
import { firstLine, toText, TYPE_LABELS } from '../fields.ts';

const { parameter } = defineProps<{ parameter: Parameter }>();

const text = computed(() => String(parameter.value));
const preview = computed(() => firstLine(text.value));
const full = computed(() => toText(parameter.type, parameter.value));

const countries = computed(() => {
  const count = Object.keys(parameter.countryValues).length;
  return count === 0 ? '' : countryCount(count);
});

const root = useTemplateRef<HTMLElement>('root');
const line = useTemplateRef<HTMLElement>('line');
const open = ref(false);

function show() {
  const shown = line.value;
  open.value =
    preview.value !== text.value || (shown !== null && shown.scrollWidth > shown.clientWidth);
}

function hide() {
  open.value = false;
}

function hideOnEscape(event: KeyboardEvent) {
  if (event.key === 'Escape') hide();
}

function hideOnPointerElsewhere({ target }: PointerEvent) {
  if (!(target instanceof Node && root.value?.contains(target))) hide();
}

// While open, Escape or any click elsewhere closes it.
watch(open, (isOpen, _, onCleanup) => {
  if (!isOpen) return;
  document.addEventListener('keydown', hideOnEscape);
  document.addEventListener('pointerdown', hideOnPointerElsewhere);
  onCleanup(() => {
    document.removeEventListener('keydown', hideOnEscape);
    document.removeEventListener('pointerdown', hideOnPointerElsewhere);
  });
});
</script>

<template>
  <span ref="root" class="preview" @mouseenter="show" @mouseleave="hide" @click="show">
    <span v-if="text === ''" class="empty">Empty</span>
    <template v-else>
      <span ref="line" class="line" aria-hidden="true">{{ preview }}</span>
      <span class="full" :class="{ open, code: parameter.type === 'json' }">{{ full }}</span>
    </template>
    <span class="tag">{{ TYPE_LABELS[parameter.type] }}</span>
    <span v-if="countries" class="tag accent">{{ countries }}</span>
  </span>
</template>

<style scoped>
.preview {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  vertical-align: bottom;
}

.empty {
  color: var(--text-muted);
}

.line {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.full {
  &:not(.open) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  &.open {
    position: absolute;
    top: -9px;
    left: -13px;
    z-index: 10;
    width: max-content;
    min-width: calc(100% + 26px);
    max-width: min(480px, calc(100vw - 64px));
    padding: 8px 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: 0 12px 32px rgb(0 0 0 / 40%);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}
</style>
