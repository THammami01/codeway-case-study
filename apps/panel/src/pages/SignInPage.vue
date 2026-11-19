<script setup lang="ts">
import { FirebaseError } from 'firebase/app';
import { reactive, ref, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';
import { z } from 'zod';
import { NotAdminError, signIn } from '../auth.ts';
import BusyButton from '../components/BusyButton.vue';
import { useValidation } from '../validation.ts';

const signInSchema = z.object({
  email: z
    .string()
    .min(1, 'Enter your e-mail address.')
    .pipe(z.email('Enter a valid e-mail address.')),
  password: z.string().min(1, 'Enter your password.'),
});

const ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Wrong e-mail or password.',
  'auth/user-disabled': 'This account is disabled.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment, then try again.',
  'auth/network-request-failed': "Can't reach the sign-in service. Check your connection.",
};

const router = useRouter();
const form = useTemplateRef<HTMLFormElement>('form');
const credentials = reactive({ email: '', password: '' });
const { errors: fieldErrors, validate } = useValidation(() => signInSchema.safeParse(credentials));
const signingIn = ref(false);
const error = ref('');
const year = new Date().getFullYear();

async function submit() {
  error.value = '';
  const data = await validate(form.value);
  if (!data) return;
  signingIn.value = true;
  try {
    await signIn(data.email, data.password);
    await router.replace('/');
  } catch (caught) {
    error.value = errorMessage(caught);
  } finally {
    signingIn.value = false;
  }
}

function errorMessage(caught: unknown): string {
  if (caught instanceof NotAdminError) return "This account doesn't have access to the panel.";
  const message = caught instanceof FirebaseError ? ERROR_MESSAGES[caught.code] : undefined;
  return message ?? 'Sign-in failed. Please try again.';
}
</script>

<template>
  <main class="sign-in">
    <img class="logo" src="/logo.svg" alt="Codeway" width="260" height="158" />
    <h1>Please sign in</h1>
    <form ref="form" class="joined" novalidate @submit.prevent="submit">
      <input
        v-model="credentials.email"
        type="email"
        placeholder="E-mail address"
        aria-label="E-mail address"
        autocomplete="username"
        autofocus
        :aria-invalid="fieldErrors.email !== undefined"
        :aria-describedby="fieldErrors.email && 'email-error'"
      />
      <input
        v-model="credentials.password"
        type="password"
        placeholder="Password"
        aria-label="Password"
        autocomplete="current-password"
        :aria-invalid="fieldErrors.password !== undefined"
        :aria-describedby="fieldErrors.password && 'password-error'"
      />
      <p v-if="fieldErrors.email" id="email-error" class="field-error">{{ fieldErrors.email }}</p>
      <p v-if="fieldErrors.password" id="password-error" class="field-error">
        {{ fieldErrors.password }}
      </p>
      <BusyButton class="submit" type="submit" :busy="signingIn" busy-label="Signing in…">
        Sign in
      </BusyButton>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </form>
    <footer>Codeway © {{ year }}</footer>
  </main>
</template>

<style scoped>
.sign-in {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: min(100%, 366px);
  margin: 0 auto;
  padding: clamp(40px, 12vh, 118px) 16px 40px;
  text-align: center;
}

.logo {
  width: min(260px, 75%);
  height: auto;
}

h1 {
  margin: clamp(32px, 7vh, 64px) 0 20px;
  color: #6866a8;
  font-size: 24px;
  font-weight: 400;
}

form {
  display: flex;
  flex-direction: column;
  width: 100%;
}

input {
  height: 48px;

  &:first-of-type {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }

  &:last-of-type {
    margin-top: -1px;
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }
}

.submit {
  height: 52px;
  margin-top: 12px;
  border: 0;
  border-radius: var(--radius);
  background: linear-gradient(45deg, #3f55c7, #5e78f4);
  color: #fff;
  font-weight: 600;

  &:hover:not(:disabled) {
    filter: brightness(1.1);
  }

  &:disabled {
    cursor: progress;
    opacity: 0.7;
  }
}

.error {
  margin: 16px 0 0;
  color: var(--danger);
  font-size: 14px;
}

footer {
  margin-top: 80px;
  color: var(--text-muted);
  font-size: 15px;
}
</style>
