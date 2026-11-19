/** True with a mouse. On touch screens we skip auto-focus, so the keyboard doesn't pop up. */
export function hasFinePointer(): boolean {
  return matchMedia('(pointer: fine)').matches;
}
