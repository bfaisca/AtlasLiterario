import { computed, ref } from 'vue'
import { setMapTheme } from './useColorScale'

export type Theme = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'atlas.theme'
const META_COLORS: Record<Theme, string> = { dark: '#060b14', light: '#f6f3ec' }

function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // armazenamento indisponível (modo privado, política do navegador): segue o padrão
  }
  return 'dark'
}

const theme = ref<Theme>(readStoredTheme())

/** Aplica o tema ao documento (variáveis CSS, esquema de cores nativo) e à paleta do mapa. */
function applyTheme(value: Theme) {
  document.documentElement.dataset.theme = value
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[value])
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', value)
  setMapTheme(value)
}

/** Chamado uma vez antes de montar o app (o script do index.html já evita o flash do tema errado). */
export function initTheme() {
  theme.value = readStoredTheme()
  applyTheme(theme.value)
}

export function useTheme() {
  function setTheme(value: Theme) {
    theme.value = value
    applyTheme(value)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, value)
    } catch {
      // a escolha vale só para esta sessão
    }
  }

  return {
    theme,
    isLight: computed(() => theme.value === 'light'),
    setTheme,
    toggleTheme: () => setTheme(theme.value === 'light' ? 'dark' : 'light'),
  }
}
