<script setup lang="ts">
import type { Parameter } from '@codeway/shared';
import { ref } from 'vue';
import { api, conflictIn, errorMessage, hasCode } from '../api.ts';
import { useFreshParameter } from '../fresh-parameter.ts';
import BaseDialog from './BaseDialog.vue';
import BusyButton from './BusyButton.vue';

const { parameter } = defineProps<{ parameter: Parameter }>();
const emit = defineEmits<{
  deleted: [key: string];
  updated: [parameter: Parameter];
  close: [];
}>();

const target = ref(parameter);
const deleting = ref(false);
const error = ref('');

const gone = useFreshParameter(() => target.value, {
  onNewer: (fresh) => {
    target.value = fresh;
    emit('updated', fresh);
  },
  onGone: () => {
    emit('deleted', parameter.key);
  },
});

async function confirmDelete() {
  deleting.value = true;
  error.value = '';
  try {
    // Sends the version the admin saw, so a newer change is never deleted unseen.
    await api.deleteParameter(target.value.key, target.value.version);
    finish();
  } catch (caught) {
    if (hasCode(caught, 'NOT_FOUND')) {
      finish(); // Someone else already deleted it.
      return;
    }
    const theirs = conflictIn(caught);
    if (theirs) {
      target.value = theirs;
      emit('updated', theirs);
    }
    error.value = errorMessage(caught) + (theirs ? '. The list now shows their version.' : '');
  } finally {
    deleting.value = false;
  }
}

function finish() {
  emit('deleted', target.value.key);
  emit('close');
}
</script>

<template>
  <BaseDialog @close="emit('close')">
    <h2>Delete {{ target.key }}?</h2>
    <p v-if="gone" role="alert">Someone else already deleted this parameter.</p>
    <p v-else>Apps stop receiving it, in every country.</p>
    <p v-if="error" class="error" role="alert">
      <strong>{{ error }}</strong>
    </p>
    <form method="dialog" class="actions">
      <button class="button cancel">{{ gone ? 'Close' : 'Cancel' }}</button>
      <BusyButton
        v-if="!gone"
        class="button delete"
        type="button"
        :busy="deleting"
        busy-label="Deleting…"
        @click="confirmDelete"
      >
        Delete
      </BusyButton>
    </form>
  </BaseDialog>
</template>
