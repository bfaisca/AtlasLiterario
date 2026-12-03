import { beforeEach, describe, expect, it } from 'vitest'
import { mapPalette, MAP_PALETTES } from '../useColorScale'
import { initTheme, THEME_STORAGE_KEY, useTheme } from '../useTheme'

describe('useTheme', () => {
  beforeEach(() => {
    localStorage.clear()
    initTheme()
  })

  it('usa o tema escuro por padrão', () => {
    expect(useTheme().theme.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(mapPalette.value).toBe(MAP_PALETTES.dark)
  })

  it('alterna, persiste e troca a paleta do mapa', () => {
    const { toggleTheme, theme } = useTheme()
    toggleTheme()
    expect(theme.value).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(mapPalette.value).toBe(MAP_PALETTES.light)
    toggleTheme()
    expect(theme.value).toBe('dark')
    expect(mapPalette.value).toBe(MAP_PALETTES.dark)
  })

  it('restaura o tema salvo', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    initTheme()
    expect(useTheme().isLight.value).toBe(true)
    expect(mapPalette.value).toBe(MAP_PALETTES.light)
  })
})
