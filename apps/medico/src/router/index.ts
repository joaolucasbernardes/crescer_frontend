import { createRouter, createWebHistory } from 'vue-router'
import { getAccessToken, getRoles } from '@/services/tokens'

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
      path: '/esqueci-senha',
      name: 'esqueci-senha',
      component: () => import('@/views/ForgotPasswordView.vue'),
      meta: { public: true },
    },
    {
      // Página que recebe o token do e-mail de redefinição (?token=...).
      path: '/redefinir-senha',
      name: 'redefinir-senha',
      component: () => import('@/views/ResetPasswordView.vue'),
      meta: { public: true },
    },
    {
      path: '/conta',
      name: 'conta',
      component: () => import('@/views/AccountView.vue'),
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
      // Resumo do paciente (curvas + vacinas) em página de impressão limpa.
      path: '/patients/:id/resumo/imprimir',
      name: 'resumo-print',
      component: () => import('@/views/PatientSummaryPrintView.vue'),
      props: true,
    },
    {
      // Prescrição em página de impressão limpa (sem a navegação do painel).
      path: '/patients/:patientId/prescricoes/:id/imprimir',
      name: 'prescricao-print',
      component: () => import('@/views/PrescriptionPrintView.vue'),
      props: true,
    },
    {
      path: '/agenda',
      name: 'agenda',
      component: () => import('@/views/AgendaView.vue'),
    },
    {
      path: '/financeiro',
      name: 'financeiro',
      component: () => import('@/views/FinanceiroView.vue'),
    },
    {
      // Recibo em página de impressão limpa (sem a navegação do painel).
      path: '/financeiro/recibo/:id',
      name: 'recibo-print',
      component: () => import('@/views/ReceiptPrintView.vue'),
      props: true,
    },
    {
      // Sala de teleconsulta em aba própria (janela independente, sem a navegação do painel).
      path: '/teleconsulta/:patientId/:appointmentId',
      name: 'teleconsulta',
      component: () => import('@/views/TelemedicineCallView.vue'),
      props: true,
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('@/views/AdminView.vue'),
      meta: { admin: true },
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
  // Área administrativa: espelha o gate do backend (apenas ADMIN). Sem o papel, volta ao atendimento.
  if (to.meta.admin && !getRoles().includes('ADMIN')) {
    return { name: 'patients' }
  }
  return true
})

export default router
