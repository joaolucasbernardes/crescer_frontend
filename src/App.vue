<script setup lang="ts">
// Tela inicial mínima que exercita o design system (claude.md §9): tipografia, paleta pastel
// e o elemento-assinatura "linha do crescimento". Substituída pela aplicação real na Fase 1.
const palette = [
  { name: 'Primário', token: 'bg-primary' },
  { name: 'Secundário', token: 'bg-secondary' },
  { name: 'Acento', token: 'bg-accent' },
  { name: 'Destaque', token: 'bg-highlight' },
  { name: 'Sucesso', token: 'bg-success' },
  { name: 'Atenção', token: 'bg-warning' },
  { name: 'Erro', token: 'bg-danger' },
]
</script>

<template>
  <main class="mx-auto flex min-h-svh max-w-3xl flex-col justify-center gap-8 px-6 py-16">
    <header class="flex items-center gap-3">
      <!-- Linha do crescimento: motivo recorrente da marca (§9.1). -->
      <svg
        class="h-9 w-12 text-primary-strong"
        viewBox="0 0 48 36"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M2 32C12 30 16 10 26 9c8-1 12 9 20 6"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
        />
        <circle cx="26" cy="9" r="3.5" fill="currentColor" />
      </svg>
      <h1 class="font-display text-3xl font-semibold text-primary-strong">Crescer</h1>
    </header>

    <p class="max-w-xl text-lg text-muted">
      Sistema de gestão clínica para pediatras. Devolve tempo ao médico e cria um canal vivo com a
      família.
    </p>

    <section
      class="rounded-card border border-line bg-surface p-6 shadow-card"
      aria-label="Amostra do design system"
    >
      <h2 class="font-display text-xl font-medium text-ink">Design system</h2>
      <ul class="mt-4 flex flex-wrap gap-3">
        <li v-for="color in palette" :key="color.token" class="flex flex-col items-center gap-1.5">
          <span
            :class="color.token"
            class="block h-12 w-12 rounded-control border border-line"
          ></span>
          <span class="text-xs text-muted">{{ color.name }}</span>
        </li>
      </ul>

      <div class="mt-6 flex items-center gap-4 border-t border-line pt-5">
        <span class="nums-tabular text-2xl font-semibold text-ink">12,480 kg</span>
        <span class="text-sm text-muted">algarismos tabulares para dado clínico</span>
      </div>
    </section>
  </main>
</template>
