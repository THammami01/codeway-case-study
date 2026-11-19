import { watch } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { authReady, currentUser } from './auth.ts';
import ParametersPage from './pages/ParametersPage.vue';
import SignInPage from './pages/SignInPage.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: ParametersPage },
    { path: '/signin', component: SignInPage },
    { path: '/:unknown(.*)*', redirect: '/' },
  ],
});

// Waits for Firebase, so a reload never flashes the sign-in page.
router.beforeEach(async (to) => {
  await authReady;
  const signedIn = currentUser.value !== null;
  if (to.path === '/signin') return signedIn ? '/' : true;
  return signedIn ? true : '/signin';
});

// Leaves the panel as soon as the session ends, also when signed out in another tab.
watch(currentUser, (user) => {
  if (user === null) void router.replace('/signin');
});
