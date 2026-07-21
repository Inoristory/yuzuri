<template>
  <div class="company-selector">
    <div v-if="store.isDetecting" class="detection-banner">
      <span class="detection-spinner"></span>
      正在检测已安装游戏
    </div>

    <div v-if="!store.companies.length && !store.isDetecting" class="empty-state">
      <div class="empty-state-mark" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M4 12h16M12 4v16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.4" opacity=".5"/></svg></div>
      <h1>&#x8FD8;&#x6CA1;&#x6709;&#x53EF;&#x7528;&#x7684;&#x6E38;&#x620F;&#x5E93;</h1>
      <p>&#x91CD;&#x65B0;&#x626B;&#x63CF;&#x672C;&#x673A;&#x78C1;&#x76D8;&#xFF0C;&#x67E5;&#x627E;&#x5DF2;&#x5B89;&#x88C5;&#x7684;&#x6E38;&#x620F;&#x3002;</p>
      <button class="empty-state-action" @click="store.refreshGames()">&#x91CD;&#x65B0;&#x626B;&#x63CF;</button>
    </div>

    <div v-else class="company-list">
      <CompanyBanner
        v-for="(company, index) in store.companies"
        :key="company.id"
        :company="company"
        :index="index"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '../stores/game'
import CompanyBanner from './CompanyBanner.vue'

const store = useGameStore()
</script>

<style scoped>
.company-selector {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  user-select: none;
  background: transparent;
}

.library-kicker {
  position: absolute;
  top: 14px;
  left: clamp(18px, 4vw, 48px);
  z-index: 6;
  color: rgba(216, 194, 122, 0.5);
  font-family: Consolas, monospace;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 2px;
  pointer-events: none;
}

.empty-state {
  display: grid;
  place-items: center;
  align-content: center;
  gap: 10px;
  height: 100%;
  padding: 32px;
  text-align: center;
}

.empty-state-mark {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border: 1px solid rgba(122, 215, 229, 0.3);
  border-radius: 18px;
  background: rgba(122, 215, 229, 0.08);
  color: var(--accent-cyan);
  font-size: 24px;
  font-weight: 800;
}

.empty-state h1 { font-size: 20px; color: var(--text-primary); }
.empty-state p { color: var(--text-tertiary); font-size: 13px; }
.empty-state-action {
  min-height: 42px;
  margin-top: 8px;
  padding: 0 18px;
  border: 1px solid rgba(207, 255, 82, 0.35);
  border-radius: 999px;
  background: rgba(207, 255, 82, 0.12);
  color: var(--accent-green);
  cursor: pointer;
}
.empty-state-action:hover { background: rgba(207, 255, 82, 0.2); }

.company-list {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 24px clamp(18px, 4vw, 52px) clamp(20px, 3vw, 36px);
}

.company-list:hover :deep(.company-panel:not(:hover)) {
  flex-grow: 0.78;
  filter: saturate(0.68) brightness(0.8);
}

.recent-strip,
.detection-banner {
  position: absolute;
  left: 50%;
  display: inline-flex;
  align-items: center;
  transform: translateX(-50%);
  box-shadow: var(--shadow-card);
  backdrop-filter: blur(12px);
}

.recent-strip {
  top: 42px;
  z-index: 4;
  gap: 8px;
  max-width: min(860px, calc(100% - 40px));
  padding: 6px;
  overflow-x: auto;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  background: rgba(10, 17, 23, 0.88);
  box-shadow: 0 16px 34px rgba(0, 0, 0, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.07);
}

.detection-banner {
  top: 58px;
  z-index: 5;
  gap: 8px;
  padding: 8px 14px;
  border: 1px solid rgba(122, 215, 229, 0.28);
  border-radius: 999px;
  background: rgba(17, 22, 27, 0.9);
  color: var(--accent-cyan);
  font-size: 11px;
}

.detection-spinner {
  width: 11px;
  height: 11px;
  border: 2px solid rgba(84, 199, 236, 0.25);
  border-top-color: var(--accent-cyan);
  border-radius: 50%;
  animation: company-detection-spin 0.8s linear infinite;
}

@keyframes company-detection-spin { to { transform: rotate(360deg); } }

.recent-label {
  flex-shrink: 0;
  padding: 0 8px 0 4px;
  color: var(--text-tertiary);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1.5px;
}

.recent-game,
.resume-game {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  min-height: 28px;
  padding: 6px 10px;
  border: 0;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 12px;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.recent-game:hover,
.resume-game:hover { background: rgba(255, 255, 255, 0.1); color: var(--text-primary); }
.resume-game { color: var(--accent-green); }
.recent-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent-green); }

@media (max-width: 760px) {
  .company-list { gap: 6px; padding: 18px 12px 12px; }
}
</style>

<style scoped>


.recent-strip { border-radius: 2px; border-color: rgba(216, 194, 122, 0.24); border-left: 3px solid var(--accent-green); background: rgba(17, 22, 21, 0.94); }
.recent-game, .resume-game { border-radius: 2px; background: rgba(226, 220, 183, 0.055); }
.recent-game:hover, .resume-game:hover { background: rgba(216, 194, 122, 0.14); color: var(--text-primary); }
.resume-game { color: var(--accent-green); }
.recent-dot { border-radius: 0; transform: rotate(45deg); background: var(--accent-orange); }
.detection-banner { border-radius: 2px; border-color: rgba(143, 183, 166, 0.32); background: rgba(18, 26, 25, 0.96); color: var(--accent-cyan); }

</style>

<style scoped>
.company-selector::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 190px;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(to bottom, rgba(14, 19, 20, 0.26) 0%, rgba(14, 19, 20, 0.12) 36%, rgba(14, 19, 20, 0) 100%);
}
.company-list { position: relative; z-index: 1; }
</style>

<style scoped>
.company-selector::before { display: none; }
</style>

<style scoped>
.company-list { padding-top: 68px; }
@media (max-width: 760px) { .company-list { padding-top: 58px; } }
</style>
