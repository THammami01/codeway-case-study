import type { Parameter } from '@codeway/shared';
import { onMounted, ref } from 'vue';
import { api, hasCode } from './api.ts';

/** Reloads the parameter when a window opens, in case someone changed or deleted it. */
export function useFreshParameter(
  current: () => Parameter,
  { onNewer, onGone }: { onNewer: (parameter: Parameter) => void; onGone: () => void },
) {
  const gone = ref(false);
  onMounted(async () => {
    try {
      const fresh = await api.getParameter(current().key);
      if (fresh.version !== current().version) onNewer(fresh);
    } catch (caught) {
      // If the reload fails for another reason (e.g. offline), keep the table's copy.
      // That's totally safe as saving still checks the version.
      if (hasCode(caught, 'NOT_FOUND')) {
        gone.value = true;
        onGone();
      }
    }
  });
  return gone;
}
