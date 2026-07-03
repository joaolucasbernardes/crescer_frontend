import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import router from './router'

// O service worker atualiza sozinho (registerType: autoUpdate), mas a aba já aberta continua
// executando o JS antigo até recarregar — sem isto, um deploy novo só aparece após dois F5 manuais.
if ('serviceWorker' in navigator) {
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return
    reloading = true
    window.location.reload()
  })
}

createApp(App).use(createPinia()).use(router).mount('#app')
