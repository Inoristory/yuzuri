import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'

const app = createApp(App)
app.config.errorHandler = (err, _instance, info) => {
  console.error('[Vue Error]', err, info)
  if (typeof window !== 'undefined' && window.api?.getAppLogs) {
    window.api.getAppLogs(1).catch(() => {})
  }
}
app.use(createPinia())
app.mount('#app')
