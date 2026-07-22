<template>
  <div class="game-selector">
    <div class="banner-list">
      <GameBanner
        v-for="(game, index) in company?.games"
        :key="game.id"
        :game="game"
        :index="index"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '../stores/game'
import GameBanner from './GameBanner.vue'

const store = useGameStore()
const company = computed(() => store.currentCompany)
</script>

<style scoped>
.game-selector {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: transparent;
  overflow: hidden;
}

.selector-head {
  display: none;
  flex-shrink: 0;
  padding: 34px clamp(24px, 5vw, 64px) 22px;
  border-bottom: 1px solid rgba(212, 227, 238, 0.08);
  border-bottom-color: rgba(216, 194, 122, 0.18);
  border-left: 3px solid var(--accent-green);
  background: linear-gradient(90deg, rgba(216, 194, 122, 0.08), transparent 58%);
  box-shadow: inset 0 -1px 0 rgba(122, 215, 229, 0.06);
}

.section-kicker {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  color: var(--accent-orange);
  font-size: 11px;
  font-weight: 750;
  letter-spacing: 2.2px;
  font-family: Consolas, monospace;
}

.section-kicker::before {
  content: '';
  width: 22px;
  height: 1px;
  background: var(--accent-orange);
  box-shadow: 8px 0 0 rgba(143, 183, 166, 0.7);
}

.selector-head h1 {
  margin: 0;
  font-size: clamp(22px, 3vw, 32px);
  font-weight: 750;
  color: var(--text-primary);
  letter-spacing: 0.04em;
  font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
}

.banner-list {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 54px clamp(14px, 3vw, 40px) clamp(14px, 3vw, 28px);
}

.banner-list:hover :deep(.banner:not(:hover)) {
  flex-grow: 0.82;
  filter: saturate(0.76) brightness(0.84);
}

@media (max-width: 760px) { .banner-list { padding-top: 50px; } }
</style>
