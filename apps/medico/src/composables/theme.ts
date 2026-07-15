import { onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'

// Tema claro/escuro. A escolha fica no aparelho; sem escolha salva, segue o sistema.
const STORAGE_KEY = 'crescer:theme'

const saved = localStorage.getItem(STORAGE_KEY)
const dark = ref(
  saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches,
)

watchEffect(() => {
  document.documentElement.classList.toggle('dark', dark.value)
  // O chrome do navegador acompanha o tema, quando a página declara theme-color.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark.value ? '#0f141c' : '#34618e')
})

export function useTheme() {
  function toggle() {
    dark.value = !dark.value
    localStorage.setItem(STORAGE_KEY, dark.value ? 'dark' : 'light')
  }
  return { dark, toggle }
}

/**
 * Força o tema claro enquanto a página está montada, sem tocar na preferência salva. Documento é
 * papel: as páginas de impressão (recibo, prescrição, resumo) — inclusive o canvas dos gráficos,
 * que não obedece CSS — precisam sair claras mesmo com o painel em modo escuro.
 */
export function useLightThemeWhileMounted() {
  const previous = dark.value
  onMounted(() => {
    dark.value = false
  })
  onBeforeUnmount(() => {
    dark.value = previous
  })
}
