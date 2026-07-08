import { describe, expect, it } from 'vitest'
import { formatAge, formatDate, formatMoney } from './format'

describe('formatDate', () => {
  it('mostra a data informada sem deslocar por fuso horário', () => {
    // Bug clássico: tratar 'yyyy-MM-dd' como UTC meia-noite recua um dia em fusos negativos.
    const out = formatDate('2026-01-01')
    expect(out).toContain('2026')
    expect(out).toMatch(/\b1\b/)
    expect(out).not.toContain('2025')
  })

  it('retorna travessão para valor ausente', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate(undefined)).toBe('—')
  })
})

describe('formatMoney', () => {
  // O Intl separa o símbolo do valor por espaço não-quebrável; normaliza para comparar.
  const norm = (s: string) => s.replace(/\s/g, ' ')

  it('formata em reais com duas casas', () => {
    expect(norm(formatMoney(150))).toBe('R$ 150,00')
    expect(norm(formatMoney(1234.5))).toBe('R$ 1.234,50')
  })

  it('retorna travessão para valor ausente', () => {
    expect(formatMoney(null)).toBe('—')
    expect(formatMoney(undefined)).toBe('—')
  })
})

describe('formatAge', () => {
  it('usa dias até um mês', () => {
    expect(formatAge(1)).toBe('1 dia')
    expect(formatAge(15)).toBe('15 dias')
  })

  it('usa meses entre um mês e dois anos', () => {
    expect(formatAge(40)).toBe('1 mês')
    expect(formatAge(400)).toBe('13 meses')
  })

  it('usa anos (e meses) a partir de dois anos', () => {
    expect(formatAge(760)).toBe('2 anos')
    expect(formatAge(800)).toBe('2a 2m')
  })
})
