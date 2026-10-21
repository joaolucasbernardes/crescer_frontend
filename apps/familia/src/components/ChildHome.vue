<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { Attachment, EducationalContent } from '@crescer/api'
import { fetchEducationalContent } from '@/services/education'
import { downloadAttachment, fetchAttachmentBlob, fetchAttachments } from '@/services/attachments'
import { attachmentKind, formatFileSize, type AttachmentKind } from '@/utils/attachments'
import { formatDate } from '@/utils/format'
import HomeDiary from '@/components/HomeDiary.vue'
import AttachmentViewer from '@/components/viewer/AttachmentViewer.vue'
import {
  BookOpen,
  Sparkles,
  FolderOpen,
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  File as FileIcon,
  Download,
  Eye,
  LoaderCircle,
} from 'lucide-vue-next'

const props = defineProps<{ childId: string; firstName: string }>()

const content = ref<EducationalContent[]>([])
const documents = ref<Attachment[]>([])
const loadingContent = ref(true)
const loadingDocs = ref(true)
const contentError = ref(false)
const docsError = ref(false)

// Visualizador em tela cheia (PDF, imagem, vídeo): índice do documento aberto.
const viewing = ref<number | null>(null)
const downloadingId = ref<string | null>(null)

// Ícone e acento por tipo de documento, para diferenciar receita de exame num relance.
const DOC_STYLES: Record<AttachmentKind, { icon: typeof FileIcon; tint: string }> = {
  pdf: { icon: FileText, tint: 'tint-peach' },
  image: { icon: ImageIcon, tint: 'tint-lavender' },
  video: { icon: Film, tint: 'tint-mint' },
  audio: { icon: Music, tint: 'tint-mint' },
  other: { icon: FileIcon, tint: 'tint-peach' },
}

function docStyle(file: Attachment) {
  return DOC_STYLES[attachmentKind(file.contentType)]
}

function loadForViewer(file: Attachment, onProgress: (ratio: number | null) => void) {
  return fetchAttachmentBlob(props.childId, file, onProgress)
}

function downloadForViewer(file: Attachment) {
  return downloadAttachment(props.childId, file)
}

async function save(file: Attachment) {
  downloadingId.value = file.id
  try {
    await downloadAttachment(props.childId, file)
  } catch {
    // baixar é best-effort; sem estourar erro na home
  } finally {
    downloadingId.value = null
  }
}

async function loadContent() {
  loadingContent.value = true
  contentError.value = false
  try {
    content.value = await fetchEducationalContent(props.childId)
  } catch {
    contentError.value = true
  } finally {
    loadingContent.value = false
  }
}

async function loadDocuments() {
  loadingDocs.value = true
  docsError.value = false
  try {
    documents.value = await fetchAttachments(props.childId)
  } catch {
    docsError.value = true
  } finally {
    loadingDocs.value = false
  }
}

onMounted(() => {
  loadContent()
  loadDocuments()
})
</script>

<template>
  <div class="animate-fade-in space-y-8">
    <!-- Diário de casa (RN-15): a ação da família vem primeiro — o resto da home é leitura -->
    <HomeDiary :child-id="childId" :first-name="firstName" />

    <!-- Conteúdo educativo: a home da criança, adequado à idade atual -->
    <section>
      <header class="mb-3 flex items-center gap-2.5">
        <span class="section-icon tint-lavender text-primary-strong" aria-hidden="true">
          <Sparkles class="h-5 w-5" />
        </span>
        <div class="min-w-0">
          <h2 class="font-display text-lg font-semibold text-ink">Para {{ firstName }}</h2>
          <p class="text-xs text-muted">Orientações que acompanham a idade da criança.</p>
        </div>
      </header>

      <div v-if="loadingContent" class="flex justify-center py-8 text-muted">
        <LoaderCircle class="h-6 w-6 animate-spin text-primary" />
      </div>
      <p v-else-if="contentError" class="surface-card p-5 text-center text-sm text-ink">
        Não foi possível carregar o conteúdo agora.
        <button class="mt-3 block w-full text-primary-strong underline" @click="loadContent">
          Tentar de novo
        </button>
      </p>
      <p v-else-if="!content.length" class="surface-card p-6 text-center text-sm text-muted">
        Ainda não há orientações para esta idade.
      </p>
      <ul v-else class="space-y-3">
        <li v-for="c in content" :key="c.code" class="surface-card p-4">
          <div class="flex items-start gap-3">
            <span
              class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-control tint-mint text-primary-strong"
              aria-hidden="true"
            >
              <BookOpen class="h-4 w-4" />
            </span>
            <div class="min-w-0">
              <h3 class="font-display text-base font-semibold text-ink">{{ c.title }}</h3>
              <p class="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">
                {{ c.body }}
              </p>
            </div>
          </div>
        </li>
      </ul>
    </section>

    <!-- Documentos do consultório: receitas, laudos e exames (somente leitura) -->
    <section>
      <header class="mb-3 flex items-center gap-2.5">
        <span class="section-icon tint-peach text-primary-strong" aria-hidden="true">
          <FolderOpen class="h-5 w-5" />
        </span>
        <div class="min-w-0">
          <h2 class="font-display text-lg font-semibold text-ink">Documentos do consultório</h2>
          <p class="text-xs text-muted">Receitas, laudos e exames compartilhados pela equipe.</p>
        </div>
      </header>

      <div v-if="loadingDocs" class="flex justify-center py-8 text-muted">
        <LoaderCircle class="h-6 w-6 animate-spin text-primary" />
      </div>
      <p v-else-if="docsError" class="surface-card p-5 text-center text-sm text-ink">
        Não foi possível carregar os documentos agora.
        <button class="mt-3 block w-full text-primary-strong underline" @click="loadDocuments">
          Tentar de novo
        </button>
      </p>
      <p v-else-if="!documents.length" class="surface-card p-6 text-center text-sm text-muted">
        Ainda não há documentos compartilhados pelo consultório.
      </p>
      <ul v-else class="space-y-2">
        <li
          v-for="(d, i) in documents"
          :key="d.id"
          class="surface-card flex items-center gap-2.5 p-3.5"
        >
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center gap-3 text-left"
            :aria-label="`Ver ${d.fileName}`"
            @click="viewing = i"
          >
            <span
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-primary-strong"
              :class="docStyle(d).tint"
              aria-hidden="true"
            >
              <component :is="docStyle(d).icon" class="h-5 w-5" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium text-ink">{{ d.fileName }}</span>
              <span class="nums-tabular block text-xs text-muted">
                {{ formatFileSize(d.sizeBytes) }} · {{ formatDate(d.createdAt) }}
              </span>
            </span>
          </button>
          <button
            type="button"
            class="flex h-9 shrink-0 items-center gap-1.5 rounded-control border border-line px-2.5 text-sm font-medium text-primary-strong transition-smooth hover:bg-sky-soft"
            @click="viewing = i"
          >
            <Eye class="h-4 w-4" />
            Ver
          </button>
          <button
            type="button"
            class="flex h-9 shrink-0 items-center gap-1.5 rounded-control border border-line px-2.5 text-sm font-medium text-primary-strong transition-smooth hover:bg-sky-soft disabled:opacity-50"
            :disabled="downloadingId === d.id"
            @click="save(d)"
          >
            <LoaderCircle v-if="downloadingId === d.id" class="h-4 w-4 animate-spin" />
            <Download v-else class="h-4 w-4" />
            <span class="hidden min-[400px]:inline">Baixar</span>
            <span class="sr-only min-[400px]:hidden">Baixar documento</span>
          </button>
        </li>
      </ul>
    </section>

    <AttachmentViewer
      v-if="viewing !== null"
      v-model:index="viewing"
      :items="documents"
      :load="loadForViewer"
      :download="downloadForViewer"
      @close="viewing = null"
    />
  </div>
</template>
