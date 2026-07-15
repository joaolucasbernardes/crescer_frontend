<script setup lang="ts">
import { usePushNotifications } from '@/composables/push'
import { Bell, BellOff, BellRing } from 'lucide-vue-next'

const { status, busy, isIosBrowser, enable, disable, refresh } = usePushNotifications()
</script>

<template>
  <!-- Sem suporte (fora do iPhone) ou servidor sem push: não há o que oferecer. -->
  <section
    v-if="
      status !== 'loading' && status !== 'unavailable' && (status !== 'unsupported' || isIosBrowser)
    "
    class="surface-card mt-4 p-4"
    aria-labelledby="push-title"
  >
    <div class="flex items-start gap-3">
      <span
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill tint-blue text-primary-strong"
      >
        <BellRing v-if="status === 'on'" class="h-5 w-5" />
        <BellOff v-else-if="status === 'blocked'" class="h-5 w-5" />
        <Bell v-else class="h-5 w-5" />
      </span>

      <div class="min-w-0 flex-1">
        <p id="push-title" class="font-semibold text-ink">Lembretes no celular</p>

        <template v-if="status === 'unsupported'">
          <p class="mt-0.5 text-sm text-muted">
            No iPhone, toque em Compartilhar e depois em “Adicionar à Tela de Início”. Os lembretes
            funcionam pelo app instalado.
          </p>
        </template>

        <template v-else-if="status === 'blocked'">
          <p class="mt-0.5 text-sm text-muted">
            As notificações estão bloqueadas para este site. Libere nas configurações do navegador e
            tente de novo.
          </p>
          <button class="btn-ghost mt-3" type="button" @click="refresh">Verificar de novo</button>
        </template>

        <template v-else-if="status === 'error'">
          <p class="mt-0.5 text-sm text-muted">
            Não foi possível configurar as notificações agora. Verifique a conexão e tente de novo.
          </p>
          <button class="btn-ghost mt-3" type="button" :disabled="busy" @click="enable">
            Tentar de novo
          </button>
        </template>

        <template v-else-if="status === 'on'">
          <p class="mt-0.5 text-sm text-muted">
            Este aparelho recebe avisos de consulta e de vacina em atraso.
          </p>
          <button class="btn-ghost mt-3" type="button" :disabled="busy" @click="disable">
            {{ busy ? 'Desativando…' : 'Desativar neste aparelho' }}
          </button>
        </template>

        <template v-else>
          <p class="mt-0.5 text-sm text-muted">
            Receba aviso quando houver consulta amanhã ou vacina em atraso.
          </p>
          <button class="btn-primary mt-3" type="button" :disabled="busy" @click="enable">
            {{ busy ? 'Ativando…' : 'Ativar lembretes' }}
          </button>
        </template>
      </div>
    </div>
  </section>
</template>
