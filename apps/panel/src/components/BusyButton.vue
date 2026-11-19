<script setup lang="ts">
defineProps<{
  busy: boolean;
  busyLabel: string;
  disabled?: boolean;
}>();
</script>

<template>
  <button :disabled="busy || disabled" :aria-busy="busy">
    <template v-if="busy">
      <span class="spinner" aria-hidden="true"></span>
      {{ busyLabel }}
    </template>
    <slot v-else />
  </button>
</template>
