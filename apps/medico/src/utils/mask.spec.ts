import { describe, expect, it } from 'vitest'
import { maskCnpj, maskCpf, maskPhone, onlyDigits } from './mask'

describe('maskCpf', () => {
  it('formata progressivamente e para nos 11 dígitos', () => {
    expect(maskCpf('123')).toBe('123')
    expect(maskCpf('12345678')).toBe('123.456.78')
    expect(maskCpf('12345678901')).toBe('123.456.789-01')
    expect(maskCpf('123456789012345')).toBe('123.456.789-01')
  })

  it('ignora caracteres não numéricos já digitados', () => {
    expect(maskCpf('123.456.789-01')).toBe('123.456.789-01')
  })
})

describe('maskCnpj', () => {
  it('formata até 14 dígitos', () => {
    expect(maskCnpj('12345678000190')).toBe('12.345.678/0001-90')
    expect(maskCnpj('123')).toBe('12.3')
  })
})

describe('maskPhone', () => {
  it('usa formato fixo com 10 dígitos e celular com 11', () => {
    expect(maskPhone('1123456789')).toBe('(11) 2345-6789')
    expect(maskPhone('11912345678')).toBe('(11) 91234-5678')
  })
})

describe('onlyDigits', () => {
  it('remove tudo que não for dígito', () => {
    expect(onlyDigits('(11) 91234-5678')).toBe('11912345678')
  })
})
