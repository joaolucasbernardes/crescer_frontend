import { describe, expect, it } from 'vitest'
import { valorPorExtenso } from './extenso'

describe('valorPorExtenso', () => {
  it('escreve reais e centavos', () => {
    expect(valorPorExtenso(150)).toBe('cento e cinquenta reais')
    expect(valorPorExtenso(1)).toBe('um real')
    expect(valorPorExtenso(0.5)).toBe('cinquenta centavos')
    expect(valorPorExtenso(1234.56)).toContain('reais')
    expect(valorPorExtenso(1234.56)).toContain('centavos')
  })

  it('trata cem e zero', () => {
    expect(valorPorExtenso(100)).toBe('cem reais')
    expect(valorPorExtenso(0)).toBe('zero real')
  })
})
