<script setup lang="ts">
import { ref } from 'vue';
import { currentUser, signOut } from '../auth.ts';
import BusyButton from './BusyButton.vue';

const signingOut = ref(false);

async function onSignOut() {
  signingOut.value = true;
  try {
    await signOut();
  } finally {
    signingOut.value = false;
  }
}
</script>

<template>
  <header class="header">
    <img class="logo" src="/logo.svg" alt="Codeway" width="44" height="27" />
    <button class="account" type="button" popovertarget="account-menu" aria-label="Account">
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.4 0-8 2.2-8 5v1.5c0 .8.7 1.5 1.5 1.5h13c.8 0 1.5-.7 1.5-1.5V19c0-2.8-3.6-5-8-5Z"
        />
      </svg>
      <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true">
        <path fill="currentColor" d="M0 0h10L5 6Z" />
      </svg>
    </button>
    <div id="account-menu" class="menu floating" popover>
      <p class="email">{{ currentUser?.email }}</p>
      <BusyButton
        class="sign-out"
        type="button"
        :busy="signingOut"
        busy-label="Signing out…"
        @click="onSignOut"
      >
        Sign out
      </BusyButton>
    </div>
  </header>
</template>

<style scoped>
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: max(18px, env(safe-area-inset-top)) var(--gutter) 18px;
}

.logo {
  display: block;
  width: 44px;
  height: auto;

  @media (max-width: 720px) {
    width: 56px;
  }
}

.account {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border: 0;
  border-radius: var(--radius);
  background: none;
  color: #fff;
}

.menu {
  inset: 64px var(--gutter) auto auto;
  min-width: 220px;
  margin: 0;
}

.email {
  margin: 0;
  padding: 8px 12px;
  color: var(--text-muted);
  font-size: 14px;
  overflow-wrap: anywhere;
}

.sign-out {
  width: 100%;
  padding: 8px 12px;
  border: 0;
  border-radius: 4px;
  background: none;
  text-align: left;

  &:hover {
    background: var(--hover);
  }

  &:disabled {
    cursor: progress;
  }
}
</style>
