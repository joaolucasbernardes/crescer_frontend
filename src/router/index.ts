import { createRouter, createWebHistory } from 'vue-router'
import { getAccessToken } from '@/services/tokens'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/patients' },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true },
    },
    {
      path: '/patients',
      name: 'patients',
      component: () => import('@/views/PatientsView.vue'),
    },
    {
      path: '/patients/:id',
      name: 'patient-detail',
      component: () => import('@/views/PatientDetailView.vue'),
      props: true,
    },
    {
      path: '/agenda',
      name: 'agenda',
      component: () => import('@/views/AgendaView.vue'),
    },
    {
      path: '/guardians',
      name: 'guardians',
      component: () => import('@/views/GuardiansView.vue'),
    },
  ],
})

// Nega por padrão: qualquer rota não pública exige sessão (espelha o deny-by-default do backend).
router.beforeEach((to) => {
  if (!to.meta.public && !getAccessToken()) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.name === 'login' && getAccessToken()) {
    return { name: 'patients' }
  }
  return true
})

export default router
