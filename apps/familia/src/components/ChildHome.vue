<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { Attachment, EducationalContent } from '@crescer/api'
import { fetchEducationalContent } from '@/services/education'
import {
  downloadAttachment,
  fetchAttachmentObjectUrl,
  fetchAttachments,
} from '@/services/attachments'
import { formatDate } from '@/utils/format'
import HomeDiary from '@/components/HomeDiary.vue'
import {
  BookOpen,
  Sparkles,
  FolderOpen,
  FileText,
  Image as ImageIcon,
  Download,
  Eye,
  LoaderCircle,
  X,
} from 'lucide-vue-next'

const props = defineProps<{ childId: string; firstName: string }>()

const content = ref<EducationalContent[]>([])
const documents = ref<Attachment[]>([])
const loadingContent = ref(true)
const loadingDocs = ref(true)
const contentError = ref(false)
const docsError = ref(false)

// Prévia de imagem em tela cheia (lightbox). PDF baixa direto.
const preview = ref<{ name: string; url: string } | null>(null)
const previewLoading = ref(false)
const downloadingId = ref<string | null>(null)

function isImage(file: Attachment): boolean {
  return file.contentType.startsWith('image/')
}

// Ícone e acento por tipo de documento, para diferenciar receita de exame num relance.
function docTint(file: Attachment): string {
  return isImage(file) ? 'tint-lavender' : 'tint-peach'
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

async function openDocument(file: Attachment) {
  if (isImage(file)) {
    previewLoading.value = true
    preview.value = { name: file.fileName, url: '' }
    try {
      preview.value = {
        name: file.fileName,
        url: await fetchAttachmentObjectUrl(props.childId, file.id),
      }
    } catch {
      closePreview()
    } finally {
      previewLoading.value = false
    }
  } else {
    await save(file)
  }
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

function closePreview() {
  if (preview.value?.url) URL.revokeObjectURL(preview.value.url)
  preview.value = null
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
        <li v-for="d in documents" :key="d.id" class="surface-card flex items-center gap-3 p-3.5">
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-primary-strong"
            :class="docTint(d)"
            aria-hidden="true"
          >
            <ImageIcon v-if="isImage(d)" class="h-5 w-5" />
            <FileText v-else class="h-5 w-5" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium text-ink">{{ d.fileName }}</p>
            <p class="nums-tabular text-xs text-muted">
              {{ formatSize(d.sizeBytes) }} · {{ formatDate(d.createdAt) }}
            </p>
          </div>
          <button
            v-if="isImage(d)"
            type="button"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-line text-primary-strong transition-smooth hover:bg-sky-soft"
            aria-label="Ver documento"
            @click="openDocument(d)"
          >
            <Eye class="h-4 w-4" />
          </button>
          <button
            type="button"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-line text-primary-strong transition-smooth hover:bg-sky-soft disabled:opacity-50"
            aria-label="Baixar documento"
            :disabled="downloadingId === d.id"
            @click="save(d)"
          >
            <LoaderCircle v-if="downloadingId === d.id" class="h-4 w-4 animate-spin" />
            <Download v-else class="h-4 w-4" />
          </button>
        </li>
      </ul>
    </section>

    <!-- Lightbox de prévia de imagem -->
    <div
      v-if="preview"
      class="fixed inset-0 z-50 flex flex-col bg-shade/95 p-4 pt-[calc(1rem+env(safe-area-inset-top))]"
      @click.self="closePreview"
    >
      <div class="flex items-center justify-between gap-3 pb-3 text-white">
        <p class="truncate text-sm">{{ preview.name }}</p>
        <button
          type="button"
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-smooth hover:bg-white/25"
          aria-label="Fechar prévia"
          @click="closePreview"
        >
          <X class="h-5 w-5" />
        </button>
      </div>
      <div class="flex min-h-0 flex-1 items-center justify-center">
        <LoaderCircle v-if="previewLoading" class="h-8 w-8 animate-spin text-white/80" />
        <img
          v-else-if="preview.url"
          :src="preview.url"
          :alt="preview.name"
          class="max-h-full max-w-full rounded-card object-contain"
        />
      </div>
    </div>
  </div>
</template>
