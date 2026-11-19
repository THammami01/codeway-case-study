<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue';
import { hasFinePointer } from '../pointer.ts';

const emit = defineEmits<{ close: [] }>();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');

/** On a touch screen the dialog takes the focus, so the keyboard doesn't cover it at once. */
const focusFirstField = hasFinePointer();

onMounted(() => {
  dialog.value?.showModal();
});
</script>

<template>
  <dialog ref="dialog" :autofocus="!focusFirstField" @close="emit('close')">
    <slot />
  </dialog>
</template>

<style scoped>
dialog {
  width: min(420px, calc(100% - 32px));
  max-height: calc(100dvh - 32px);
  overflow: auto;
  padding: 24px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text);

  &:focus {
    outline: none;
  }

  &::backdrop {
    background: rgb(0 0 0 / 60%);
  }
}

:slotted(h2) {
  margin: 0 0 16px;
  font-size: 20px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

:slotted(p) {
  margin: 0 0 16px;
  color: var(--text-muted);
}

:slotted(.error) {
  color: var(--danger);
}

:slotted(.actions) {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

:slotted(.actions .button) {
  padding: 8px 18px;
}
</style>
