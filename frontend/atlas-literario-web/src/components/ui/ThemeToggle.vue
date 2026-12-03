<script setup lang="ts">
import { useTheme } from '@/composables/useTheme'
import AppIcon from './AppIcon.vue'

/** Alterna entre o tema escuro (padrão) e o claro. `labeled` mostra o texto (barra lateral). */
withDefaults(defineProps<{ labeled?: boolean }>(), { labeled: false })

const { isLight, toggleTheme } = useTheme()
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :class="{ 'theme-toggle--labeled': labeled }"
    :aria-label="isLight ? 'Usar tema escuro' : 'Usar tema claro'"
    :title="isLight ? 'Usar tema escuro' : 'Usar tema claro'"
    @click="toggleTheme"
  >
    <AppIcon :name="isLight ? 'moon' : 'sun'" :size="labeled ? 20 : 20" />
    <span v-if="labeled">{{ isLight ? 'Tema escuro' : 'Tema claro' }}</span>
  </button>
</template>

<style scoped>
.theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  min-width: 40px;
  min-height: 40px;
  padding: 0;
  border-radius: var(--radius-md);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  font-weight: 500;
  transition:
    color var(--duration-fast) var(--ease-out),
    background-color var(--duration-fast) var(--ease-out);
}
.theme-toggle:hover {
  color: var(--color-text);
  background: var(--color-surface-2);
}
.theme-toggle--labeled {
  width: 100%;
  justify-content: flex-start;
  padding: 0.6rem var(--space-3);
}
</style>
