import { describe, expect, it } from 'vitest'
import { ageLabel, formatDate, formatDateTime, initialOf } from './format'

describe('ageLabel', () => {
  const now = new Date('2026-07-01T12:00:00')

  it('shows months for babies under a year', () => {
    expect(ageLabel('2026-04-01', now)).toBe('3 meses')
    expect(ageLabel('2026-06-01', now)).toBe('1 mês')
  })

  it('shows years and months, with correct pluralization', () => {
    expect(ageLabel('2025-05-01', now)).toBe('1 ano e 2 meses')
    expect(ageLabel('2024-07-01', now)).toBe('2 anos')
    expect(ageLabel('2025-06-01', now)).toBe('1 ano e 1 mês')
  })

  it('handles newborns and a few days old', () => {
    expect(ageLabel('2026-07-01', now)).toBe('recém-nascido')
    expect(ageLabel('2026-06-25', now)).toBe('6 dias')
  })
})

describe('formatDate', () => {
  it('formats ISO dates as dd/mm/aaaa', () => {
    expect(formatDate('2025-07-01')).toBe('01/07/2025')
  })

  it('returns a dash for empty or invalid input', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate('não-é-data')).toBe('—')
  })
})

describe('formatDateTime', () => {
  it('formats an ISO instant as short local date and time', () => {
    // Instante com fuso explícito: a formatação depende do fuso local, então checamos o formato.
    expect(formatDateTime('2026-07-01T14:30:00Z')).toMatch(/^\d{2}\/\d{2},?\s\d{2}:\d{2}$/)
  })

  it('returns a dash for empty or invalid input', () => {
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime('não-é-data')).toBe('—')
  })
})

describe('initialOf', () => {
  it('takes the first letter uppercased', () => {
    expect(initialOf('Sofia')).toBe('S')
    expect(initialOf('  ana')).toBe('A')
  })
})
