import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { DoseCalculation } from '@/types/api'

const calculateDose = vi.fn()
vi.mock('@/services/safety', () => ({
  calculateDose: (...args: unknown[]) => calculateDose(...args),
}))

// O autocomplete de nome consulta uma base externa; isola-se no teste.
vi.mock('@/services/medications', () => ({
  searchMedications: vi.fn().mockResolvedValue([]),
}))

import DoseCalculator from './DoseCalculator.vue'

function fill(wrapper: ReturnType<typeof mount>) {
  return Promise.all([
    wrapper.find('#med').setValue('Amoxicilina'),
    wrapper.find('#mgkg').setValue('50'),
    wrapper.find('#ceiling').setValue('500'),
  ])
}

describe('DoseCalculator', () => {
  it('mostra o aviso de teto e as alergias do paciente (RN-12)', async () => {
    const result: DoseCalculation = {
      medicationName: 'Amoxicilina',
      weightKg: 12,
      weightMeasuredOn: '2026-06-01',
      mgPerKg: 50,
      maxSingleDoseMg: 500,
      recommendedDoseMg: 500,
      ceilingApplied: true,
      allergies: [
        {
          id: '1',
          substance: 'Penicilina',
          reaction: null,
          severity: 'SEVERE',
          recordedOn: '2025-01-01',
          createdAt: '2025-01-01T00:00:00Z',
        },
      ],
    }
    calculateDose.mockResolvedValueOnce(result)

    const wrapper = mount(DoseCalculator, { props: { patientId: 'p1' } })
    await fill(wrapper)
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(calculateDose).toHaveBeenCalledWith('p1', {
      medicationName: 'Amoxicilina',
      mgPerKg: 50,
      maxSingleDoseMg: 500,
    })
    const text = wrapper.text()
    expect(text).toContain('500 mg')
    expect(text).toContain('Teto de segurança aplicado')
    expect(text).toContain('Penicilina')
  })

  it('exibe a mensagem de erro da API quando o cálculo falha', async () => {
    calculateDose.mockRejectedValueOnce({
      response: { data: { message: 'Sem peso recente para calcular a dose.' } },
    })
    const wrapper = mount(DoseCalculator, { props: { patientId: 'p1' } })
    await fill(wrapper)
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()
    expect(wrapper.text()).toContain('Sem peso recente para calcular a dose.')
  })
})
