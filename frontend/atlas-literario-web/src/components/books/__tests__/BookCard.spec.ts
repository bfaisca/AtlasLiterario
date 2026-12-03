import { describe, expect, it } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import BookCard from '../BookCard.vue'
import { createMockLibrary } from '@/mocks/data'

const library = createMockLibrary()
const find = (title: string) => library.find((i) => i.book.title === title)!

function render(title: string) {
  return mount(BookCard, {
    props: { item: find(title) },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
}

describe('BookCard', () => {
  it('mostra título, autores e status (sem país da obra)', () => {
    const wrapper = render('Cem Anos de Solidão')
    expect(wrapper.text()).toContain('Cem Anos de Solidão')
    expect(wrapper.text()).toContain('Gabriel García Márquez')
    expect(wrapper.text()).toContain('Lido')
    expect(wrapper.text()).not.toContain('Colômbia') // o país vem do autor, não é exibido no cartão
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toEqual({
      name: 'library-item',
      params: { id: find('Cem Anos de Solidão').id },
    })
  })

  it('autor com nacionalidade conhecida não gera aviso', () => {
    const wrapper = render('O Processo')
    expect(wrapper.find('.book-card__gaps').exists()).toBe(false) // Kafka tem nacionalidade conhecida
  })

  it('sinaliza autor sem país quando nenhum autor tem nacionalidade', () => {
    const wrapper = render('Cartas de um Farol (demo)')
    const gaps = wrapper.find('.book-card__gaps').text()
    expect(gaps).toContain('Autor sem país')
    expect(gaps).not.toContain('Obra sem país')
  })

  it('sem autores cadastrados mostra o aviso de autor sem país', () => {
    const wrapper = render('As Mil e Uma Noites')
    const gaps = wrapper.findAll('.book-card__gap').map((g) => g.text())
    expect(gaps).toEqual(['Autor sem país'])
  })

  it('cartão completo não mostra avisos', () => {
    const wrapper = render('Cem Anos de Solidão')
    expect(wrapper.find('.book-card__gaps').exists()).toBe(false)
  })

  it('usa capa tipográfica quando não há imagem', () => {
    const wrapper = render('Dom Casmurro')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('.cover__fallback').attributes('aria-label')).toContain('Dom Casmurro')
  })
})
