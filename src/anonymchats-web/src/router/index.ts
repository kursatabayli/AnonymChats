import { createRouter, createWebHistory } from 'vue-router';
import ChatView from '../views/ChatView.vue';
import HomeView from '../views/HomeView.vue';
import NotFoundView from '../views/NotFoundView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
      meta: { title: 'AnonymChats — Anonymous Encrypted Chat' },
    },
    {
      path: '/chat',
      name: 'chat',
      component: ChatView,
      meta: { title: 'AnonymChats — Chat' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: NotFoundView,
      meta: { title: 'AnonymChats — Page Not Found' },
    },
  ],
});

router.afterEach((to) => {
  const title = to.meta.title;
  if (typeof title === 'string') {
    document.title = title;
  }
});

export default router;
