import { describe, expect, it } from 'vitest'
import { paymentMethodText } from './billing'

describe('paymentMethodText', () => {
  it('mostra as parcelas no cartão de crédito', () => {
    expect(paymentMethodText('CREDIT_CARD', 3)).toBe('Cartão de crédito 3x')
  })

  it('trata cartão de crédito à vista (1 ou nulo)', () => {
    expect(paymentMethodText('CREDIT_CARD', 1)).toBe('Cartão de crédito à vista')
    expect(paymentMethodText('CREDIT_CARD', null)).toBe('Cartão de crédito à vista')
  })

  it('ignora parcelas nas demais formas', () => {
    expect(paymentMethodText('PIX', 3)).toBe('Pix')
    expect(paymentMethodText('CASH')).toBe('Dinheiro')
  })

  it('retorna travessão sem forma de pagamento', () => {
    expect(paymentMethodText(null)).toBe('—')
  })
})
