import { describe, expect, it } from 'vitest'
import { formatAge, formatDate } from './format'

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
