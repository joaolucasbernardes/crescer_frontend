<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { AxiosError } from 'axios'
import type { Triage } from '@crescer/api'
import { fetchTriage, saveTriage } from '@/services/triage'
import { Check, LoaderCircle, Send } from 'lucide-vue-next'

// Preparo da consulta (RN-15): motivo + questionário curto que chega ao médico antes do
// atendimento. Um por consulta; salvar de novo revisa o mesmo preparo.
const props = defineProps<{ childId: string; appointmentId: string }>()
const emit = defineEmits<{ saved: [] }>()

const loading = ref(true)
const existing = ref<Triage | null>(null)

const mainComplaint = ref('')
const symptoms = ref('')
const startedDaysAgo = ref('')
const medications = ref('')
const questions = ref('')

const saving = ref(false)
const saved = ref(false)
const error = ref('')

async function load() {
  loading.value = true
  try {
    existing.value = await fetchTriage(props.childId, props.appointmentId)
    if (existing.value) {
      mainComplaint.value = existing.value.mainComplaint
      symptoms.value = existing.value.symptoms ?? ''
      startedDaysAgo.value = existing.value.startedDaysAgo?.toString() ?? ''
      medications.value = existing.value.medications ?? ''
      questions.value = existing.value.questions ?? ''
    }
  } catch {
    // sem preparo carregado; o formulário em branco continua utilizável
  } finally {
    loading.value = false
  }
}

async function submit() {
  error.value = ''
  saving.value = true
  try {
    existing.value = await saveTriage(props.childId, props.appointmentId, {
      mainComplaint: mainComplaint.value.trim(),
      symptoms: symptoms.value.trim() || undefined,
      startedDaysAgo: startedDaysAgo.value ? Number(startedDaysAgo.value) : undefined,
      medications: medications.value.trim() || undefined,
      questions: questions.value.trim() || undefined,
    })
    saved.value = true
    emit('saved')
  } catch (e) {
    const err = e as AxiosError<{ message?: string }>
    error.value = err.response?.data?.message ?? 'Não foi possível enviar o preparo. Tente de novo.'
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="mt-2 rounded-card border border-line bg-surface-muted/60 p-3.5">
    <div v-if="loading" class="flex justify-center py-4 text-muted">
      <LoaderCircle class="h-5 w-5 animate-spin text-primary" />
    </div>

    <!-- Enviado -->
    <div v-else-if="saved" class="flex items-start gap-2.5 py-1">
      <Check class="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
      <p class="text-xs leading-relaxed text-ink-soft">
        Preparo enviado ao consultório. Você pode revisá-lo até a consulta — a última versão é a que
        vale.
        <button
          class="mt-1 block text-primary-strong underline"
          type="button"
          @click="saved = false"
        >
          Revisar o preparo
        </button>
      </p>
    </div>

    <form v-else class="space-y-3" @submit.prevent="submit">
      <p class="text-xs leading-relaxed text-muted">
        Conte ao pediatra o que motiva a consulta. Suas respostas chegam antes do atendimento e
        ajudam a aproveitar melhor o tempo.
      </p>
      <div>
        <label
          class="mb-1 block text-xs font-medium text-muted"
          :for="`t-complaint-${appointmentId}`"
        >
          Motivo da consulta
        </label>
        <input
          :id="`t-complaint-${appointmentId}`"
          v-model="mainComplaint"
          required
          maxlength="300"
          placeholder="Ex.: tosse há alguns dias"
          class="field w-full text-sm"
        />
      </div>
      <div>
        <label
          class="mb-1 block text-xs font-medium text-muted"
          :for="`t-symptoms-${appointmentId}`"
        >
          O que você observou (opcional)
        </label>
        <textarea
          :id="`t-symptoms-${appointmentId}`"
          v-model="symptoms"
          rows="2"
          maxlength="500"
          placeholder="Febre, apetite, sono, comportamento…"
          class="field min-h-14 w-full resize-none text-sm"
        />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="mb-1 block text-xs font-medium text-muted" :for="`t-days-${appointmentId}`">
            Começou há (dias)
          </label>
          <input
            :id="`t-days-${appointmentId}`"
            v-model="startedDaysAgo"
            type="number"
            inputmode="numeric"
            min="0"
            max="365"
            placeholder="—"
            class="field nums-tabular w-full text-sm"
          />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-muted" :for="`t-meds-${appointmentId}`">
            Remédios dados
          </label>
          <input
            :id="`t-meds-${appointmentId}`"
            v-model="medications"
            maxlength="300"
            placeholder="Se deu, quais?"
            class="field w-full text-sm"
          />
        </div>
      </div>
      <div>
        <label
          class="mb-1 block text-xs font-medium text-muted"
          :for="`t-questions-${appointmentId}`"
        >
          Perguntas para o pediatra (opcional)
        </label>
        <textarea
          :id="`t-questions-${appointmentId}`"
          v-model="questions"
          rows="2"
          maxlength="500"
          placeholder="O que você quer perguntar na consulta?"
          class="field min-h-14 w-full resize-none text-sm"
        />
      </div>
      <button class="btn-primary min-h-11 w-full" type="submit" :disabled="saving">
        <Send class="h-4 w-4" />
        {{ saving ? 'Enviando…' : existing ? 'Atualizar preparo' : 'Enviar preparo' }}
      </button>
      <p
        v-if="error"
        class="rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-ink"
        role="alert"
      >
        {{ error }}
      </p>
    </form>
  </div>
</template>
