import { describe, expect, it } from 'vitest'
import {
  ageLabel,
  dayHint,
  formatDate,
  formatDateTime,
  initialOf,
  monthsBetween,
  monthsLabel,
} from './format'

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

describe('monthsBetween', () => {
  it('counts full months from birth to a date', () => {
    expect(monthsBetween('2025-07-01', '2025-07-01')).toBe(0)
    expect(monthsBetween('2025-07-01', '2025-08-30')).toBe(1)
    expect(monthsBetween('2025-07-01', '2025-09-01')).toBe(2)
    expect(monthsBetween('2025-07-01', '2026-10-01')).toBe(15)
  })

  it('never goes negative and tolerates invalid input', () => {
    expect(monthsBetween('2025-07-01', '2025-06-01')).toBe(0)
    expect(monthsBetween('não-é-data', '2025-06-01')).toBe(0)
  })
})

describe('monthsLabel', () => {
  it('uses the vaccination-card age milestones', () => {
    expect(monthsLabel(0)).toBe('Ao nascer')
    expect(monthsLabel(1)).toBe('1 mês')
    expect(monthsLabel(4)).toBe('4 meses')
    expect(monthsLabel(12)).toBe('1 ano')
    expect(monthsLabel(15)).toBe('1 ano e 3 meses')
    expect(monthsLabel(48)).toBe('4 anos')
  })
})

describe('dayHint', () => {
  const now = new Date('2026-07-01T22:00:00')

  it('flags today and tomorrow in local time', () => {
    expect(dayHint('2026-07-01T23:30:00', now)).toBe('hoje')
    expect(dayHint('2026-07-02T08:00:00', now)).toBe('amanhã')
  })

  it('stays quiet for other days or invalid input', () => {
    expect(dayHint('2026-07-05T10:00:00', now)).toBe('')
    expect(dayHint('não-é-data', now)).toBe('')
  })
})

describe('initialOf', () => {
  it('takes the first letter uppercased', () => {
    expect(initialOf('Sofia')).toBe('S')
    expect(initialOf('  ana')).toBe('A')
  })
})
