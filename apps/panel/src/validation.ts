import { computed, nextTick, ref } from 'vue';
import type { z } from 'zod';

/** Errors appear after the first submit, then update as you type. */
export function useValidation<Output>(parse: () => z.ZodSafeParseResult<Output>) {
  const parsed = computed(parse);
  const submitted = ref(false);

  const errors = computed(() => {
    const found: Partial<Record<string, string>> = {};
    if (submitted.value) {
      for (const { path, message } of parsed.value.error?.issues ?? []) {
        found[String(path[0])] ??= message;
      }
    }
    return found;
  });

  /** Waits for the page to mark the invalid fields, then moves the cursor to the first one. */
  async function validate(form: HTMLFormElement | null): Promise<Output | undefined> {
    submitted.value = true;
    const result = parsed.value;
    if (result.success) return result.data;
    await nextTick();
    // Also includes fields outside the <form> tag that belong to it.
    const fields = [...(form?.elements ?? [])];
    const first = fields.find((field) => field.getAttribute('aria-invalid') === 'true');
    if (first instanceof HTMLElement) first.focus();
    return undefined;
  }

  function reset() {
    submitted.value = false;
  }

  return { errors, validate, reset };
}
