import { createRouter, createWebHistory } from 'vue-router'
import { getAccessToken } from '@/services/tokens'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/filhos' },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true },
    },
    {
      path: '/filhos',
      name: 'children',
      component: () => import('@/views/ChildrenView.vue'),
    },
    {
      path: '/filhos/:id',
      name: 'caderneta',
      component: () => import('@/views/CadernetaView.vue'),
      props: true,
    },
    { path: '/:pathMatch(.*)*', redirect: '/filhos' },
  ],
})

// Nega por padrão: qualquer rota não pública exige sessão (espelha o deny-by-default do backend).
router.beforeEach((to) => {
  if (!to.meta.public && !getAccessToken()) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.name === 'login' && getAccessToken()) {
    return { name: 'children' }
  }
  return true
})

export default router
