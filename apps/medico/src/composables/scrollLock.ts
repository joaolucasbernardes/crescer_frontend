import { onScopeDispose, watch, type Ref } from 'vue'

/**
 * Trava a rolagem do fundo enquanto um overlay (modal/sala) está aberto, para a página atrás não
 * rolar junto. Restaura o overflow anterior ao fechar ou desmontar.
 */
export function useScrollLock(active: Ref<boolean>): void {
  let previous = ''

  watch(
    active,
    (locked) => {
      if (locked) {
        previous = document.body.style.overflow
        document.body.style.overflow = 'hidden'
      } else {
        document.body.style.overflow = previous
      }
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    if (active.value) document.body.style.overflow = previous
  })
}
