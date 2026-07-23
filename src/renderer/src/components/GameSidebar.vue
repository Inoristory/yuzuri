<template>
  <div class="game-sidebar">
    <div class="sidebar-toolbar">
      <button
        class="tb-btn"
        :class="{ active: activePanel === 'graphics' }"
        data-tooltip="图形设置"
        @click="toggle('graphics')"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        </svg>
      </button>

    </div>
    <Transition name="sp">
      <div v-if="activePanel" class="sidebar-panel">
        <div class="sp-inner">
          <header class="sp-header">
            <span class="sp-title">{{ panelTitle }}</span>
            <button class="sp-close" @click="activePanel = null">&times;</button>
          </header>
          <div class="sp-body">
            <GraphicsSettingsPanel v-if="activePanel === 'graphics'" />
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GraphicsSettingsPanel from './GraphicsSettingsPanel.vue'

type PanelId = 'graphics'

const activePanel = ref<PanelId | null>(null)

const panelTitle = computed(() => {
  switch (activePanel.value) {
    case 'graphics': return '图形设置'
    default: return ''
  }
})

function toggle(id: PanelId) {
  activePanel.value = activePanel.value === id ? null : id
}
</script>

<style scoped>
.game-sidebar {
  position: absolute;
  top: 68px;
  left: 20px;
  z-index: 100;
  display: flex;
  align-items: flex-start;
  gap: 0;
}

.sidebar-toolbar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px;
  background: rgba(8, 11, 15, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  backdrop-filter: blur(12px);
}

.tb-btn {
  width: 36px;
  height: 36px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: background .15s, color .15s, border-color .15s;
}
.tb-btn:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-primary);
}
.tb-btn.active {
  border-color: rgba(122, 215, 229, 0.3);
  background: rgba(122, 215, 229, 0.1);
  color: var(--accent-cyan);
}

.sidebar-panel {
  position: absolute;
  left: calc(100% + 8px);
  top: 0;
  width: 360px;
  max-height: calc(100vh - 240px);
  overflow: hidden;
  border: 1px solid rgba(216, 194, 122, 0.2);
  border-radius: 12px;
  background: rgba(11, 16, 20, 0.82);
  backdrop-filter: blur(20px);
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.5);
  color: var(--text-primary);
  display: flex;
  flex-direction: column;
}

.sp-inner {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 240px);
}

.sp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  flex-shrink: 0;
}
.sp-title {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: .5px;
}
.sp-close {
  width: 28px;
  height: 28px;
  border: 0;
  background: transparent;
  color: var(--text-tertiary);
  font-size: 22px;
  cursor: pointer;
  line-height: 1;
}
.sp-close:hover {
  color: var(--text-primary);
}

.sp-body {
  overflow-y: auto;
  padding: 8px 16px 14px;
  flex: 1;
}
.sp-body::-webkit-scrollbar {
  width: 4px;
}
.sp-body::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.12);
  border-radius: 99px;
}

.sp-enter-active,
.sp-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.sp-enter-from,
.sp-leave-to {
  opacity: 0;
  transform: translateX(-6px);
}
</style>
