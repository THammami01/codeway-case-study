interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_ADMIN_API_URL?: string;
  readonly FIREBASE_AUTH_EMULATOR_HOST?: string;
}

// Tells ESLint that importing a .vue file gives a component.
declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent;
  export default component;
}
