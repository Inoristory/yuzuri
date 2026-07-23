import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export type DialogType = 'confirm' | 'alert' | 'prompt'
export type DialogResult = boolean | string | null

interface DialogRequest {
  id: number
  type: DialogType
  title: string
  message: string
  defaultValue?: string
  placeholder?: string
  resolve: (result: DialogResult) => void
}

export const useDialogStore = defineStore('dialog', () => {
  const queue = ref<DialogRequest[]>([])
  const active = computed(() => queue.value[0] || null)
  let nextId = 0

  function enqueue(type: DialogType, message: string, options: { title?: string; defaultValue?: string; placeholder?: string } = {}): Promise<DialogResult> {
    return new Promise((resolve) => {
      queue.value.push({
        id: ++nextId,
        type,
        title: options.title || (type === 'prompt' ? '\u8bf7\u8f93\u5165' : type === 'alert' ? '\u63d0\u793a' : '\u786e\u8ba4\u64cd\u4f5c'),
        message,
        defaultValue: options.defaultValue,
        placeholder: options.placeholder,
        resolve
      })
    })
  }

  async function confirm(message: string, title?: string): Promise<boolean> {
    return await enqueue('confirm', message, { title }) as boolean
  }

  async function alert(message: string, title?: string): Promise<void> {
    await enqueue('alert', message, { title })
  }

  async function prompt(message: string, defaultValue = '', title?: string): Promise<string | null> {
    return await enqueue('prompt', message, { title, defaultValue }) as string | null
  }

  function resolve(result: DialogResult): void {
    const request = queue.value.shift()
    request?.resolve(result)
  }

  return { active, confirm, alert, prompt, resolve }
})
